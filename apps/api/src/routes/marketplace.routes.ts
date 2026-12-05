import { Router } from "express";
import { z } from "zod";
import { MarketplaceController } from "../controllers/marketplace.controller.js";
import { optionalAuth, requireAuth } from "../middlewares/auth.middleware.js";
import { requirePhase } from "../middlewares/phase.middleware.js";
import { validateRequest } from "../middlewares/validate.middleware.js";

const sellerApplySchema = z.object({
  body: z.object({
    businessName: z.string().trim().max(80).optional(),
    phone: z.string().trim().max(32).optional(),
    address: z
      .string()
      .trim()
      .min(2, "Enter your lodge or shop address")
      .max(160, "Address is too long"),
    category: z
      .string()
      .trim()
      .min(2, "Choose at least one category")
      .max(160, "Category selection is too long"),
    idDocumentUrl: z.string().max(2_200_000).optional().nullable(),
  }),
});

const createListingSchema = z.object({
  body: z.object({
    listingType: z.enum(["item", "accommodation"]).optional(),
    title: z
      .string()
      .trim()
      .min(2, "Enter an item name")
      .max(120, "Item name is too long"),
    priceKobo: z
      .number()
      .int("Price must be a whole number")
      .min(10_000, "Enter a valid price")
      .max(5_000_000_000, "Price is too high"),
    pricePeriod: z.string().trim().max(24).optional().nullable(),
    location: z.string().trim().max(120).optional().nullable(),
    conditionLabel: z.string().trim().max(60).optional().nullable(),
    description: z.string().trim().max(1200).optional().nullable(),
    amenities: z.array(z.string().trim().max(40)).max(6).optional(),
    imageUrl: z.string().max(2_200_000).optional().nullable(),
    galleryUrls: z.array(z.string().max(2_200_000)).max(4).optional(),
  }),
});

export const marketplaceRouter = Router();

marketplaceRouter.use(requirePhase(11));

marketplaceRouter.get("/", optionalAuth, MarketplaceController.list);
marketplaceRouter.get(
  "/listings/:slug",
  optionalAuth,
  MarketplaceController.getBySlug
);
marketplaceRouter.post(
  "/seller/apply",
  requireAuth,
  validateRequest(sellerApplySchema),
  MarketplaceController.applySeller
);
marketplaceRouter.post(
  "/listings",
  requireAuth,
  validateRequest(createListingSchema),
  MarketplaceController.createListing
);
