import { Router } from "express";
import { z } from "zod";
import { ChatController } from "../controllers/chat.controller.js";
import { optionalAuth, requireAuth } from "../middlewares/auth.middleware.js";
import { requirePhase } from "../middlewares/phase.middleware.js";
import { validateRequest } from "../middlewares/validate.middleware.js";

const openDmSchema = z.object({
  body: z.object({
    targetUserId: z.string().uuid("Invalid user ID"),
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
chatRouter.get(
  "/people",
  requirePhase(6),
  requireAuth,
  ChatController.listPeople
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
