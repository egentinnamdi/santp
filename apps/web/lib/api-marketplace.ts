import { apiRequest, ApiError } from "./api";

export { ApiError };

export type SellerStatus = "pending" | "approved" | "rejected";
export type ListingType = "item" | "accommodation";
export type ListingStatus = "active" | "sold" | "archived";

export interface SellerProfileRecord {
  id: string;
  userId: string;
  businessName: string;
  phone: string;
  address: string | null;
  category: string;
  idDocumentUrl: string | null;
  status: SellerStatus;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MarketplaceListingRecord {
  id: string;
  slug: string;
  sellerUserId: string | null;
  listingType: ListingType;
  title: string;
  detailTitle: string;
  priceKobo: number;
  pricePeriod: string | null;
  location: string | null;
  conditionLabel: string | null;
  description: string;
  amenities: string[];
  imageUrl: string;
  galleryUrls: string[];
  sellerName: string;
  sellerAvatarUrl: string | null;
  sellerVerified: boolean;
  status: ListingStatus;
  createdAt: string;
  updatedAt: string;
}

export interface MarketplaceListResponse {
  success: true;
  authenticated: boolean;
  listings: MarketplaceListingRecord[];
  sellerProfile: SellerProfileRecord | null;
}

export interface MarketplaceDetailResponse {
  success: true;
  authenticated: boolean;
  listing: MarketplaceListingRecord;
  sellerProfile: SellerProfileRecord | null;
  isOwner: boolean;
}

export interface SellerApplyPayload {
  businessName?: string;
  phone?: string;
  address: string;
  category: string;
  idDocumentUrl?: string | null;
}

export interface CreateListingPayload {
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
}

export function formatMarketplacePrice(
  priceKobo: number,
  pricePeriod?: string | null
): string {
  const naira = Math.round(priceKobo / 100);
  const formatted = `₦${naira.toLocaleString("en-NG")}`;
  return pricePeriod ? `${formatted} / ${pricePeriod}` : formatted;
}

export function parseNairaInputToKobo(raw: string): number | null {
  const cleaned = raw.replace(/[₦,\s]/g, "").trim();
  if (!cleaned) return null;
  const naira = Number(cleaned);
  if (!Number.isFinite(naira) || naira <= 0) return null;
  return Math.round(naira * 100);
}

export function compressImageFileToJpegDataUrl(
  file: File,
  maxDim = 960,
  quality = 0.78
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read selected photo."));
    reader.onload = () => {
      const src = typeof reader.result === "string" ? reader.result : "";
      if (!src) {
        reject(new Error("Invalid photo file."));
        return;
      }
      const img = new window.Image();
      img.onerror = () => reject(new Error("Could not decode photo."));
      img.onload = () => {
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas unavailable."));
          return;
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

export const marketplaceApi = {
  list(params?: { type?: ListingType; q?: string }) {
    const search = new URLSearchParams();
    if (params?.type) search.set("type", params.type);
    if (params?.q && params.q.trim().length > 0) search.set("q", params.q.trim());
    const qs = search.toString();
    return apiRequest<MarketplaceListResponse>(
      `/marketplace${qs ? `?${qs}` : ""}`
    );
  },

  getListing(slug: string) {
    return apiRequest<MarketplaceDetailResponse>(
      `/marketplace/listings/${encodeURIComponent(slug)}`
    );
  },

  applySeller(payload: SellerApplyPayload) {
    return apiRequest<{ success: true; sellerProfile: SellerProfileRecord }>(
      "/marketplace/seller/apply",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
  },

  createListing(payload: CreateListingPayload) {
    return apiRequest<{ success: true; listing: MarketplaceListingRecord }>(
      "/marketplace/listings",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
  },
};
