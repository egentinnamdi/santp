import type { NextFunction, Request, Response } from "express";
import { AppError } from "../middlewares/error.middleware.js";
import {
  type PageantCategory,
  PageantModel,
  type PageantVoteBundle,
  VOTE_BUNDLE_LIST,
} from "../models/pageant.model.js";

function parseCategory(raw: unknown): PageantCategory {
  if (raw === "mr") return "mr";
  return "miss";
}

export const PageantController = {
  async getOverview(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const category = parseCategory(req.query.category);
      const edition = await PageantModel.getActiveEdition();
      if (!edition) {
        throw new AppError("No active pageant edition found.", 404);
      }

      const [contestants, freeVoteUsed] = await Promise.all([
        PageantModel.listContestantsByCategory(edition.id, category, "sort"),
        req.user
          ? PageantModel.getUserFreeVoteStatus(edition.id, req.user.id)
          : Promise.resolve({ miss: false, mr: false }),
      ]);

      res.status(200).json({
        success: true,
        authenticated: Boolean(req.user),
        edition,
        category,
        contestants,
        freeVoteUsed,
        freeVoteUsedForCategory: freeVoteUsed[category],
      });
    } catch (error) {
      next(error);
    }
  },

  async getContestant(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { slug } = req.params as { slug: string };
      const contestant = await PageantModel.getContestantBySlug(slug);
      if (!contestant) {
        throw new AppError("Contestant not found.", 404);
      }

      const [edition, freeVoteStatus] = await Promise.all([
        PageantModel.getActiveEdition(),
        req.user
          ? PageantModel.getUserFreeVoteStatus(
              contestant.editionId,
              req.user.id
            )
          : Promise.resolve({ miss: false, mr: false }),
      ]);

      res.status(200).json({
        success: true,
        authenticated: Boolean(req.user),
        edition,
        contestant,
        freeVoteUsed: freeVoteStatus[contestant.category],
        bundles: VOTE_BUNDLE_LIST,
      });
    } catch (error) {
      next(error);
    }
  },

  async castVote(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Please sign in to vote.", 401);
      }

      const { slug } = req.params as { slug: string };
      const { bundle } = req.body as { bundle: PageantVoteBundle };

      const result = await PageantModel.castVote({
        userId: req.user.id,
        contestantSlug: slug,
        bundle,
      });

      res.status(201).json({
        success: true,
        vote: result.vote,
        contestant: result.contestant,
      });
    } catch (error) {
      next(error);
    }
  },

  async getLeaderboard(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const category = parseCategory(req.query.category);
      const edition = await PageantModel.getActiveEdition();
      if (!edition) {
        throw new AppError("No active pageant edition found.", 404);
      }

      const [missStandings, mrStandings] = await Promise.all([
        PageantModel.listContestantsByCategory(edition.id, "miss", "votes"),
        PageantModel.listContestantsByCategory(edition.id, "mr", "votes"),
      ]);

      const standings = category === "mr" ? mrStandings : missStandings;
      const leaderVotes = standings[0]?.votesCount ?? 0;

      res.status(200).json({
        success: true,
        edition,
        category,
        leaderVotes,
        standings,
        categories: {
          miss: missStandings,
          mr: mrStandings,
        },
      });
    } catch (error) {
      next(error);
    }
  },

  async getAwards(
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const edition = await PageantModel.getActiveEdition();
      if (!edition) {
        throw new AppError("No active pageant edition found.", 404);
      }

      const awards = await PageantModel.listAwards(edition.id);

      res.status(200).json({
        success: true,
        edition,
        awards,
      });
    } catch (error) {
      next(error);
    }
  },
};
