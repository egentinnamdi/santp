import type { NextFunction, Request, Response } from "express";
import { AppError } from "../middlewares/error.middleware.js";
import { HomeModel } from "../models/home.model.js";
import { NotificationModel } from "../models/notification.model.js";

export const HomeController = {
  async getFeed(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userId = req.user?.id;
      const [announcement, featuredTraining, latestNews, unreadNotifications] =
        await Promise.all([
          HomeModel.getActiveAnnouncement(),
          HomeModel.getFeaturedTraining(userId),
          HomeModel.getLatestNews(4),
          userId ? NotificationModel.countUnread(userId) : Promise.resolve(0),
        ]);

      res.status(200).json({
        success: true,
        data: {
          announcement,
          featuredTraining,
          latestNews,
          unreadNotifications,
        },
      });
    } catch (error) {
      next(error);
    }
  },

  async joinTraining(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Please log in to join a training", 401);
      }

      const { trainingId } = req.params as { trainingId: string };
      const result = await HomeModel.enrollInTraining(trainingId, req.user.id);

      if (!result.joined) {
        throw new AppError("Training not found", 404);
      }

      await NotificationModel.create({
        userId: req.user.id,
        type: "training",
        title: "Training seat reserved",
        body: "You joined Intro to Product Design. We’ll remind you before it starts.",
        targetHref: "/home",
      });

      res.status(200).json({
        success: true,
        joined: true,
        message: "You're registered for this training!",
      });
    } catch (error) {
      next(error);
    }
  },
};
