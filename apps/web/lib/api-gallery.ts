import { ApiError, apiRequest } from "./api";

export { ApiError };

export type AdvertStatus = "pending" | "active" | "rejected";

export interface GalleryPhotoItem {
  id: string;
  slug: string;
  title: string;
  caption: string;
  credit: string;
  imageUrl: string;
  layoutSlot: number;
  sortOrder: number;
  createdAt: string;
}

export interface CampaignItem {
  id: string;
  slug: string;
  title: string;
  description: string;
  goalCount: number;
  goalNote: string;
  supportersCount: number;
  imageUrl: string;
  isSupported: boolean;
  sortOrder: number;
  createdAt: string;
}

export interface AdvertPlacementItem {
  id: string;
  slug: string;
  label: string;
  description: string;
  amountKobo: number;
  durationDays: number;
  sortOrder: number;
}

export interface AdvertItem {
  id: string;
  userId: string;
  placementSlug: string;
  placementLabel: string;
  title: string;
  description: string;
  targetUrl: string | null;
  imageUrl: string | null;
  amountKobo: number;
  durationDays: number;
  status: AdvertStatus;
  createdAt: string;
  updatedAt: string;
}

export function formatAdvertNaira(kobo: number): string {
  const naira = Math.round(kobo / 100);
  return `₦${naira.toLocaleString("en-NG")}`;
}

export const galleryApi = {
  listPhotos() {
    return apiRequest<{
      success: true;
      photos: GalleryPhotoItem[];
    }>("/gallery/photos", {
      method: "GET",
      cache: "no-store",
    });
  },

  getPhoto(idOrSlug: string) {
    return apiRequest<{
      success: true;
      photo: GalleryPhotoItem;
      prevId: string | null;
      nextId: string | null;
      index: number;
      total: number;
    }>(`/gallery/photos/${encodeURIComponent(idOrSlug)}`, {
      method: "GET",
      cache: "no-store",
    });
  },

  listCampaigns() {
    return apiRequest<{
      success: true;
      campaigns: CampaignItem[];
    }>("/gallery/campaigns", {
      method: "GET",
      cache: "no-store",
    });
  },

  getCampaign(slug: string) {
    return apiRequest<{
      success: true;
      campaign: CampaignItem;
    }>(`/gallery/campaigns/${encodeURIComponent(slug)}`, {
      method: "GET",
      cache: "no-store",
    });
  },

  toggleCampaignSupport(slug: string) {
    return apiRequest<{
      success: true;
      supported: boolean;
      supportersCount: number;
      campaign: CampaignItem;
    }>(`/gallery/campaigns/${encodeURIComponent(slug)}/support`, {
      method: "POST",
    });
  },

  listPlacements() {
    return apiRequest<{
      success: true;
      placements: AdvertPlacementItem[];
    }>("/gallery/adverts/placements", {
      method: "GET",
      cache: "no-store",
    });
  },

  createAdvert(data: {
    placementSlug: string;
    title: string;
    description?: string;
    targetUrl?: string | null;
    imageUrl?: string | null;
  }) {
    return apiRequest<{
      success: true;
      message: string;
      advert: AdvertItem;
    }>("/gallery/adverts", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  listMyAdverts() {
    return apiRequest<{
      success: true;
      adverts: AdvertItem[];
    }>("/gallery/adverts/mine", {
      method: "GET",
      cache: "no-store",
    });
  },
};
