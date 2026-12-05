import { Router } from "express";
import { z } from "zod";
import { ProfileController } from "../controllers/profile.controller.js";
import { requireAuth } from "../middlewares/auth.middleware.js";
import { requirePhase } from "../middlewares/phase.middleware.js";
import { validateRequest } from "../middlewares/validate.middleware.js";

const updateProfileSchema = z.object({
  body: z.object({
    fullName: z
      .string()
      .trim()
      .min(2, "Enter your full name")
      .max(100, "Name is too long"),
    department: z.string().trim().max(100).optional().nullable(),
    avatarUrl: z
      .string()
      .max(400_000, "Photo is too large")
      .refine(
        (val) =>
          val === "" ||
          val.startsWith("data:image/") ||
          val.startsWith("https://"),
        "Invalid photo format"
      )
      .optional()
      .nullable(),
  }),
});

const updateSettingsSchema = z.object({
  body: z.object({
    pushNotificationsEnabled: z.boolean(),
  }),
});

const changePasswordSchema = z.object({
  body: z.object({
    currentPassword: z.string().min(1, "Enter your current password"),
    newPassword: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128, "Password is too long"),
  }),
});

export const profileRouter = Router();

profileRouter.use(requirePhase(8));
profileRouter.use(requireAuth);

profileRouter.get("/", ProfileController.getOverview);
profileRouter.patch(
  "/",
  validateRequest(updateProfileSchema),
  ProfileController.updateProfile
);
profileRouter.patch(
  "/settings",
  validateRequest(updateSettingsSchema),
  ProfileController.updateSettings
);
profileRouter.post(
  "/password",
  validateRequest(changePasswordSchema),
  ProfileController.changePassword
);
profileRouter.post("/support-chat", ProfileController.openSupportChat);
