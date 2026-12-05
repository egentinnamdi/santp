import { Router } from "express";
import { z } from "zod";
import { NewsController } from "../controllers/news.controller.js";
import { optionalAuth, requireAuth } from "../middlewares/auth.middleware.js";
import { requirePhase } from "../middlewares/phase.middleware.js";
import { validateRequest } from "../middlewares/validate.middleware.js";

const createPostSchema = z.object({
  body: z.object({
    category: z.enum(["academy", "events", "christian"]),
    title: z
      .string()
      .trim()
      .min(4, "Headline must be at least 4 characters")
      .max(120, "Headline is too long"),
    body: z
      .string()
      .trim()
      .min(10, "Please add a few more details")
      .max(2000, "Post is too long"),
    thumbnailUrl: z.string().trim().max(250_000).optional().nullable(),
  }),
});

const createCommentSchema = z.object({
  body: z.object({
    body: z
      .string()
      .trim()
      .min(1, "Write a comment first")
      .max(600, "Comment is too long"),
    parentId: z.string().uuid().optional().nullable(),
  }),
});

export const newsRouter = Router();

newsRouter.use(requirePhase(4));

newsRouter.get("/", optionalAuth, NewsController.listFeed);
newsRouter.post(
  "/",
  requireAuth,
  validateRequest(createPostSchema),
  NewsController.createPost
);
newsRouter.get("/:slug", optionalAuth, NewsController.getPost);
newsRouter.post("/:slug/like", requireAuth, NewsController.toggleLike);
newsRouter.get("/:slug/comments", optionalAuth, NewsController.listComments);
newsRouter.post(
  "/:slug/comments",
  requireAuth,
  validateRequest(createCommentSchema),
  NewsController.createComment
);
newsRouter.post(
  "/comments/:commentId/like",
  requireAuth,
  NewsController.toggleCommentLike
);
