import type { NextFunction, Request, Response } from "express";
import { AppError } from "../middlewares/error.middleware.js";
import { ChatModel } from "../models/chat.model.js";
import { NotificationModel } from "../models/notification.model.js";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export const ChatController = {
  async heartbeatPresence(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        res.status(204).end();
        return;
      }
      await ChatModel.setPresence(req.user.id, true);
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  },

  async setOfflinePresence(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (req.user) {
        await ChatModel.setPresence(req.user.id, false);
      }
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  },

  async listAcceptedContacts(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Please sign in to view contacts.", 401);
      }

      const people = await ChatModel.listAcceptedContacts(req.user.id);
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

      const { targetUserId, sourceCommentId } = req.body as {
        targetUserId: string;
        sourceCommentId?: string;
      };
      if (targetUserId === req.user.id) {
        throw new AppError("You cannot start a direct chat with yourself.", 400);
      }

      const result = await ChatModel.openOrInitiateFromComment(
        req.user.id,
        targetUserId,
        sourceCommentId
      );

      if (!result) {
        throw new AppError(
          "You can only start a new chat with a member from a comment they made on a news post.",
          403
        );
      }

      res.status(200).json({
        success: true,
        conversation: result.conversation,
      });
    } catch (error) {
      next(error);
    }
  },

  async respondToRequest(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Please sign in first.", 401);
      }

      const { slug } = req.params as { slug: string };
      const { action } = req.body as { action: "accept" | "reject" };

      const outcome = await ChatModel.respondToChatRequest(
        slug,
        req.user.id,
        action
      );
      if (!outcome) {
        throw new AppError("Chat request not found or already handled.", 404);
      }

      // Notify the user who sent the initial chat message
      if (action === "accept") {
        await NotificationModel.create({
          userId: outcome.initiatorUserId,
          type: "chat",
          title: `${req.user.full_name} accepted your chat`,
          body: `${req.user.full_name} accepted your message and added you to their chat list.`,
          targetHref: `/chats/${outcome.conversation.slug}`,
        }).catch(() => {});
      } else {
        await NotificationModel.create({
          userId: outcome.initiatorUserId,
          type: "chat",
          title: `${req.user.full_name} declined your chat`,
          body: `${req.user.full_name} declined your chat request.`,
          targetHref: "/chats",
        }).catch(() => {});
      }

      res.status(200).json({
        success: true,
        action,
        conversation: outcome.conversation,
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
          activeNow: [],
        });
        return;
      }

      const q = typeof req.query.q === "string" ? req.query.q : undefined;

      const [conversations, activeNow] = await Promise.all([
        ChatModel.listConversations(req.user.id, q),
        ChatModel.listActiveContacts(req.user.id),
      ]);

      res.status(200).json({
        success: true,
        authenticated: true,
        conversations,
        activeNow,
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
          title:
            sent.dmStatus === "pending"
              ? `Chat request from ${req.user.full_name}`
              : `New message from ${req.user.full_name}`,
          body: sent.message.body.slice(0, 120),
          targetHref: "/chats",
        }).catch(() => {});
      }

      res.status(201).json({
        success: true,
        message: sent.message,
      });
    } catch (error) {
      const statusCode =
        typeof (error as { statusCode?: unknown })?.statusCode === "number"
          ? (error as { statusCode: number }).statusCode
          : undefined;
      if (statusCode && error instanceof Error) {
        next(new AppError(error.message, statusCode));
        return;
      }
      next(error);
    }
  },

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
      let lastDmStatus = conversation.dmStatus;
      let lastPeerOnline = conversation.peerUser?.isOnline ?? false;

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
        const [fresh, latestConv] = await Promise.all([
          ChatModel.getMessagesAfter(conversation.id, cursor, req.user.id),
          ChatModel.resolveAccessibleConversation(slug, req.user.id),
        ]);

        if (fresh.length > 0 && !closed) {
          cursor = fresh[fresh.length - 1].createdAt;
          await ChatModel.markRead(conversation.id, req.user.id);
          res.write(
            `event: messages\ndata: ${JSON.stringify({ messages: fresh, cursor })}\n\n`
          );
        }

        const peerOnlineNow = latestConv?.peerUser?.isOnline ?? false;
        if (
          latestConv &&
          (latestConv.dmStatus !== lastDmStatus ||
            peerOnlineNow !== lastPeerOnline) &&
          !closed
        ) {
          lastDmStatus = latestConv.dmStatus;
          lastPeerOnline = peerOnlineNow;
          res.write(
            `event: meta\ndata: ${JSON.stringify({ conversation: latestConv })}\n\n`
          );
        } else if (fresh.length === 0 && !closed) {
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
        const [conversations, activeNow] = await Promise.all([
          ChatModel.listConversations(req.user.id),
          ChatModel.listActiveContacts(req.user.id),
        ]);

        const fingerprint =
          conversations
            .map(
              (c) =>
                `${c.id}:${c.dmStatus}:${c.lastMessageAt}:${c.unreadCount}:${c.peerUser?.isOnline ? 1 : 0}`
            )
            .join("|") +
          "#" +
          activeNow.map((p) => p.id).join(",");

        if (fingerprint !== lastFingerprint && !closed) {
          lastFingerprint = fingerprint;
          res.write(
            `event: inbox\ndata: ${JSON.stringify({ conversations, activeNow })}\n\n`
          );
        } else if (!closed) {
          res.write(`: ping\n\n`);
        }

        await sleep(1100);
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
