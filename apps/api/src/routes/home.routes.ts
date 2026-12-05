import { Router } from "express";
import { z } from "zod";
import { HomeController } from "../controllers/home.controller.js";
import { optionalAuth, requireAuth } from "../middlewares/auth.middleware.js";
import { validateRequest } from "../middlewares/validate.middleware.js";

const joinTrainingSchema = z.object({
  params: z.object({
    trainingId: z.string().uuid("Invalid training ID"),
  }),
});

export const homeRouter = Router();

homeRouter.get("/", optionalAuth, HomeController.getFeed);
homeRouter.post(
  "/trainings/:trainingId/join",
  requireAuth,
  validateRequest(joinTrainingSchema),
  HomeController.joinTraining
);
