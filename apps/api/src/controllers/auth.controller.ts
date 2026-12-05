import type { NextFunction, Request, Response } from "express";
import { env } from "../config/env.js";
import {
  extractSessionToken,
  SESSION_COOKIE_NAME,
} from "../middlewares/auth.middleware.js";
import { AppError } from "../middlewares/error.middleware.js";
import {
  EmailVerificationModel,
  VERIFICATION_MAX_ATTEMPTS,
  VERIFICATION_RESEND_COOLDOWN_MS,
} from "../models/email-verification.model.js";
import { PasswordResetModel } from "../models/password-reset.model.js";
import { SESSION_TTL_MS, SessionModel } from "../models/session.model.js";
import { toPublicUser, UserModel, type UserRow } from "../models/user.model.js";
import { MailService } from "../services/mail.service.js";
import {
  generateOpaqueToken,
  generateSixDigitCode,
  hashPassword,
  hashToken,
  safeCompareHashes,
  verifyPassword,
} from "../utils/crypto.js";

function isSecureCookie(): boolean {
  return env.NODE_ENV === "production" || env.IS_VERCEL;
}

function setSessionCookie(res: Response, rawToken: string): void {
  res.cookie(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    secure: isSecureCookie(),
    sameSite: "lax",
    maxAge: SESSION_TTL_MS,
    path: "/",
  });
}

function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure: isSecureCookie(),
    sameSite: "lax",
    path: "/",
  });
}

async function issueAndEmailVerificationCode(user: UserRow): Promise<void> {
  await EmailVerificationModel.invalidateForUser(user.id);
  const code = generateSixDigitCode();
  await EmailVerificationModel.create(user.id, hashToken(code));

  await MailService.sendVerificationCodeEmail({
    to: user.email,
    fullName: user.full_name,
    code,
  });

  if (env.NODE_ENV !== "production") {
    console.log(`[auth] Email verification code for ${user.email}: ${code}`);
  }
}

export const AuthController = {
  async signup(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const {
        fullName,
        email,
        password,
        memberType,
        department,
        registrationNumber,
      } = req.body as {
        fullName: string;
        email: string;
        password: string;
        memberType: "within" | "outside";
        department?: string;
        registrationNumber?: string;
      };

      const existing = await UserModel.findByEmail(email);
      if (existing) {
        if (!existing.email_verified_at) {
          throw new AppError(
            "This email is already registered but not verified yet. Enter your verification code or request a new one.",
            409,
            { email: existing.email },
            true,
            "EMAIL_NOT_VERIFIED"
          );
        }

        throw new AppError(
          "An account with this email address already exists",
          409
        );
      }

      const passwordHash = await hashPassword(password);
      const user = await UserModel.create({
        fullName,
        email,
        passwordHash,
        memberType,
        department: department ?? null,
        registrationNumber: registrationNumber ?? null,
        approvalStatus: "pending",
      });

      await issueAndEmailVerificationCode(user);

      res.status(201).json({
        success: true,
        requiresVerification: true,
        email: user.email,
        message: "We sent a 6-digit verification code to your email address.",
      });
    } catch (error) {
      next(error);
    }
  },

  async verifyEmail(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { email, code } = req.body as { email: string; code: string };
      const normalizedCode = code.replace(/\s+/g, "");

      const user = await UserModel.findByEmail(email);
      if (!user) {
        throw new AppError("Invalid or expired verification code", 400);
      }

      if (user.email_verified_at) {
        const rawToken = generateOpaqueToken(32);
        await SessionModel.create(user.id, hashToken(rawToken));
        setSessionCookie(res, rawToken);

        res.status(200).json({
          success: true,
          message: "Your email is already verified.",
          user: toPublicUser(user),
        });
        return;
      }

      const activeCode = await EmailVerificationModel.findLatestActiveByUserId(
        user.id
      );

      if (!activeCode) {
        throw new AppError(
          "Verification code has expired. Please request a new code.",
          400
        );
      }

      if (activeCode.attempts >= VERIFICATION_MAX_ATTEMPTS) {
        await EmailVerificationModel.markUsed(activeCode.id);
        throw new AppError(
          "Too many incorrect attempts. Please request a new verification code.",
          429
        );
      }

      const matches = safeCompareHashes(
        activeCode.code_hash,
        hashToken(normalizedCode)
      );

      if (!matches) {
        const attempts = await EmailVerificationModel.incrementAttempts(
          activeCode.id
        );
        const remaining = Math.max(0, VERIFICATION_MAX_ATTEMPTS - attempts);
        throw new AppError(
          remaining > 0
            ? `Incorrect code. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`
            : "Too many incorrect attempts. Please request a new verification code.",
          400
        );
      }

      await EmailVerificationModel.markUsed(activeCode.id);
      const verifiedUser = (await UserModel.markEmailVerified(user.id)) ?? user;

      const rawToken = generateOpaqueToken(32);
      await SessionModel.create(verifiedUser.id, hashToken(rawToken));
      setSessionCookie(res, rawToken);

      try {
        await MailService.sendAccountCreatedEmail({
          to: verifiedUser.email,
          fullName: verifiedUser.full_name,
          memberType: verifiedUser.member_type,
          department: verifiedUser.department,
          registrationNumber: verifiedUser.registration_number,
        });
      } catch (mailError) {
        console.error(
          "[mail] Failed to send account creation confirmation email:",
          mailError
        );
      }

      res.status(200).json({
        success: true,
        message: "Email verified! Your account has been created.",
        user: toPublicUser(verifiedUser),
      });
    } catch (error) {
      next(error);
    }
  },

  async resendVerification(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { email } = req.body as { email: string };
      const user = await UserModel.findByEmail(email);

      if (!user || user.email_verified_at) {
        res.status(200).json({
          success: true,
          message:
            "If this email has a pending verification, a new 6-digit code has been sent.",
        });
        return;
      }

      const lastSentAt = await EmailVerificationModel.getLastSentAt(user.id);
      if (lastSentAt) {
        const elapsed = Date.now() - lastSentAt.getTime();
        if (elapsed < VERIFICATION_RESEND_COOLDOWN_MS) {
          const retryAfterSeconds = Math.ceil(
            (VERIFICATION_RESEND_COOLDOWN_MS - elapsed) / 1000
          );
          throw new AppError(
            `Please wait ${retryAfterSeconds}s before requesting another code.`,
            429,
            { retryAfterSeconds },
            true,
            "RATE_LIMITED"
          );
        }
      }

      await issueAndEmailVerificationCode(user);

      res.status(200).json({
        success: true,
        message: "A fresh 6-digit verification code has been sent to your email.",
      });
    } catch (error) {
      next(error);
    }
  },

  async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { email, password } = req.body as {
        email: string;
        password: string;
      };

      const user = await UserModel.findByEmail(email);
      if (!user) {
        throw new AppError("Invalid email or password", 401);
      }

      const valid = await verifyPassword(password, user.password_hash);
      if (!valid) {
        throw new AppError("Invalid email or password", 401);
      }

      if (!user.email_verified_at) {
        const lastSentAt = await EmailVerificationModel.getLastSentAt(user.id);
        const canResend =
          !lastSentAt ||
          Date.now() - lastSentAt.getTime() >= VERIFICATION_RESEND_COOLDOWN_MS;

        if (canResend) {
          await issueAndEmailVerificationCode(user);
        }

        throw new AppError(
          "Please verify your email address before logging in. Enter the 6-digit code sent to your inbox.",
          403,
          { email: user.email },
          true,
          "EMAIL_NOT_VERIFIED"
        );
      }

      const rawToken = generateOpaqueToken(32);
      await SessionModel.create(user.id, hashToken(rawToken));
      setSessionCookie(res, rawToken);

      res.status(200).json({
        success: true,
        message: "Logged in successfully",
        user: toPublicUser(user),
      });
    } catch (error) {
      next(error);
    }
  },

  async logout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const token = extractSessionToken(req);
      if (token) {
        await SessionModel.deleteByTokenHash(hashToken(token));
      }
      clearSessionCookie(res);

      res.status(200).json({
        success: true,
        message: "Logged out successfully",
      });
    } catch (error) {
      next(error);
    }
  },

  async me(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(200).json({
          success: true,
          authenticated: false,
          user: null,
        });
        return;
      }

      res.status(200).json({
        success: true,
        authenticated: true,
        user: toPublicUser(req.user),
      });
    } catch (error) {
      next(error);
    }
  },

  async forgotPassword(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { email } = req.body as { email: string };
      const user = await UserModel.findByEmail(email);

      let devResetPath: string | undefined;

      if (user) {
        await PasswordResetModel.invalidateForUser(user.id);
        const rawResetToken = generateOpaqueToken(32);
        await PasswordResetModel.create(user.id, hashToken(rawResetToken));
        devResetPath = `/reset-password?token=${rawResetToken}`;
        const resetUrl = `${env.APP_URL}${devResetPath}`;

        await MailService.sendPasswordResetEmail({
          to: user.email,
          fullName: user.full_name,
          resetUrl,
        });

        if (env.NODE_ENV !== "production") {
          console.log(`[auth] Password reset link for ${user.email}: ${resetUrl}`);
        }
      }

      res.status(200).json({
        success: true,
        message:
          "If an account exists for that email, a password reset link has been sent.",
        ...(env.NODE_ENV === "development" && devResetPath
          ? { devResetPath }
          : {}),
      });
    } catch (error) {
      next(error);
    }
  },

  async resetPassword(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { token, password } = req.body as {
        token: string;
        password: string;
      };

      const resetRecord = await PasswordResetModel.findValidByTokenHash(
        hashToken(token)
      );

      if (!resetRecord) {
        throw new AppError("Reset link is invalid or has expired", 400);
      }

      const newPasswordHash = await hashPassword(password);
      await UserModel.updatePassword(resetRecord.user_id, newPasswordHash);
      await PasswordResetModel.markUsed(resetRecord.id);
      await SessionModel.deleteAllForUser(resetRecord.user_id);

      res.status(200).json({
        success: true,
        message: "Password updated successfully. You can now log in.",
      });
    } catch (error) {
      next(error);
    }
  },

  async updateApproval(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Authentication required", 401);
      }

      const { userId } = req.params as { userId: string };
      const { status } = req.body as { status: "approved" | "rejected" };

      const isAdmin = req.user.role === "admin";
      const isDevSelfApprove =
        env.NODE_ENV === "development" && req.user.id === userId;

      if (!isAdmin && !isDevSelfApprove) {
        throw new AppError("Admin privileges required", 403);
      }

      const updated = await UserModel.updateApprovalStatus(userId, status);
      if (!updated) {
        throw new AppError("User not found", 404);
      }

      res.status(200).json({
        success: true,
        user: toPublicUser(updated),
      });
    } catch (error) {
      next(error);
    }
  },
};
