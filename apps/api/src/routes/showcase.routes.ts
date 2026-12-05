import { Router } from "express";
import { z } from "zod";
import { ShowcaseController } from "../controllers/showcase.controller.js";
import { optionalAuth, requireAuth } from "../middlewares/auth.middleware.js";
import { requirePhase } from "../middlewares/phase.middleware.js";
import { validateRequest } from "../middlewares/validate.middleware.js";

const submitEntrySchema = z.object({
  body: z.object({
    title: z
      .string()
      .trim()
      .min(3, "Project title must be at least 3 characters")
      .max(120, "Project title is too long"),
    category: z.string().trim().min(2).max(60).optional(),
    description: z
      .string()
      .trim()
      .min(8, "Tell us a bit more about what your project does")
      .max(1500, "Description is too long"),
    link: z
      .string()
      .trim()
      .max(500, "Link is too long")
      .optional()
      .nullable()
      .transform((v) => (v && v.length > 0 ? v : null)),
    fileLabel: z
      .string()
      .trim()
      .max(120, "File label is too long")
      .optional()
      .nullable()
      .transform((v) => (v && v.length > 0 ? v : null)),
    previewImageUrl: z
      .string()
      .trim()
      .max(2_000_000, "Preview image is too large")
      .optional()
      .nullable()
      .transform((v) => (v && v.length > 0 ? v : null)),
    photos: z
      .array(z.string().trim().max(2_000_000))
      .max(3, "You can attach up to 3 photos")
      .optional(),
  }),
});

export const showcaseRouter = Router();

showcaseRouter.use(requirePhase(9));

showcaseRouter.get("/", optionalAuth, ShowcaseController.getOverview);
showcaseRouter.get("/projects/:slug", optionalAuth, ShowcaseController.getProject);
showcaseRouter.post(
  "/projects/:slug/applaud",
  requireAuth,
  ShowcaseController.toggleApplause
);
showcaseRouter.get("/competitions", optionalAuth, ShowcaseController.listCompetitions);
showcaseRouter.get(
  "/competitions/:slug",
  optionalAuth,
  ShowcaseController.getCompetition
);
showcaseRouter.post(
  "/competitions/:slug/entries",
  requireAuth,
  validateRequest(submitEntrySchema),
  ShowcaseController.submitEntry
);
