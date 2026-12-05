import { Router } from "express";
import { z } from "zod";
import { AuthController } from "../controllers/auth.controller.js";
import { optionalAuth, requireAuth } from "../middlewares/auth.middleware.js";
import { validateRequest } from "../middlewares/validate.middleware.js";

const signupSchema = z.object({
  body: z
    .object({
      fullName: z.string().trim().min(2, "Enter your full name").max(120),
      email: z.string().trim().email("Enter a valid email address"),
      password: z
        .string()
        .min(8, "Password must be at least 8 characters")
        .max(128),
      memberType: z.enum(["within", "outside"]),
      department: z.string().trim().max(120).optional().or(z.literal("")),
      registrationNumber: z
        .string()
        .trim()
        .max(60)
        .optional()
        .or(z.literal("")),
    })
    .superRefine((data, ctx) => {
      if (data.memberType === "within") {
        if (!data.department) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["department"],
            message: "Select your department",
          });
        }
        if (!data.registrationNumber) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["registrationNumber"],
            message: "Enter your registration number",
          });
        }
      }
    }),
});

const verifyEmailSchema = z.object({
  body: z.object({
    email: z.string().trim().email("Enter a valid email address"),
    code: z
      .string()
      .trim()
      .transform((v) => v.replace(/\s+/g, ""))
      .refine((v) => /^\d{6}$/.test(v), "Enter the 6-digit verification code"),
  }),
});

const resendVerificationSchema = z.object({
  body: z.object({
    email: z.string().trim().email("Enter a valid email address"),
  }),
});

const loginSchema = z.object({
  body: z.object({
    email: z.string().trim().email("Enter a valid email address"),
    password: z.string().min(1, "Enter your password"),
  }),
});

const forgotPasswordSchema = z.object({
  body: z.object({
    email: z.string().trim().email("Enter a valid email address"),
  }),
});

const resetPasswordSchema = z.object({
  body: z.object({
    token: z.string().min(16, "Reset token is required"),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128),
  }),
});

const approvalSchema = z.object({
  params: z.object({
    userId: z.string().uuid("Invalid user ID"),
  }),
  body: z.object({
    status: z.enum(["approved", "rejected"]),
  }),
});

export const authRouter = Router();

authRouter.post("/signup", validateRequest(signupSchema), AuthController.signup);
authRouter.post(
  "/verify-email",
  validateRequest(verifyEmailSchema),
  AuthController.verifyEmail
);
authRouter.post(
  "/resend-verification",
  validateRequest(resendVerificationSchema),
  AuthController.resendVerification
);
authRouter.post("/login", validateRequest(loginSchema), AuthController.login);
authRouter.post("/logout", AuthController.logout);
authRouter.get("/me", optionalAuth, AuthController.me);
authRouter.post(
  "/forgot-password",
  validateRequest(forgotPasswordSchema),
  AuthController.forgotPassword
);
authRouter.post(
  "/reset-password",
  validateRequest(resetPasswordSchema),
  AuthController.resetPassword
);
authRouter.patch(
  "/users/:userId/approval",
  requireAuth,
  validateRequest(approvalSchema),
  AuthController.updateApproval
);
