import type { NextFunction, Request, Response } from "express";
import { AppError } from "../middlewares/error.middleware.js";
import {
  CareersModel,
  type JobListingType,
} from "../models/careers.model.js";
import { NotificationModel } from "../models/notification.model.js";

export const CareersController = {
  async listJobs(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const rawType =
        typeof req.query.type === "string"
          ? req.query.type.trim().toLowerCase()
          : "";
      const type: JobListingType | undefined =
        rawType === "job" || rawType === "it_placement" ? rawType : undefined;
      const q =
        typeof req.query.q === "string" ? req.query.q.trim() : undefined;

      const jobs = await CareersModel.listJobs({
        type,
        q,
        userId: req.user?.id,
      });

      res.status(200).json({
        success: true,
        type: type ?? "all",
        jobs,
      });
    } catch (error) {
      next(error);
    }
  },

  async getJob(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { slug } = req.params as { slug: string };
      const job = await CareersModel.getJobBySlug(slug, req.user?.id);
      if (!job) {
        throw new AppError("Role not found.", 404);
      }

      if (
        job.status !== "open" &&
        req.user?.role !== "admin" &&
        req.user?.id !== job.postedByUserId
      ) {
        throw new AppError("Role not found.", 404);
      }

      res.status(200).json({
        success: true,
        job,
      });
    } catch (error) {
      next(error);
    }
  },

  async applyToJob(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Please sign in to apply for this role.", 401);
      }

      const { slug } = req.params as { slug: string };
      const job = await CareersModel.getJobBySlug(slug, req.user.id);
      if (!job || job.status !== "open") {
        throw new AppError("Role not found or no longer open.", 404);
      }

      const body = req.body as {
        fullName?: string;
        email?: string;
        phone?: string;
        portfolioUrl?: string;
        note: string;
        cvLabel?: string;
      };

      const fullName = body.fullName?.trim() || req.user.full_name;
      const email = body.email?.trim() || req.user.email;

      const { application, alreadyApplied } =
        await CareersModel.createApplication({
          jobId: job.id,
          userId: req.user.id,
          fullName,
          email,
          phone: body.phone?.trim() || null,
          portfolioUrl: body.portfolioUrl?.trim() || null,
          note: body.note.trim(),
          cvLabel: body.cvLabel?.trim() || null,
        });

      if (alreadyApplied) {
        throw new AppError(
          "You have already applied for this role.",
          409,
          { applicationId: application.id },
          true,
          "ALREADY_APPLIED"
        );
      }

      await NotificationModel.create({
        userId: req.user.id,
        type: "system",
        title: "Application sent!",
        body: `${job.company} received your application for ${job.title}.`,
        targetHref: `/careers/jobs/${encodeURIComponent(job.slug)}`,
      });

      res.status(201).json({
        success: true,
        message: "Application sent!",
        application,
        job: {
          slug: job.slug,
          title: job.title,
          company: job.company,
        },
      });
    } catch (error) {
      next(error);
    }
  },

  async createJob(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Please sign in to post a job.", 401);
      }

      const body = req.body as {
        title: string;
        company: string;
        location: string;
        workMode: string;
        listingType?: JobListingType;
        compensationLabel?: string;
        summary: string;
        requirements?: string[];
      };

      const inferredType: JobListingType =
        body.listingType ??
        (body.workMode.toLowerCase().includes("month") ||
        body.workMode.toLowerCase().includes("it") ||
        body.workMode.toLowerCase().includes("intern")
          ? "it_placement"
          : "job");

      const status = req.user.role === "admin" ? "open" : "pending";

      const job = await CareersModel.createJobListing({
        listingType: inferredType,
        title: body.title,
        company: body.company,
        location: body.location,
        workMode: body.workMode,
        compensationLabel: body.compensationLabel,
        summary: body.summary,
        requirements: body.requirements,
        postedByUserId: req.user.id,
        status,
      });

      await NotificationModel.create({
        userId: req.user.id,
        type: "system",
        title: status === "open" ? "Job post published" : "Job sent for review",
        body:
          status === "open"
            ? `"${job.title}" at ${job.company} is now live in Careers.`
            : `"${job.title}" at ${job.company} is waiting for admin review.`,
        targetHref: "/careers",
      });

      res.status(201).json({
        success: true,
        message:
          status === "open"
            ? "Job post is now live."
            : "An admin checks job posts before they go live.",
        job,
      });
    } catch (error) {
      next(error);
    }
  },

  async listTalents(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const q =
        typeof req.query.q === "string" ? req.query.q.trim() : undefined;
      const talents = await CareersModel.listTalents(q);

      res.status(200).json({
        success: true,
        talents,
      });
    } catch (error) {
      next(error);
    }
  },

  async getTalent(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { slug } = req.params as { slug: string };
      const talent = await CareersModel.getTalentBySlug(slug);
      if (!talent) {
        throw new AppError("Talent profile not found.", 404);
      }

      res.status(200).json({
        success: true,
        talent,
      });
    } catch (error) {
      next(error);
    }
  },
};
