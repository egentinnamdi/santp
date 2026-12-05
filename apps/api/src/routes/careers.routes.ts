import { Router } from "express";
import { z } from "zod";
import { CareersController } from "../controllers/careers.controller.js";
import { optionalAuth, requireAuth } from "../middlewares/auth.middleware.js";
import { requirePhase } from "../middlewares/phase.middleware.js";
import { validateRequest } from "../middlewares/validate.middleware.js";

const applySchema = z.object({
  body: z.object({
    fullName: z.string().trim().min(2).max(120).optional(),
    email: z.string().trim().email().max(180).optional(),
    phone: z.string().trim().max(40).optional(),
    portfolioUrl: z.string().trim().max(300).optional(),
    note: z
      .string()
      .trim()
      .min(5, "Tell the employer why you are a good fit.")
      .max(1500),
    cvLabel: z.string().trim().max(200).optional(),
  }),
});

const createJobSchema = z.object({
  body: z.object({
    title: z.string().trim().min(2, "Enter a job title.").max(120),
    company: z.string().trim().min(2, "Enter a business name.").max(120),
    location: z.string().trim().min(2, "Enter a location.").max(80),
    workMode: z.string().trim().min(2, "Enter a job type.").max(60),
    listingType: z.enum(["job", "it_placement"]).optional(),
    compensationLabel: z.string().trim().max(60).optional(),
    summary: z
      .string()
      .trim()
      .min(10, "Add a short description of the role.")
      .max(2000),
    requirements: z.array(z.string().trim().min(1).max(200)).max(12).optional(),
  }),
});

export const careersRouter = Router();

careersRouter.use(requirePhase(12));

careersRouter.get("/jobs", optionalAuth, CareersController.listJobs);
careersRouter.get("/jobs/:slug", optionalAuth, CareersController.getJob);
careersRouter.post(
  "/jobs/:slug/apply",
  requireAuth,
  validateRequest(applySchema),
  CareersController.applyToJob
);
careersRouter.post(
  "/jobs",
  requireAuth,
  validateRequest(createJobSchema),
  CareersController.createJob
);

careersRouter.get("/talents", optionalAuth, CareersController.listTalents);
careersRouter.get("/talents/:slug", optionalAuth, CareersController.getTalent);
