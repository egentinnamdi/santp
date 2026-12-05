import type { NextFunction, Request, Response } from "express";
import { SystemModel } from "../models/system.model.js";

export const SystemController = {
  async getPhaseState(
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const state = await SystemModel.getPhaseState();
      res.status(200).json({
        success: true,
        ...state,
      });
    } catch (error) {
      next(error);
    }
  },
};
