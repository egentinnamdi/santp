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
