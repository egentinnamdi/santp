import { Router } from "express";
import { z } from "zod";
import { NotificationController } from "../controllers/notification.controller.js";
import { optionalAuth, requireAuth } from "../middlewares/auth.middleware.js";
import { validateRequest } from "../middlewares/validate.middleware.js";

const markReadSchema = z.object({
  params: z.object({
    id: z.string().uuid("Invalid notification ID"),
  }),
});

export const notificationRouter = Router();

notificationRouter.get("/", optionalAuth, NotificationController.list);
notificationRouter.post(
  "/read-all",
  requireAuth,
  NotificationController.markAllRead
);
notificationRouter.patch(
  "/:id/read",
  requireAuth,
  validateRequest(markReadSchema),
  NotificationController.markRead
);
