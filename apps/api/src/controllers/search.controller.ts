import type { NextFunction, Request, Response } from "express";
import { SearchModel, type SearchScope } from "../models/search.model.js";

export const SearchController = {
  async search(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const q = typeof req.query.q === "string" ? req.query.q : "";
      const rawType = typeof req.query.type === "string" ? req.query.type : "all";
      const scope: SearchScope =
        rawType === "trainings" || rawType === "news" || rawType === "people"
          ? rawType
          : "all";

      const results = await SearchModel.search(q, scope);

      res.status(200).json({
        success: true,
        query: q.trim(),
        scope,
        total: results.length,
        results,
      });
    } catch (error) {
      next(error);
    }
  },
};
