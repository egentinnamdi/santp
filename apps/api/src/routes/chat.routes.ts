import { Router } from "express";
import { z } from "zod";
import { ChatController } from "../controllers/chat.controller.js";
import { optionalAuth, requireAuth } from "../middlewares/auth.middleware.js";
import { requirePhase } from "../middlewares/phase.middleware.js";
import { validateRequest } from "../middlewares/validate.middleware.js";

const openDmSchema = z.object({
  body: z.object({
    targetUserId: z.string().uuid("Invalid user ID"),
    sourceCommentId: z.string().uuid("Invalid comment ID").optional(),
  }),
});

const respondRequestSchema = z.object({
  body: z.object({
    action: z.enum(["accept", "reject"]),
  }),
});

const sendMessageSchema = z.object({
  body: z.object({
    body: z
      .string()
      .trim()
      .min(1, "Type a message first")
      .max(1000, "Message is too long"),
    attachmentLabel: z.string().trim().max(120).optional().nullable(),
  }),
});

const editMessageSchema = z.object({
  body: z.object({
    body: z
      .string()
      .trim()
      .min(1, "Message cannot be empty")
      .max(1000, "Message is too long"),
  }),
});

const typingSchema = z.object({
  body: z.object({
    isTyping: z.boolean(),
  }),
});

const pushSubscribeSchema = z.object({
  body: z.object({
    endpoint: z.string().url("Invalid push endpoint"),
    keys: z.object({
      p256dh: z.string().min(1),
      auth: z.string().min(1),
    }),
  }),
});

const pushUnsubscribeSchema = z.object({
  body: z.object({
    endpoint: z.string().url("Invalid push endpoint"),
  }),
});

export const chatRouter = Router();

chatRouter.use(requirePhase(5));

chatRouter.get("/", optionalAuth, ChatController.listConversations);
chatRouter.post(
  "/presence",
  requirePhase(6),
  optionalAuth,
  ChatController.heartbeatPresence
);
chatRouter.post(
  "/presence/offline",
  requirePhase(6),
  optionalAuth,
  ChatController.setOfflinePresence
);
chatRouter.get(
  "/push/vapid-key",
  requirePhase(6),
  optionalAuth,
  ChatController.getVapidPublicKey
);
chatRouter.post(
  "/push/subscribe",
  requirePhase(6),
  requireAuth,
  validateRequest(pushSubscribeSchema),
  ChatController.subscribePush
);
chatRouter.post(
  "/push/unsubscribe",
  requirePhase(6),
  requireAuth,
  validateRequest(pushUnsubscribeSchema),
  ChatController.unsubscribePush
);
chatRouter.get(
  "/people",
  requirePhase(6),
  requireAuth,
  ChatController.listAcceptedContacts
);
chatRouter.post(
  "/dm",
  requirePhase(6),
  requireAuth,
  validateRequest(openDmSchema),
  ChatController.openDirectChat
);
chatRouter.get(
  "/inbox-stream",
  requirePhase(6),
  requireAuth,
  ChatController.streamInbox
);

chatRouter.get("/:slug", requireAuth, ChatController.getThread);
chatRouter.patch(
  "/:slug/request",
  requirePhase(6),
  requireAuth,
  validateRequest(respondRequestSchema),
  ChatController.respondToRequest
);
chatRouter.post(
  "/:slug/typing",
  requirePhase(6),
  requireAuth,
  validateRequest(typingSchema),
  ChatController.setTyping
);
chatRouter.get(
  "/:slug/stream",
  requirePhase(6),
  requireAuth,
  ChatController.streamThread
);
chatRouter.post(
  "/:slug/messages",
  requireAuth,
  validateRequest(sendMessageSchema),
  ChatController.sendMessage
);
chatRouter.patch(
  "/:slug/messages/:messageId",
  requirePhase(6),
  requireAuth,
  validateRequest(editMessageSchema),
  ChatController.editMessage
);
chatRouter.delete(
  "/:slug/messages/:messageId",
  requirePhase(6),
  requireAuth,
  ChatController.deleteMessage
);
