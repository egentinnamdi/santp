import { Router } from "express";
import { z } from "zod";
import { HealthSportsController } from "../controllers/health-sports.controller.js";
import { optionalAuth, requireAuth } from "../middlewares/auth.middleware.js";
import { requirePhase } from "../middlewares/phase.middleware.js";
import { validateRequest } from "../middlewares/validate.middleware.js";

const joinTeamSchema = z.object({
  body: z
    .object({
      note: z.string().trim().max(500).optional(),
    })
    .optional(),
});

const createBookingSchema = z.object({
  body: z
    .object({
      checkType: z
        .string()
        .trim()
        .min(2, "Select a health check.")
        .max(120),
      day: z.string().trim().min(2).max(80).optional(),
      time: z.string().trim().min(2).max(40).optional(),
      slot: z.string().trim().min(3).max(120).optional(),
      fullName: z.string().trim().min(2).max(120).optional(),
      phone: z.string().trim().max(40).optional(),
    })
    .refine(
      (data) => Boolean(data.slot) || (Boolean(data.day) && Boolean(data.time)),
      {
        message: "Select a day and time slot.",
        path: ["slot"],
      }
    ),
});

export const healthSportsRouter = Router();

healthSportsRouter.use(requirePhase(13));

healthSportsRouter.get("/", optionalAuth, HealthSportsController.getOverview);
healthSportsRouter.get("/teams", optionalAuth, HealthSportsController.listTeams);
healthSportsRouter.get(
  "/teams/:slug",
  optionalAuth,
  HealthSportsController.getTeam
);
healthSportsRouter.post(
  "/teams/:slug/join",
  requireAuth,
  validateRequest(joinTeamSchema),
  HealthSportsController.joinTeam
);

healthSportsRouter.get(
  "/fixtures",
  optionalAuth,
  HealthSportsController.listFixtures
);

healthSportsRouter.get(
  "/challenge",
  optionalAuth,
  HealthSportsController.getChallenge
);
healthSportsRouter.post(
  "/challenge/:slug/join",
  requireAuth,
  HealthSportsController.joinChallenge
);

healthSportsRouter.get(
  "/outreach",
  optionalAuth,
  HealthSportsController.getOutreach
);
healthSportsRouter.post(
  "/outreach/bookings",
  requireAuth,
  validateRequest(createBookingSchema),
  HealthSportsController.createOutreachBooking
);
