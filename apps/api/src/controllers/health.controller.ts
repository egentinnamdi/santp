import type { NextFunction, Request, Response } from "express";
import { HealthModel } from "../models/health.model.js";

export const HealthController = {
  async check(
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const database = await HealthModel.checkDatabase();

      res.status(200).json({
        success: true,
        status: "ok",
        uptimeSeconds: Math.round(process.uptime()),
        database,
      });
    } catch (error) {
      next(error);
    }
  },
};
