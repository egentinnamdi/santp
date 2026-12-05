import { Router } from "express";
import { z } from "zod";
import { LearnController } from "../controllers/learn.controller.js";
import { optionalAuth, requireAuth } from "../middlewares/auth.middleware.js";
import { requirePhase } from "../middlewares/phase.middleware.js";
import { validateRequest } from "../middlewares/validate.middleware.js";

const createGroupSchema = z.object({
  body: z.object({
    name: z
      .string()
      .trim()
      .min(3, "Group name must be at least 3 characters")
      .max(80, "Group name is too long"),
    groupType: z.enum(["study", "training", "tutorial"]),
    meetingDay: z
      .string()
      .trim()
      .min(2, "Please choose a meeting day")
      .max(60),
    topic: z
      .string()
      .trim()
      .min(3, "Tell members what you will study")
      .max(160),
  }),
});

const tutorRequestSchema = z.object({
  body: z.object({
    tutorName: z.string().trim().min(2).max(80).optional(),
    courseTitle: z
      .string()
      .trim()
      .min(2, "Please enter a course")
      .max(120),
    preferredTime: z
      .string()
      .trim()
      .min(2, "Please enter your preferred time")
      .max(100),
    helpTopic: z
      .string()
      .trim()
      .min(6, "Describe what you need help with")
      .max(600),
  }),
});

export const learnRouter = Router();

// Guard all Phase 3 APIs behind activePhase >= 3
learnRouter.use(requirePhase(3));

learnRouter.get("/hub", optionalAuth, LearnController.getHub);

learnRouter.get("/courses/:slug", optionalAuth, LearnController.getCourse);
learnRouter.post("/courses/:slug/join", requireAuth, LearnController.joinCourse);
learnRouter.post(
  "/courses/:slug/lessons/:order/complete",
  requireAuth,
  LearnController.completeLesson
);

learnRouter.get("/groups/:slug", optionalAuth, LearnController.getGroup);
learnRouter.post(
  "/groups",
  requireAuth,
  validateRequest(createGroupSchema),
  LearnController.createGroup
);
learnRouter.post("/groups/:slug/join", requireAuth, LearnController.joinGroup);
learnRouter.delete(
  "/groups/:slug/leave",
  requireAuth,
  LearnController.leaveGroup
);

learnRouter.get(
  "/tutor-requests",
  requireAuth,
  LearnController.listTutorRequests
);
learnRouter.post(
  "/tutor-requests",
  requireAuth,
  validateRequest(tutorRequestSchema),
  LearnController.createTutorRequest
);
