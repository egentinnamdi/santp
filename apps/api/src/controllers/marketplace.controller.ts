import type { NextFunction, Request, Response } from "express";
import { AppError } from "../middlewares/error.middleware.js";
import {
  formatSellerDisplayName,
  MarketplaceModel,
  type ListingType,
} from "../models/marketplace.model.js";

const DEFAULT_ITEM_IMAGE = "/assets/marketplace/item-calc.png";
const DEFAULT_LODGE_IMAGE = "/assets/marketplace/lodge-odim.png";

function isSafeImageSource(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed.startsWith("/assets/")) return true;
  if (
    /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed) &&
    trimmed.length <= 2_200_000
  ) {
    return true;
  }
  return false;
}

export const MarketplaceController = {
  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const rawType = typeof req.query.type === "string" ? req.query.type : "";
      const type: ListingType | undefined =
        rawType === "item" || rawType === "accommodation" ? rawType : undefined;
      const q = typeof req.query.q === "string" ? req.query.q.trim() : "";

      const [listings, sellerProfile] = await Promise.all([
        MarketplaceModel.listListings({ type, q }),
        req.user
          ? MarketplaceModel.getSellerProfileByUserId(req.user.id)
          : Promise.resolve(null),
      ]);

      res.status(200).json({
        success: true,
        authenticated: Boolean(req.user),
        listings,
        sellerProfile,
      });
    } catch (error) {
      next(error);
    }
  },

  async getBySlug(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { slug } = req.params as { slug: string };
      const [listing, sellerProfile] = await Promise.all([
        MarketplaceModel.getListingBySlug(slug),
        req.user
          ? MarketplaceModel.getSellerProfileByUserId(req.user.id)
          : Promise.resolve(null),
      ]);

      if (!listing) {
        throw new AppError("Listing not found.", 404);
      }

      res.status(200).json({
        success: true,
        authenticated: Boolean(req.user),
        listing,
        sellerProfile,
        isOwner: Boolean(
          req.user && listing.sellerUserId && listing.sellerUserId === req.user.id
        ),
      });
    } catch (error) {
      next(error);
    }
  },

  async applySeller(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Please sign in to apply as a seller.", 401);
      }

      const body = req.body as {
        businessName?: string;
        phone?: string;
        address?: string;
        category: string;
        idDocumentUrl?: string | null;
      };

      const idDocumentUrl =
        body.idDocumentUrl && body.idDocumentUrl.trim().length > 0
          ? body.idDocumentUrl.trim()
          : null;

      if (idDocumentUrl && !isSafeImageSource(idDocumentUrl)) {
        throw new AppError(
          "Please upload a valid JPG, PNG, or WebP photo for your ID.",
          400
        );
      }

      const sellerProfile = await MarketplaceModel.upsertSellerApplication({
        userId: req.user.id,
        businessName:
          body.businessName?.trim() ||
          `${req.user.full_name.split(/\s+/)[0] || "Campus"} Store`,
        phone: body.phone?.trim() || "Campus Verified",
        address: body.address?.trim() || null,
        category: body.category.trim(),
        idDocumentUrl,
      });

      res.status(201).json({
        success: true,
        sellerProfile,
      });
    } catch (error) {
      next(error);
    }
  },

  async createListing(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Please sign in to publish a listing.", 401);
      }

      const body = req.body as {
        listingType?: ListingType;
        title: string;
        priceKobo: number;
        pricePeriod?: string | null;
        location?: string | null;
        conditionLabel?: string | null;
        description?: string | null;
        amenities?: string[];
        imageUrl?: string | null;
        galleryUrls?: string[];
      };

      const listingType: ListingType = body.listingType ?? "item";
      const defaultImage =
        listingType === "accommodation"
          ? DEFAULT_LODGE_IMAGE
          : DEFAULT_ITEM_IMAGE;

      const rawGallery = (body.galleryUrls ?? [])
        .map((url) => url.trim())
        .filter((url) => url.length > 0)
        .slice(0, 4);

      for (const url of rawGallery) {
        if (!isSafeImageSource(url)) {
          throw new AppError(
            "Listing photos must be JPG, PNG, or WebP images under 1.5MB.",
            400
          );
        }
      }

      let primaryImage = body.imageUrl?.trim() || rawGallery[0] || defaultImage;
      if (!isSafeImageSource(primaryImage)) {
        throw new AppError(
          "Listing photo must be a valid JPG, PNG, or WebP image.",
          400
        );
      }

      const galleryUrls =
        rawGallery.length > 0 ? rawGallery : [primaryImage];
      primaryImage = galleryUrls[0] ?? defaultImage;

      const sellerProfile = await MarketplaceModel.getSellerProfileByUserId(
        req.user.id
      );
      const sellerVerified =
        sellerProfile?.status === "approved" || req.user.role === "admin";

      const conditionLabel =
        body.conditionLabel?.trim() ||
        (listingType === "accommodation" ? "Self-contain" : "Fairly used");

      const description =
        body.description?.trim() ||
        (listingType === "accommodation"
          ? `${conditionLabel} available near campus. Request an inspection before payment.`
          : `${conditionLabel}. Available for inspection in a public place on campus before payment.`);

      const listing = await MarketplaceModel.createListing({
        sellerUserId: req.user.id,
        listingType,
        title: body.title.trim(),
        priceKobo: Math.round(body.priceKobo),
        pricePeriod:
          body.pricePeriod?.trim() ||
          (listingType === "accommodation" ? "year" : null),
        location:
          body.location?.trim() ||
          sellerProfile?.address ||
          (listingType === "accommodation" ? "Odim · Near campus" : "Campus pickup"),
        conditionLabel,
        description,
        amenities: (body.amenities ?? [])
          .map((a) => a.trim())
          .filter((a) => a.length > 0)
          .slice(0, 6),
        imageUrl: primaryImage,
        galleryUrls,
        sellerName:
          sellerProfile?.businessName ||
          formatSellerDisplayName(req.user.full_name),
        sellerAvatarUrl:
          req.user.avatar_url ?? "/assets/marketplace/seller-emeka.png",
        sellerVerified,
      });

      res.status(201).json({
        success: true,
        listing,
      });
    } catch (error) {
      next(error);
    }
  },
};
