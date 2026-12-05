import type { NextFunction, Request, Response } from "express";
import { AppError } from "../middlewares/error.middleware.js";
import { ChatModel } from "../models/chat.model.js";

export const ChatController = {
  async listConversations(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const q = typeof req.query.q === "string" ? req.query.q : undefined;
      const conversations = await ChatModel.listConversations(req.user?.id, q);
      res.status(200).json({
        success: true,
        conversations,
      });
    } catch (error) {
      next(error);
    }
  },

  async getThread(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { slug } = req.params as { slug: string };
      const data = await ChatModel.getThread(slug, req.user?.id);
      if (!data) {
        throw new AppError("Conversation not found", 404);
      }

      res.status(200).json({
        success: true,
        ...data,
      });
    } catch (error) {
      next(error);
    }
  },

  async sendMessage(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Please sign in to send messages.", 401);
      }

      const { slug } = req.params as { slug: string };
      const { body, attachmentLabel } = req.body as {
        body: string;
        attachmentLabel?: string | null;
      };

      const message = await ChatModel.sendMessage({
        slug,
        userId: req.user.id,
        senderName: req.user.full_name,
        body,
        attachmentLabel,
      });

      if (!message) {
        throw new AppError("Conversation not found", 404);
      }

      res.status(201).json({
        success: true,
        message,
      });
    } catch (error) {
      next(error);
    }
  },
};
