import crypto from "crypto";
import { query } from "../config/db.js";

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

interface SellerProfileRow {
  id: string;
  user_id: string;
  business_name: string;
  phone: string;
  address: string | null;
  category: string;
  id_document_url: string | null;
  status: SellerStatus;
  reviewed_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

interface ListingRow {
  id: string;
  slug: string;
  seller_user_id: string | null;
  listing_type: ListingType;
  title: string;
  detail_title: string | null;
  price_kobo: string | number;
  price_period: string | null;
  location: string | null;
  condition_label: string | null;
  description: string;
  amenities: unknown;
  image_url: string;
  gallery_urls: unknown;
  seller_name: string;
  seller_avatar_url: string | null;
  seller_verified: boolean;
  status: ListingStatus;
  created_at: Date;
  updated_at: Date;
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function mapSellerProfile(r: SellerProfileRow): SellerProfileRecord {
  return {
    id: r.id,
    userId: r.user_id,
    businessName: r.business_name,
    phone: r.phone,
    address: r.address,
    category: r.category,
    idDocumentUrl: r.id_document_url,
    status: r.status,
    reviewedAt: r.reviewed_at ? r.reviewed_at.toISOString() : null,
    createdAt: r.created_at.toISOString(),
    updatedAt: r.updated_at.toISOString(),
  };
}

function mapListing(r: ListingRow): MarketplaceListingRecord {
  const gallery = toStringArray(r.gallery_urls);
  return {
    id: r.id,
    slug: r.slug,
    sellerUserId: r.seller_user_id,
    listingType: r.listing_type,
    title: r.title,
    detailTitle: r.detail_title || r.title,
    priceKobo: Number(r.price_kobo),
    pricePeriod: r.price_period,
    location: r.location,
    conditionLabel: r.condition_label,
    description: r.description,
    amenities: toStringArray(r.amenities),
    imageUrl: r.image_url,
    galleryUrls: gallery.length > 0 ? gallery : [r.image_url],
    sellerName: r.seller_name,
    sellerAvatarUrl: r.seller_avatar_url,
    sellerVerified: r.seller_verified,
    status: r.status,
    createdAt: r.created_at.toISOString(),
    updatedAt: r.updated_at.toISOString(),
  };
}

export function generateListingSlug(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 44);
  const suffix = crypto.randomBytes(2).toString("hex");
  return `${base || "listing"}-${suffix}`;
}

export function formatSellerDisplayName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return parts[0] || "SANTP Seller";
  const first = parts[0];
  const lastInitial = parts[parts.length - 1]?.[0]?.toUpperCase() ?? "";
  return lastInitial ? `${first} ${lastInitial}.` : first;
}

export const MarketplaceModel = {
  async listListings(params: {
    type?: ListingType;
    q?: string;
    limit?: number;
  }): Promise<MarketplaceListingRecord[]> {
    const conditions: string[] = ["status = 'active'"];
    const values: unknown[] = [];

    if (params.type) {
      values.push(params.type);
      conditions.push(`listing_type = $${values.length}`);
    }

    if (params.q && params.q.trim().length > 0) {
      values.push(`%${params.q.trim()}%`);
      const idx = values.length;
      conditions.push(
        `(title ILIKE $${idx} OR COALESCE(detail_title, '') ILIKE $${idx} OR COALESCE(location, '') ILIKE $${idx} OR description ILIKE $${idx} OR COALESCE(condition_label, '') ILIKE $${idx} OR seller_name ILIKE $${idx})`
      );
    }

    const limit = Math.min(Math.max(params.limit ?? 60, 1), 100);
    values.push(limit);

    const result = await query<ListingRow>(
      `SELECT
         id, slug, seller_user_id, listing_type, title, detail_title,
         price_kobo, price_period, location, condition_label, description,
         amenities, image_url, gallery_urls, seller_name, seller_avatar_url,
         seller_verified, status, created_at, updated_at
       FROM marketplace_listings
       WHERE ${conditions.join(" AND ")}
       ORDER BY sort_order ASC, created_at DESC
       LIMIT $${values.length}`,
      values
    );

    return result.rows.map(mapListing);
  },

  async getListingBySlug(slug: string): Promise<MarketplaceListingRecord | null> {
    const result = await query<ListingRow>(
      `SELECT
         id, slug, seller_user_id, listing_type, title, detail_title,
         price_kobo, price_period, location, condition_label, description,
         amenities, image_url, gallery_urls, seller_name, seller_avatar_url,
         seller_verified, status, created_at, updated_at
       FROM marketplace_listings
       WHERE slug = $1
       LIMIT 1`,
      [slug]
    );
    const row = result.rows[0];
    return row ? mapListing(row) : null;
  },

  async getSellerProfileByUserId(
    userId: string
  ): Promise<SellerProfileRecord | null> {
    const result = await query<SellerProfileRow>(
      `SELECT
         id, user_id, business_name, phone, address, category,
         id_document_url, status, reviewed_at, created_at, updated_at
       FROM seller_profiles
       WHERE user_id = $1
       LIMIT 1`,
      [userId]
    );
    const row = result.rows[0];
    return row ? mapSellerProfile(row) : null;
  },

  async upsertSellerApplication(input: {
    userId: string;
    businessName: string;
    phone: string;
    address: string | null;
    category: string;
    idDocumentUrl: string | null;
  }): Promise<SellerProfileRecord> {
    const result = await query<SellerProfileRow>(
      `INSERT INTO seller_profiles (
         user_id, business_name, phone, address, category, id_document_url, status
       )
       VALUES ($1, $2, $3, $4, $5, $6, 'pending')
       ON CONFLICT (user_id) DO UPDATE SET
         business_name = EXCLUDED.business_name,
         phone = EXCLUDED.phone,
         address = EXCLUDED.address,
         category = EXCLUDED.category,
         id_document_url = COALESCE(EXCLUDED.id_document_url, seller_profiles.id_document_url),
         status = CASE
           WHEN seller_profiles.status = 'approved' THEN 'approved'
           ELSE 'pending'
         END,
         updated_at = NOW()
       RETURNING
         id, user_id, business_name, phone, address, category,
         id_document_url, status, reviewed_at, created_at, updated_at`,
      [
        input.userId,
        input.businessName,
        input.phone,
        input.address,
        input.category,
        input.idDocumentUrl,
      ]
    );
    return mapSellerProfile(result.rows[0]);
  },

  async createListing(input: {
    sellerUserId: string;
    listingType: ListingType;
    title: string;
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
  }): Promise<MarketplaceListingRecord> {
    const slug = generateListingSlug(input.title);
    const result = await query<ListingRow>(
      `INSERT INTO marketplace_listings (
         slug, seller_user_id, listing_type, title, detail_title,
         price_kobo, price_period, location, condition_label, description,
         amenities, image_url, gallery_urls, seller_name, seller_avatar_url,
         seller_verified, status, sort_order
       )
       VALUES (
         $1, $2, $3, $4, $4,
         $5, $6, $7, $8, $9,
         $10::jsonb, $11, $12::jsonb, $13, $14,
         $15, 'active', 0
       )
       RETURNING
         id, slug, seller_user_id, listing_type, title, detail_title,
         price_kobo, price_period, location, condition_label, description,
         amenities, image_url, gallery_urls, seller_name, seller_avatar_url,
         seller_verified, status, created_at, updated_at`,
      [
        slug,
        input.sellerUserId,
        input.listingType,
        input.title,
        input.priceKobo,
        input.pricePeriod,
        input.location,
        input.conditionLabel,
        input.description,
        JSON.stringify(input.amenities),
        input.imageUrl,
        JSON.stringify(input.galleryUrls),
        input.sellerName,
        input.sellerAvatarUrl,
        input.sellerVerified,
      ]
    );
    return mapListing(result.rows[0]);
  },
};
