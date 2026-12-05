import type { NextFunction, Request, Response } from "express";
import { AppError } from "../middlewares/error.middleware.js";
import { GalleryModel } from "../models/gallery.model.js";
import { NotificationModel } from "../models/notification.model.js";

function isSafeImageSource(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed.startsWith("/assets/")) return true;
  if (
    /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed) &&
    trimmed.length <= 600_000
  ) {
    return true;
  }
  return false;
}

export const GalleryController = {
  async listPhotos(
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const photos = await GalleryModel.listPhotos();
      res.status(200).json({
        success: true,
        photos,
      });
    } catch (error) {
      next(error);
    }
  },

  async getPhoto(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { id } = req.params as { id: string };
      const allPhotos = await GalleryModel.listPhotos();
      const index = allPhotos.findIndex(
        (item) => item.id === id || item.slug === id
      );

      if (index === -1) {
        const direct = await GalleryModel.findPhotoByIdOrSlug(id);
        if (!direct) {
          throw new AppError("Photo not found.", 404);
        }
        res.status(200).json({
          success: true,
          photo: direct,
          prevId: null,
          nextId: null,
          index: 0,
          total: 1,
        });
        return;
      }

      const photo = allPhotos[index]!;
      const prevPhoto = index > 0 ? allPhotos[index - 1]! : null;
      const nextPhoto =
        index < allPhotos.length - 1 ? allPhotos[index + 1]! : null;

      res.status(200).json({
        success: true,
        photo,
        prevId: prevPhoto ? prevPhoto.id : null,
        nextId: nextPhoto ? nextPhoto.id : null,
        index,
        total: allPhotos.length,
      });
    } catch (error) {
      next(error);
    }
  },

  async listCampaigns(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const campaigns = await GalleryModel.listCampaigns(req.user?.id ?? null);
      res.status(200).json({
        success: true,
        campaigns,
      });
    } catch (error) {
      next(error);
    }
  },

  async getCampaign(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { slug } = req.params as { slug: string };
      const campaign = await GalleryModel.findCampaignBySlug(
        slug,
        req.user?.id ?? null
      );
      if (!campaign) {
        throw new AppError("Campaign not found.", 404);
      }
      res.status(200).json({
        success: true,
        campaign,
      });
    } catch (error) {
      next(error);
    }
  },

  async toggleCampaignSupport(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Please sign in to support this campaign.", 401);
      }

      const { slug } = req.params as { slug: string };
      const result = await GalleryModel.toggleCampaignSupport(
        slug,
        req.user.id
      );
      if (!result) {
        throw new AppError("Campaign not found.", 404);
      }

      res.status(200).json({
        success: true,
        supported: result.supported,
        supportersCount: result.campaign.supportersCount,
        campaign: result.campaign,
      });
    } catch (error) {
      next(error);
    }
  },

  async listPlacements(
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const placements = await GalleryModel.listPlacements();
      res.status(200).json({
        success: true,
        placements,
      });
    } catch (error) {
      next(error);
    }
  },

  async createAdvert(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Please sign in to submit an advert.", 401);
      }

      const {
        placementSlug,
        title,
        description,
        targetUrl,
        imageUrl,
      } = req.body as {
        placementSlug: string;
        title: string;
        description?: string;
        targetUrl?: string | null;
        imageUrl?: string | null;
      };

      const placement = await GalleryModel.findPlacementBySlug(placementSlug);
      if (!placement) {
        throw new AppError("Selected advert package was not found.", 404);
      }

      const cleanImageUrl = imageUrl?.trim() ? imageUrl.trim() : null;
      if (cleanImageUrl && !isSafeImageSource(cleanImageUrl)) {
        throw new AppError(
          "Advert image must be a valid JPG, PNG, or WebP image.",
          400
        );
      }

      const advert = await GalleryModel.createAdvert({
        userId: req.user.id,
        placement,
        title: title.trim(),
        description: (description ?? "").trim(),
        targetUrl: targetUrl?.trim() ? targetUrl.trim() : null,
        imageUrl: cleanImageUrl,
      });

      await Promise.allSettled([
        NotificationModel.create({
          userId: req.user.id,
          type: "system",
          title: "Advert sent for review",
          body: `"${advert.title}" (${advert.placementLabel}) is pending admin approval.`,
          targetHref: "/gallery/advertise/mine",
        }),
      ]);

      res.status(201).json({
        success: true,
        message: "Advert submitted for admin review.",
        advert,
      });
    } catch (error) {
      next(error);
    }
  },

  async listMyAdverts(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Please sign in to view your adverts.", 401);
      }

      const adverts = await GalleryModel.listUserAdverts(req.user.id);
      res.status(200).json({
        success: true,
        adverts,
      });
    } catch (error) {
      next(error);
    }
  },
};
