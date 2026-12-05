import type { NextFunction, Request, Response } from "express";
import { AppError } from "../middlewares/error.middleware.js";
import { ProfileModel } from "../models/profile.model.js";
import { toPublicUser, UserModel } from "../models/user.model.js";
import { hashPassword, verifyPassword } from "../utils/crypto.js";

export const ProfileController = {
  async getOverview(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Please sign in to view your profile.", 401);
      }

      const [freshUser, stats, myPosts] = await Promise.all([
        UserModel.findById(req.user.id),
        ProfileModel.getStats(req.user.id),
        ProfileModel.listMyPosts(req.user.id),
      ]);

      if (!freshUser) {
        throw new AppError("Account not found.", 404);
      }

      res.status(200).json({
        success: true,
        user: toPublicUser(freshUser),
        stats,
        myPosts,
      });
    } catch (error) {
      next(error);
    }
  },

  async updateProfile(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Please sign in to update your profile.", 401);
      }

      const { fullName, department, avatarUrl } = req.body as {
        fullName: string;
        department?: string | null;
        avatarUrl?: string | null;
      };

      const updated = await ProfileModel.updateProfile(req.user.id, {
        fullName,
        department,
        avatarUrl,
      });
      if (!updated) {
        throw new AppError("Could not update profile.", 404);
      }

      res.status(200).json({
        success: true,
        user: updated,
      });
    } catch (error) {
      next(error);
    }
  },

  async updateSettings(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Please sign in first.", 401);
      }

      const { pushNotificationsEnabled } = req.body as {
        pushNotificationsEnabled: boolean;
      };

      const updated = await ProfileModel.updatePushPreference(
        req.user.id,
        Boolean(pushNotificationsEnabled)
      );
      if (!updated) {
        throw new AppError("Account not found.", 404);
      }

      res.status(200).json({
        success: true,
        user: updated,
      });
    } catch (error) {
      next(error);
    }
  },

  async changePassword(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Please sign in first.", 401);
      }

      const { currentPassword, newPassword } = req.body as {
        currentPassword: string;
        newPassword: string;
      };

      const userRow = await UserModel.findById(req.user.id);
      if (!userRow) {
        throw new AppError("Account not found.", 404);
      }

      const validCurrent = await verifyPassword(
        currentPassword,
        userRow.password_hash
      );
      if (!validCurrent) {
        throw new AppError("Current password is incorrect.", 400);
      }

      if (currentPassword === newPassword) {
        throw new AppError(
          "New password must be different from your current password.",
          400
        );
      }

      const nextHash = await hashPassword(newPassword);
      await ProfileModel.updatePasswordHash(req.user.id, nextHash);

      res.status(200).json({
        success: true,
        message: "Password updated.",
      });
    } catch (error) {
      next(error);
    }
  },

  async openSupportChat(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Please sign in to message support.", 401);
      }

      const outcome = await ProfileModel.openAdminSupportChat(req.user.id);
      if (!outcome) {
        throw new AppError("Support team is unavailable right now.", 404);
      }

      res.status(200).json({
        success: true,
        ...outcome,
      });
    } catch (error) {
      next(error);
    }
  },
};
