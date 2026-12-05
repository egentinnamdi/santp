import type { NextFunction, Request, Response } from "express";
import { env } from "../config/env.js";
import {
  extractSessionToken,
  SESSION_COOKIE_NAME,
} from "../middlewares/auth.middleware.js";
import { AppError } from "../middlewares/error.middleware.js";
import { PasswordResetModel } from "../models/password-reset.model.js";
import { SESSION_TTL_MS, SessionModel } from "../models/session.model.js";
import { toPublicUser, UserModel } from "../models/user.model.js";
import {
  generateOpaqueToken,
  hashPassword,
  hashToken,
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

      const rawToken = generateOpaqueToken(32);
      await SessionModel.create(user.id, hashToken(rawToken));
      setSessionCookie(res, rawToken);

      res.status(201).json({
        success: true,
        message: "Account created and awaiting admin confirmation.",
        user: toPublicUser(user),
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

        if (env.NODE_ENV !== "production") {
          console.log(
            `[auth] Password reset link for ${user.email}: http://localhost:3000${devResetPath}`
          );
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
