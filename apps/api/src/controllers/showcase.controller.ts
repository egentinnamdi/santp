import type { NextFunction, Request, Response } from "express";
import { AppError } from "../middlewares/error.middleware.js";
import { NotificationModel } from "../models/notification.model.js";
import { ShowcaseModel } from "../models/showcase.model.js";
import { pushService } from "../services/push.service.js";

function isSafeImageSource(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed.startsWith("/assets/")) return true;
  if (
    /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed) &&
    trimmed.length <= 2_000_000
  ) {
    return true;
  }
  return false;
}

export const ShowcaseController = {
  async getOverview(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const [projects, competitions] = await Promise.all([
        ShowcaseModel.listProjects(req.user?.id),
        ShowcaseModel.listCompetitions(),
      ]);

      const featuredProject =
        projects.find((p) => p.isFeatured) ?? projects[0] ?? null;
      const moreProjects = featuredProject
        ? projects.filter((p) => p.id !== featuredProject.id)
        : [];

      res.status(200).json({
        success: true,
        featuredProject,
        moreProjects,
        projects,
        featuredCompetitions: competitions,
      });
    } catch (error) {
      next(error);
    }
  },

  async getProject(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { slug } = req.params as { slug: string };
      const project = await ShowcaseModel.getProjectBySlug(slug, req.user?.id);
      if (!project) {
        throw new AppError("Project not found", 404);
      }

      res.status(200).json({
        success: true,
        project,
      });
    } catch (error) {
      next(error);
    }
  },

  async toggleApplause(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Please sign in to applaud this project.", 401);
      }

      const { slug } = req.params as { slug: string };
      const result = await ShowcaseModel.toggleApplause(slug, req.user.id);
      if (!result) {
        throw new AppError("Project not found", 404);
      }

      res.status(200).json({
        success: true,
        projectSlug: slug,
        isApplauded: result.isApplauded,
        applauseCount: result.applauseCount,
      });
    } catch (error) {
      next(error);
    }
  },

  async listCompetitions(
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const competitions = await ShowcaseModel.listCompetitions();
      res.status(200).json({
        success: true,
        competitions,
      });
    } catch (error) {
      next(error);
    }
  },

  async getCompetition(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { slug } = req.params as { slug: string };
      const competition = await ShowcaseModel.getCompetitionBySlug(slug);
      if (!competition) {
        throw new AppError("Competition not found", 404);
      }

      const userEntryCount = req.user
        ? await ShowcaseModel.countUserEntriesForCompetition(
            competition.id,
            req.user.id
          )
        : 0;

      res.status(200).json({
        success: true,
        competition,
        userEntryCount,
      });
    } catch (error) {
      next(error);
    }
  },

  async submitEntry(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Please sign in to submit an entry.", 401);
      }

      const { slug } = req.params as { slug: string };
      const competition = await ShowcaseModel.getCompetitionBySlug(slug);
      if (!competition) {
        throw new AppError("Competition not found", 404);
      }

      if (competition.status === "closed") {
        throw new AppError("Entries for this competition are closed.", 400);
      }
      if (competition.status === "coming_soon") {
        throw new AppError("Entries for this competition open soon.", 400);
      }

      const body = req.body as {
        title: string;
        category?: string;
        description: string;
        link?: string | null;
        fileLabel?: string | null;
        previewImageUrl?: string | null;
        photos?: string[];
      };

      const cleanedPhotos = (body.photos ?? [])
        .map((p) => p.trim())
        .filter((p) => p.length > 0);
      for (const photo of cleanedPhotos) {
        if (!isSafeImageSource(photo)) {
          throw new AppError(
            "Entry photos must be valid JPG, PNG, or WebP images.",
            400
          );
        }
      }
      const previewImageUrl = body.previewImageUrl?.trim() || null;
      if (previewImageUrl && !isSafeImageSource(previewImageUrl)) {
        throw new AppError(
          "Preview image must be a valid JPG, PNG, or WebP image.",
          400
        );
      }

      const entry = await ShowcaseModel.createCompetitionEntry({
        competitionId: competition.id,
        userId: req.user.id,
        title: body.title.trim(),
        category: body.category?.trim() || "Robotics",
        description: body.description.trim(),
        link: body.link?.trim() || null,
        fileLabel: body.fileLabel?.trim() || null,
        previewImageUrl,
        photos: cleanedPhotos,
      });

      const notifTitle = "Entry received!";
      const notifBody = `Your ${competition.title} entry "${entry.title}" is pending admin review.`;
      const targetHref = "/showcase";

      await Promise.allSettled([
        NotificationModel.create({
          userId: req.user.id,
          type: "system",
          title: notifTitle,
          body: notifBody,
          targetHref,
        }),
        pushService.sendPushToUser(req.user.id, {
          title: notifTitle,
          body: notifBody,
          url: targetHref,
          tag: `showcase-entry-${entry.id}`,
        }),
      ]);

      res.status(201).json({
        success: true,
        entry,
      });
    } catch (error) {
      next(error);
    }
  },
};
