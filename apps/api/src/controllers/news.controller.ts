import type { NextFunction, Request, Response } from "express";
import { AppError } from "../middlewares/error.middleware.js";
import { type NewsCategory, NewsModel } from "../models/news.model.js";
import { NotificationModel } from "../models/notification.model.js";

export const NewsController = {
  async listFeed(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const rawCat =
        typeof req.query.category === "string"
          ? req.query.category.toLowerCase()
          : "all";
      const category: NewsCategory | "all" =
        rawCat === "academy" || rawCat === "events" || rawCat === "christian"
          ? rawCat
          : "all";

      const posts = await NewsModel.listApproved(category, req.user?.id);
      res.status(200).json({
        success: true,
        category,
        posts,
      });
    } catch (error) {
      next(error);
    }
  },

  async getPost(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { slug } = req.params as { slug: string };
      const post = await NewsModel.getBySlug(slug, req.user?.id);
      if (!post) {
        throw new AppError("Story not found", 404);
      }
      if (
        post.status !== "approved" &&
        req.user?.role !== "admin" &&
        req.user?.id !== post.authorId
      ) {
        throw new AppError("Story not found", 404);
      }

      res.status(200).json({
        success: true,
        post,
      });
    } catch (error) {
      next(error);
    }
  },

  async toggleLike(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Please sign in to like posts.", 401);
      }

      const { slug } = req.params as { slug: string };
      const result = await NewsModel.togglePostLike(slug, req.user.id);
      if (!result) {
        throw new AppError("Story not found", 404);
      }

      res.status(200).json({
        success: true,
        ...result,
      });
    } catch (error) {
      next(error);
    }
  },

  async listComments(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { slug } = req.params as { slug: string };
      const data = await NewsModel.listComments(slug, req.user?.id);
      if (!data) {
        throw new AppError("Story not found", 404);
      }

      res.status(200).json({
        success: true,
        ...data,
      });
    } catch (error) {
      next(error);
    }
  },

  async createComment(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Please sign in to comment.", 401);
      }

      const { slug } = req.params as { slug: string };
      const { body, parentId } = req.body as {
        body: string;
        parentId?: string | null;
      };

      const comment = await NewsModel.createComment({
        slug,
        userId: req.user.id,
        authorName: req.user.full_name,
        isAdmin: req.user.role === "admin",
        body,
        parentId,
      });

      if (!comment) {
        throw new AppError("Story not found", 404);
      }

      res.status(201).json({
        success: true,
        message: "Comment posted.",
        comment,
      });
    } catch (error) {
      next(error);
    }
  },

  async toggleCommentLike(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Please sign in to like comments.", 401);
      }

      const { commentId } = req.params as { commentId: string };
      const result = await NewsModel.toggleCommentLike(commentId, req.user.id);
      if (!result) {
        throw new AppError("Comment not found", 404);
      }

      res.status(200).json({
        success: true,
        ...result,
      });
    } catch (error) {
      next(error);
    }
  },

  async createPost(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Please sign in to submit a post.", 401);
      }

      const { category, title, body, thumbnailUrl } = req.body as {
        category: NewsCategory;
        title: string;
        body: string;
        thumbnailUrl?: string | null;
      };

      const post = await NewsModel.submitMemberPost({
        userId: req.user.id,
        authorName: req.user.full_name,
        category,
        title,
        body,
        thumbnailUrl,
      });

      await NotificationModel.create({
        userId: req.user.id,
        type: "news",
        title: "Post sent for review",
        body: `"${post.title}" is waiting for admin approval.`,
        targetHref: "/news",
      });

      res.status(201).json({
        success: true,
        message: "Your post has been sent for admin approval.",
        post,
      });
    } catch (error) {
      next(error);
    }
  },
};
