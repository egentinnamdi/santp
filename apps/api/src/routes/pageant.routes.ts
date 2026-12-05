import { Router } from "express";
import { z } from "zod";
import { PageantController } from "../controllers/pageant.controller.js";
import { optionalAuth, requireAuth } from "../middlewares/auth.middleware.js";
import { requirePhase } from "../middlewares/phase.middleware.js";
import { validateRequest } from "../middlewares/validate.middleware.js";

const voteSchema = z.object({
  body: z.object({
    bundle: z.enum(["free", "5", "20", "50"]),
  }),
});

export const pageantRouter = Router();

pageantRouter.use(requirePhase(10));

pageantRouter.get("/", optionalAuth, PageantController.getOverview);
pageantRouter.get("/leaderboard", optionalAuth, PageantController.getLeaderboard);
pageantRouter.get("/awards", optionalAuth, PageantController.getAwards);
pageantRouter.get(
  "/contestants/:slug",
  optionalAuth,
  PageantController.getContestant
);
pageantRouter.post(
  "/contestants/:slug/vote",
  requireAuth,
  validateRequest(voteSchema),
  PageantController.castVote
);
