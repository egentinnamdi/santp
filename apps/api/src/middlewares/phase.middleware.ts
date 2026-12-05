import type { NextFunction, Request, Response } from "express";
import { SystemModel } from "../models/system.model.js";
import { AppError } from "./error.middleware.js";

/**
 * Guards an API router behind a minimum active rollout phase.
 * If an admin rolls back the live phase below `minPhase`, requests fail cleanly
 * with HTTP 503 and code `PHASE_DISABLED` without touching data or requiring a redeploy.
 */
export function requirePhase(minPhase: number) {
  return async (
    _req: Request,
    _res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const activePhase = await SystemModel.getActivePhase();
      if (activePhase < minPhase) {
        next(
          new AppError(
            `Phase ${minPhase} is currently offline (active phase: ${activePhase}).`,
            503,
            { requiredPhase: minPhase, activePhase },
            true,
            "PHASE_DISABLED"
          )
        );
        return;
      }
      next();
    } catch (error) {
      next(error);
    }
  };
}
