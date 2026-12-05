import { Router } from "express";
import { z } from "zod";
import { EntertainmentController } from "../controllers/entertainment.controller.js";
import { optionalAuth, requireAuth } from "../middlewares/auth.middleware.js";
import { requirePhase } from "../middlewares/phase.middleware.js";
import { validateRequest } from "../middlewares/validate.middleware.js";

const issueTicketSchema = z.object({
  body: z.object({
    quantity: z.number().int().min(1).max(10).optional().default(1),
    tier: z.enum(["Regular", "VIP"]).optional().default("Regular"),
  }),
});

const submitQuizSchema = z.object({
  body: z.object({
    answers: z
      .array(
        z.object({
          questionId: z.string().uuid("Invalid question id"),
          selectedIndex: z.number().int().min(0).max(10),
        })
      )
      .min(1, "At least one answer is required"),
  }),
});

export const entertainmentRouter = Router();

entertainmentRouter.use(requirePhase(14));

entertainmentRouter.get("/", optionalAuth, EntertainmentController.getOverview);
entertainmentRouter.get("/events", optionalAuth, EntertainmentController.listEvents);
entertainmentRouter.get("/events/:slug", optionalAuth, EntertainmentController.getEvent);
entertainmentRouter.post(
  "/events/:slug/tickets",
  requireAuth,
  validateRequest(issueTicketSchema),
  EntertainmentController.issueTicket
);
entertainmentRouter.get("/tickets/:code", requireAuth, EntertainmentController.getTicket);
entertainmentRouter.get("/quiz", optionalAuth, EntertainmentController.getActiveQuiz);
entertainmentRouter.post(
  "/quiz/:slug/submit",
  requireAuth,
  validateRequest(submitQuizSchema),
  EntertainmentController.submitQuiz
);
entertainmentRouter.get("/media", optionalAuth, EntertainmentController.listMedia);
