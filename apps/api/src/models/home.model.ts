import { query } from "../config/db.js";

export interface AnnouncementItem {
  id: string;
  label: string;
  title: string;
  targetHref: string;
}

export interface TrainingItem {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  scheduleLabel: string;
  lessonsCount: number;
  isFree: boolean;
  isFeatured: boolean;
  thumbnailUrl: string | null;
  isJoined: boolean;
}

export interface NewsPostItem {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  authorLabel: string;
  thumbnailUrl: string | null;
  publishedAt: string;
}

export const HomeModel = {
  async getActiveAnnouncement(): Promise<AnnouncementItem | null> {
    const result = await query<{
      id: string;
      label: string;
      title: string;
      target_href: string;
    }>(
      `SELECT id, label, title, target_href
       FROM announcements
       WHERE is_active = TRUE
       ORDER BY created_at DESC
       LIMIT 1`
    );

    const row = result.rows[0];
    if (!row) return null;

    return {
      id: row.id,
      label: row.label,
      title: row.title,
      targetHref: row.target_href,
    };
  },

  async getFeaturedTraining(userId?: string): Promise<TrainingItem | null> {
    const result = await query<{
      id: string;
      slug: string;
      title: string;
      subtitle: string | null;
      schedule_label: string;
      lessons_count: number;
      is_free: boolean;
      is_featured: boolean;
      thumbnail_url: string | null;
      is_joined: boolean;
    }>(
      `SELECT
         t.*,
         CASE
           WHEN $1::uuid IS NULL THEN FALSE
           ELSE EXISTS (
             SELECT 1 FROM training_enrollments te
             WHERE te.training_id = t.id AND te.user_id = $1::uuid
           )
         END AS is_joined
       FROM trainings t
       ORDER BY t.is_featured DESC, t.created_at ASC
       LIMIT 1`,
      [userId ?? null]
    );

    const row = result.rows[0];
    if (!row) return null;

    return {
      id: row.id,
      slug: row.slug,
      title: row.title,
      subtitle: row.subtitle,
      scheduleLabel: row.schedule_label,
      lessonsCount: row.lessons_count,
      isFree: row.is_free,
      isFeatured: row.is_featured,
      thumbnailUrl: row.thumbnail_url,
      isJoined: row.is_joined,
    };
  },

  async getLatestNews(limit = 5): Promise<NewsPostItem[]> {
    const result = await query<{
      id: string;
      slug: string;
      title: string;
      summary: string | null;
      author_label: string;
      thumbnail_url: string | null;
      published_at: Date;
    }>(
      `SELECT id, slug, title, summary, author_label, thumbnail_url, published_at
       FROM news_posts
       WHERE is_approved = TRUE
       ORDER BY published_at DESC
       LIMIT $1`,
      [limit]
    );

    return result.rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      title: row.title,
      summary: row.summary,
      authorLabel: row.author_label,
      thumbnailUrl: row.thumbnail_url,
      publishedAt: row.published_at.toISOString(),
    }));
  },

  async enrollInTraining(
    trainingId: string,
    userId: string
  ): Promise<{ joined: boolean }> {
    const training = await query<{ id: string }>(
      `SELECT id FROM trainings WHERE id = $1 LIMIT 1`,
      [trainingId]
    );
    if (!training.rows[0]) {
      return { joined: false };
    }

    await query(
      `INSERT INTO training_enrollments (training_id, user_id)
       VALUES ($1, $2)
       ON CONFLICT (training_id, user_id) DO NOTHING`,
      [trainingId, userId]
    );

    return { joined: true };
  },
};
