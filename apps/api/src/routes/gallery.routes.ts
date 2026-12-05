import { Router } from "express";
import { z } from "zod";
import { GalleryController } from "../controllers/gallery.controller.js";
import { optionalAuth, requireAuth } from "../middlewares/auth.middleware.js";
import { requirePhase } from "../middlewares/phase.middleware.js";
import { validateRequest } from "../middlewares/validate.middleware.js";

const createAdvertSchema = z.object({
  body: z.object({
    placementSlug: z.string().trim().min(1, "Select an advert package"),
    title: z
      .string()
      .trim()
      .min(3, "Enter a headline (at least 3 characters)")
      .max(120, "Headline is too long"),
    description: z.string().trim().max(500).optional(),
    targetUrl: z.string().trim().max(240).nullable().optional(),
    imageUrl: z
      .string()
      .trim()
      .max(600_000, "Advert image is too large")
      .nullable()
      .optional(),
  }),
});

export const galleryRouter = Router();

galleryRouter.use(requirePhase(15));

// Gallery photos
galleryRouter.get("/photos", optionalAuth, GalleryController.listPhotos);
galleryRouter.get("/photos/:id", optionalAuth, GalleryController.getPhoto);

// Student campaigns
galleryRouter.get("/campaigns", optionalAuth, GalleryController.listCampaigns);
galleryRouter.get(
  "/campaigns/:slug",
  optionalAuth,
  GalleryController.getCampaign
);
galleryRouter.post(
  "/campaigns/:slug/support",
  requireAuth,
  GalleryController.toggleCampaignSupport
);

// Adverts
galleryRouter.get(
  "/adverts/placements",
  optionalAuth,
  GalleryController.listPlacements
);
galleryRouter.get("/adverts/mine", requireAuth, GalleryController.listMyAdverts);
galleryRouter.post(
  "/adverts",
  requireAuth,
  validateRequest(createAdvertSchema),
  GalleryController.createAdvert
);
