import type { NextFunction, Request, Response } from "express";
import { AppError } from "../middlewares/error.middleware.js";
import { NotificationModel } from "../models/notification.model.js";
import {
  type ApprovalStatus,
  toPublicUser,
  UserModel,
} from "../models/user.model.js";
import { MailService } from "../services/mail.service.js";

export const AdminController = {
  async listUsers(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const rawStatus =
        typeof req.query.status === "string" ? req.query.status : "pending";
      const status: ApprovalStatus | "all" =
        rawStatus === "pending" ||
        rawStatus === "approved" ||
        rawStatus === "rejected" ||
        rawStatus === "all"
          ? rawStatus
          : "pending";

      const search = typeof req.query.q === "string" ? req.query.q : undefined;

      const [users, counts] = await Promise.all([
        UserModel.listUsers({ status, search }),
        UserModel.countByApprovalStatus(),
      ]);

      res.status(200).json({
        success: true,
        counts,
        users: users.map(toPublicUser),
      });
    } catch (error) {
      next(error);
    }
  },

  async updateUserApproval(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { userId } = req.params as { userId: string };
      const { status } = req.body as { status: ApprovalStatus };

      const existing = await UserModel.findById(userId);
      if (!existing) {
        throw new AppError("User not found", 404);
      }

      const updated = await UserModel.updateApprovalStatus(userId, status);
      if (!updated) {
        throw new AppError("User not found", 404);
      }

      if (status === "approved" && existing.approval_status !== "approved") {
        await NotificationModel.create({
          userId: updated.id,
          type: "approval",
          title: "You’re confirmed",
          body: "Your member tag is now active.",
          targetHref: "/approved",
        });

        try {
          await MailService.sendAccountApprovedEmail({
            to: updated.email,
            fullName: updated.full_name,
            memberType: updated.member_type,
          });
        } catch (mailError) {
          console.error(
            "[mail] Failed to send approval email after admin confirmation:",
            mailError
          );
        }
      }

      res.status(200).json({
        success: true,
        message:
          status === "approved"
            ? `${updated.full_name} has been approved.`
            : status === "rejected"
              ? `${updated.full_name} has been rejected.`
              : `${updated.full_name} moved back to pending.`,
        user: toPublicUser(updated),
      });
    } catch (error) {
      next(error);
    }
  },
};
