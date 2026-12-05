import type { NextFunction, Request, Response } from "express";
import { AppError } from "../middlewares/error.middleware.js";
import { NotificationModel } from "../models/notification.model.js";
import {
  NewsModel,
  type PostModerationStatus,
} from "../models/news.model.js";
import { MAX_IMPLEMENTED_PHASE, SystemModel } from "../models/system.model.js";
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

  async updateActivePhase(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Authentication required", 401);
      }

      if (SystemModel.getEnvOverride() !== null) {
        throw new AppError(
          "Active phase is currently locked by FORCE_ACTIVE_PHASE environment variable.",
          409
        );
      }

      const { phase } = req.body as { phase: number };
      if (phase < 1 || phase > MAX_IMPLEMENTED_PHASE) {
        throw new AppError(
          `Phase must be between 1 and ${MAX_IMPLEMENTED_PHASE}.`,
          400
        );
      }

      await SystemModel.setActivePhase(phase, req.user.id);
      const state = await SystemModel.getPhaseState();

      res.status(200).json({
        success: true,
        message: `Live rollout set to Phase ${state.activePhase}.`,
        ...state,
      });
    } catch (error) {
      next(error);
    }
  },

  async listPosts(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const rawStatus =
        typeof req.query.status === "string" ? req.query.status : "pending";
      const status: PostModerationStatus | "all" =
        rawStatus === "pending" ||
        rawStatus === "approved" ||
        rawStatus === "rejected" ||
        rawStatus === "all"
          ? rawStatus
          : "pending";

      const [posts, counts] = await Promise.all([
        NewsModel.listForAdmin(status),
        NewsModel.countByModerationStatus(),
      ]);

      res.status(200).json({
        success: true,
        counts,
        posts,
      });
    } catch (error) {
      next(error);
    }
  },

  async updatePostStatus(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { postId } = req.params as { postId: string };
      const { status } = req.body as { status: PostModerationStatus };

      const updated = await NewsModel.updateModerationStatus(postId, status);
      if (!updated) {
        throw new AppError("Post not found", 404);
      }

      if (status === "approved" && updated.authorId) {
        await NotificationModel.create({
          userId: updated.authorId,
          type: "news",
          title: "Your post is live!",
          body: `"${updated.title}" was approved and published to News.`,
          targetHref: `/news/${updated.slug}`,
        });
      }

      res.status(200).json({
        success: true,
        message:
          status === "approved"
            ? `"${updated.title}" approved and published.`
            : status === "rejected"
              ? `"${updated.title}" rejected.`
              : `"${updated.title}" moved to pending.`,
        post: updated,
      });
    } catch (error) {
      next(error);
    }
  },
};
