import type { NextFunction, Request, Response } from "express";
import { AppError } from "../middlewares/error.middleware.js";
import { ChatModel } from "../models/chat.model.js";
import { NotificationModel } from "../models/notification.model.js";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export const ChatController = {
  async listPeople(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Please sign in to view members.", 401);
      }

      void ChatModel.touchPresence(req.user.id);
      const q = typeof req.query.q === "string" ? req.query.q : undefined;
      const people = await ChatModel.listPeople(req.user.id, q);

      res.status(200).json({
        success: true,
        people,
      });
    } catch (error) {
      next(error);
    }
  },

  async openDirectChat(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Please sign in to start a chat.", 401);
      }

      const { targetUserId } = req.body as { targetUserId: string };
      if (targetUserId === req.user.id) {
        throw new AppError("You cannot start a direct chat with yourself.", 400);
      }

      void ChatModel.touchPresence(req.user.id);
      const conversation = await ChatModel.openOrCreateDirectConversation(
        req.user.id,
        targetUserId
      );

      if (!conversation) {
        throw new AppError("User not found.", 404);
      }

      res.status(200).json({
        success: true,
        conversation,
      });
    } catch (error) {
      next(error);
    }
  },

  async listConversations(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        res.status(200).json({
          success: true,
          authenticated: false,
          conversations: [],
          people: [],
        });
        return;
      }

      void ChatModel.touchPresence(req.user.id);
      const q = typeof req.query.q === "string" ? req.query.q : undefined;

      const [conversations, people] = await Promise.all([
        ChatModel.listConversations(req.user.id, q),
        ChatModel.listPeople(req.user.id, q),
      ]);

      res.status(200).json({
        success: true,
        authenticated: true,
        conversations,
        people,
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
      if (!req.user) {
        throw new AppError("Please sign in to view this conversation.", 401);
      }

      void ChatModel.touchPresence(req.user.id);
      const { slug } = req.params as { slug: string };
      const data = await ChatModel.getThread(slug, req.user.id);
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

      void ChatModel.touchPresence(req.user.id);
      const { slug } = req.params as { slug: string };
      const { body, attachmentLabel } = req.body as {
        body: string;
        attachmentLabel?: string | null;
      };

      const sent = await ChatModel.sendMessage({
        slug,
        userId: req.user.id,
        senderName: req.user.full_name,
        body,
        attachmentLabel,
      });

      if (!sent) {
        throw new AppError("Conversation not found", 404);
      }

      if (sent.peerUserId) {
        await NotificationModel.create({
          userId: sent.peerUserId,
          type: "chat",
          title: `New message from ${req.user.full_name}`,
          body: sent.message.body.slice(0, 120),
          targetHref: `/chats/${sent.conversationSlug}`,
        }).catch(() => {});
      }

      res.status(201).json({
        success: true,
        message: sent.message,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Real-Time Server-Sent Events stream for a single chat thread.
   * Streams new messages within <1s and closes cleanly after ~24s so Vercel
   * functions stay well under timeouts while browser EventSource auto-reconnects.
   */
  async streamThread(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Authentication required", 401);
      }

      const { slug } = req.params as { slug: string };
      const conversation = await ChatModel.resolveAccessibleConversation(
        slug,
        req.user.id
      );
      if (!conversation) {
        throw new AppError("Conversation not found", 404);
      }

      let cursor =
        typeof req.query.after === "string" && req.query.after.trim()
          ? req.query.after.trim()
          : new Date().toISOString();

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache, no-transform");
      res.setHeader("Connection", "keep-alive");
      res.setHeader("X-Accel-Buffering", "no");
      res.flushHeaders?.();
      res.write(`retry: 1200\n: connected\n\n`);

      let closed = false;
      req.on("close", () => {
        closed = true;
      });

      const startedAt = Date.now();
      const maxWindowMs = 24_000;

      while (!closed && Date.now() - startedAt < maxWindowMs) {
        const fresh = await ChatModel.getMessagesAfter(
          conversation.id,
          cursor,
          req.user.id
        );

        if (fresh.length > 0 && !closed) {
          cursor = fresh[fresh.length - 1].createdAt;
          await ChatModel.markRead(conversation.id, req.user.id);
          res.write(`event: messages\ndata: ${JSON.stringify({ messages: fresh, cursor })}\n\n`);
        } else if (!closed) {
          res.write(`: ping\n\n`);
        }

        await sleep(750);
      }

      if (!closed) {
        res.write(`event: reconnect\ndata: ${JSON.stringify({ cursor })}\n\n`);
        res.end();
      }
    } catch (error) {
      if (!res.headersSent) {
        next(error);
      } else {
        res.end();
      }
    }
  },

  /**
   * Real-Time Server-Sent Events stream for the user's Chats inbox.
   * Pushes live updates whenever any conversation receives a new message or unread change.
   */
  async streamInbox(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Authentication required", 401);
      }

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache, no-transform");
      res.setHeader("Connection", "keep-alive");
      res.setHeader("X-Accel-Buffering", "no");
      res.flushHeaders?.();
      res.write(`retry: 1500\n: connected\n\n`);

      let closed = false;
      req.on("close", () => {
        closed = true;
      });

      let lastFingerprint = "";
      const startedAt = Date.now();
      const maxWindowMs = 24_000;

      while (!closed && Date.now() - startedAt < maxWindowMs) {
        const [conversations, people] = await Promise.all([
          ChatModel.listConversations(req.user.id),
          ChatModel.listPeople(req.user.id),
        ]);

        const fingerprint = conversations
          .map((c) => `${c.id}:${c.lastMessageAt}:${c.unreadCount}`)
          .join("|");

        if (fingerprint !== lastFingerprint && !closed) {
          lastFingerprint = fingerprint;
          res.write(
            `event: inbox\ndata: ${JSON.stringify({ conversations, people })}\n\n`
          );
        } else if (!closed) {
          res.write(`: ping\n\n`);
        }

        await sleep(1200);
      }

      if (!closed) {
        res.write(`event: reconnect\ndata: {}\n\n`);
        res.end();
      }
    } catch (error) {
      if (!res.headersSent) {
        next(error);
      } else {
        res.end();
      }
    }
  },
};
