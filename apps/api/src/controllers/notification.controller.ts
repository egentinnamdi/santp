import type { NextFunction, Request, Response } from "express";
import { AppError } from "../middlewares/error.middleware.js";
import { NotificationModel } from "../models/notification.model.js";

export const NotificationController = {
  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(200).json({
          success: true,
          unreadCount: 0,
          notifications: [],
        });
        return;
      }

      const [notifications, unreadCount] = await Promise.all([
        NotificationModel.listForUser(req.user.id),
        NotificationModel.countUnread(req.user.id),
      ]);

      res.status(200).json({
        success: true,
        unreadCount,
        notifications,
      });
    } catch (error) {
      next(error);
    }
  },

  async markRead(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Authentication required", 401);
      }

      const { id } = req.params as { id: string };
      const updated = await NotificationModel.markRead(id, req.user.id);

      if (!updated) {
        throw new AppError("Notification not found", 404);
      }

      res.status(200).json({
        success: true,
        notification: updated,
      });
    } catch (error) {
      next(error);
    }
  },

  async markAllRead(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Authentication required", 401);
      }

      const count = await NotificationModel.markAllRead(req.user.id);

      res.status(200).json({
        success: true,
        markedCount: count,
      });
    } catch (error) {
      next(error);
    }
  },
};
