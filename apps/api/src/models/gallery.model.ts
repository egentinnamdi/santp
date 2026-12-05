import { getPool, query } from "../config/db.js";

export type AdvertStatus = "pending" | "active" | "rejected";

export interface GalleryPhotoRecord {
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

export interface CampaignRecord {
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

export interface AdvertPlacementRecord {
  id: string;
  slug: string;
  label: string;
  description: string;
  amountKobo: number;
  durationDays: number;
  sortOrder: number;
}

export interface AdvertRecord {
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

interface GalleryPhotoRow {
  id: string;
  slug: string;
  title: string;
  caption: string;
  credit: string;
  image_url: string;
  layout_slot: number;
  sort_order: number;
  created_at: Date;
}

interface CampaignRow {
  id: string;
  slug: string;
  title: string;
  description: string;
  goal_count: number;
  goal_note: string;
  supporters_count: number;
  image_url: string;
  is_supported: boolean;
  sort_order: number;
  created_at: Date;
}

interface AdvertPlacementRow {
  id: string;
  slug: string;
  label: string;
  description: string;
  amount_kobo: number;
  duration_days: number;
  sort_order: number;
}

interface AdvertRow {
  id: string;
  user_id: string;
  placement_slug: string;
  placement_label: string;
  title: string;
  description: string;
  target_url: string | null;
  image_url: string | null;
  amount_kobo: number;
  duration_days: number;
  status: AdvertStatus;
  created_at: Date;
  updated_at: Date;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function mapPhoto(row: GalleryPhotoRow): GalleryPhotoRecord {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    caption: row.caption,
    credit: row.credit,
    imageUrl: row.image_url,
    layoutSlot: Number(row.layout_slot),
    sortOrder: Number(row.sort_order),
    createdAt: row.created_at.toISOString(),
  };
}

function mapCampaign(row: CampaignRow): CampaignRecord {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    goalCount: Number(row.goal_count),
    goalNote: row.goal_note,
    supportersCount: Number(row.supporters_count),
    imageUrl: row.image_url,
    isSupported: Boolean(row.is_supported),
    sortOrder: Number(row.sort_order),
    createdAt: row.created_at.toISOString(),
  };
}

function mapPlacement(row: AdvertPlacementRow): AdvertPlacementRecord {
  return {
    id: row.id,
    slug: row.slug,
    label: row.label,
    description: row.description,
    amountKobo: Number(row.amount_kobo),
    durationDays: Number(row.duration_days),
    sortOrder: Number(row.sort_order),
  };
}

function mapAdvert(row: AdvertRow): AdvertRecord {
  return {
    id: row.id,
    userId: row.user_id,
    placementSlug: row.placement_slug,
    placementLabel: row.placement_label,
    title: row.title,
    description: row.description,
    targetUrl: row.target_url,
    imageUrl: row.image_url,
    amountKobo: Number(row.amount_kobo),
    durationDays: Number(row.duration_days),
    status: row.status,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

export const GalleryModel = {
  async listPhotos(): Promise<GalleryPhotoRecord[]> {
    const result = await query<GalleryPhotoRow>(
      `SELECT id, slug, title, caption, credit, image_url, layout_slot, sort_order, created_at
       FROM gallery_photos
       ORDER BY sort_order ASC, created_at DESC`
    );
    return result.rows.map(mapPhoto);
  },

  async findPhotoByIdOrSlug(
    idOrSlug: string
  ): Promise<GalleryPhotoRecord | null> {
    const isUuid = UUID_REGEX.test(idOrSlug);
    const result = await query<GalleryPhotoRow>(
      isUuid
        ? `SELECT id, slug, title, caption, credit, image_url, layout_slot, sort_order, created_at
           FROM gallery_photos
           WHERE id = $1::uuid
           LIMIT 1`
        : `SELECT id, slug, title, caption, credit, image_url, layout_slot, sort_order, created_at
           FROM gallery_photos
           WHERE slug = $1
           LIMIT 1`,
      [idOrSlug]
    );
    const row = result.rows[0];
    return row ? mapPhoto(row) : null;
  },

  async listCampaigns(userId?: string | null): Promise<CampaignRecord[]> {
    const result = await query<CampaignRow>(
      `SELECT
         c.id,
         c.slug,
         c.title,
         c.description,
         c.goal_count,
         c.goal_note,
         c.supporters_count,
         c.image_url,
         c.sort_order,
         c.created_at,
         CASE
           WHEN $1::uuid IS NULL THEN FALSE
           ELSE EXISTS (
             SELECT 1
             FROM campaign_supporters cs
             WHERE cs.campaign_id = c.id AND cs.user_id = $1::uuid
           )
         END AS is_supported
       FROM campaigns c
       ORDER BY c.sort_order ASC, c.created_at DESC`,
      [userId ?? null]
    );
    return result.rows.map(mapCampaign);
  },

  async findCampaignBySlug(
    slugOrId: string,
    userId?: string | null
  ): Promise<CampaignRecord | null> {
    const isUuid = UUID_REGEX.test(slugOrId);
    const result = await query<CampaignRow>(
      `SELECT
         c.id,
         c.slug,
         c.title,
         c.description,
         c.goal_count,
         c.goal_note,
         c.supporters_count,
         c.image_url,
         c.sort_order,
         c.created_at,
         CASE
           WHEN $2::uuid IS NULL THEN FALSE
           ELSE EXISTS (
             SELECT 1
             FROM campaign_supporters cs
             WHERE cs.campaign_id = c.id AND cs.user_id = $2::uuid
           )
         END AS is_supported
       FROM campaigns c
       WHERE ${isUuid ? "c.id = $1::uuid" : "c.slug = $1"}
       LIMIT 1`,
      [slugOrId, userId ?? null]
    );
    const row = result.rows[0];
    return row ? mapCampaign(row) : null;
  },

  async toggleCampaignSupport(
    slugOrId: string,
    userId: string
  ): Promise<{ supported: boolean; campaign: CampaignRecord } | null> {
    const client = await getPool().connect();
    try {
      await client.query("BEGIN");
      const isUuid = UUID_REGEX.test(slugOrId);
      const campaignRes = await client.query<{
        id: string;
        slug: string;
      }>(
        `SELECT id, slug FROM campaigns WHERE ${
          isUuid ? "id = $1::uuid" : "slug = $1"
        } FOR UPDATE`,
        [slugOrId]
      );
      const target = campaignRes.rows[0];
      if (!target) {
        await client.query("ROLLBACK");
        return null;
      }

      const existing = await client.query<{ id: string }>(
        `SELECT id FROM campaign_supporters WHERE campaign_id = $1 AND user_id = $2`,
        [target.id, userId]
      );

      let supported = false;
      if (existing.rows.length > 0) {
        await client.query(
          `DELETE FROM campaign_supporters WHERE campaign_id = $1 AND user_id = $2`,
          [target.id, userId]
        );
        await client.query(
          `UPDATE campaigns
           SET supporters_count = GREATEST(0, supporters_count - 1)
           WHERE id = $1`,
          [target.id]
        );
        supported = false;
      } else {
        await client.query(
          `INSERT INTO campaign_supporters (campaign_id, user_id)
           VALUES ($1, $2)
           ON CONFLICT (campaign_id, user_id) DO NOTHING`,
          [target.id, userId]
        );
        await client.query(
          `UPDATE campaigns
           SET supporters_count = supporters_count + 1
           WHERE id = $1`,
          [target.id]
        );
        supported = true;
      }

      const updatedRes = await client.query<CampaignRow>(
        `SELECT
           c.id,
           c.slug,
           c.title,
           c.description,
           c.goal_count,
           c.goal_note,
           c.supporters_count,
           c.image_url,
           c.sort_order,
           c.created_at,
           $2::boolean AS is_supported
         FROM campaigns c
         WHERE c.id = $1`,
        [target.id, supported]
      );

      await client.query("COMMIT");
      const updated = updatedRes.rows[0];
      return updated
        ? { supported, campaign: mapCampaign(updated) }
        : null;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  },

  async listPlacements(): Promise<AdvertPlacementRecord[]> {
    const result = await query<AdvertPlacementRow>(
      `SELECT id, slug, label, description, amount_kobo, duration_days, sort_order
       FROM advert_placements
       ORDER BY sort_order ASC`
    );
    return result.rows.map(mapPlacement);
  },

  async findPlacementBySlug(
    slug: string
  ): Promise<AdvertPlacementRecord | null> {
    const result = await query<AdvertPlacementRow>(
      `SELECT id, slug, label, description, amount_kobo, duration_days, sort_order
       FROM advert_placements
       WHERE slug = $1
       LIMIT 1`,
      [slug]
    );
    const row = result.rows[0];
    return row ? mapPlacement(row) : null;
  },

  async createAdvert(input: {
    userId: string;
    placement: AdvertPlacementRecord;
    title: string;
    description: string;
    targetUrl: string | null;
    imageUrl: string | null;
  }): Promise<AdvertRecord> {
    const result = await query<AdvertRow>(
      `INSERT INTO adverts (
         user_id,
         placement_slug,
         placement_label,
         title,
         description,
         target_url,
         image_url,
         amount_kobo,
         duration_days,
         status
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'pending')
       RETURNING id, user_id, placement_slug, placement_label, title, description,
                 target_url, image_url, amount_kobo, duration_days, status, created_at, updated_at`,
      [
        input.userId,
        input.placement.slug,
        input.placement.label,
        input.title,
        input.description,
        input.targetUrl,
        input.imageUrl,
        input.placement.amountKobo,
        input.placement.durationDays,
      ]
    );
    const row = result.rows[0];
    if (!row) {
      throw new Error("Failed to create advert record");
    }
    return mapAdvert(row);
  },

  async listUserAdverts(userId: string): Promise<AdvertRecord[]> {
    const result = await query<AdvertRow>(
      `SELECT id, user_id, placement_slug, placement_label, title, description,
              target_url, image_url, amount_kobo, duration_days, status, created_at, updated_at
       FROM adverts
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [userId]
    );
    return result.rows.map(mapAdvert);
  },
};
