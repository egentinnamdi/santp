import { query } from "../config/db.js";
import type { MemberType } from "./user.model.js";

export type SearchScope = "all" | "trainings" | "news" | "people";

export interface SearchTrainingResult {
  kind: "training";
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  thumbnailUrl: string | null;
  isFree: boolean;
}

export interface SearchNewsResult {
  kind: "news";
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  publishedAt: string;
  thumbnailUrl: string | null;
}

export interface SearchPersonResult {
  kind: "person";
  id: string;
  fullName: string;
  subtitle: string;
  memberType: MemberType;
  department: string | null;
}

export type SearchResultItem =
  | SearchTrainingResult
  | SearchNewsResult
  | SearchPersonResult;

export const SearchModel = {
  async search(
    rawQuery: string,
    scope: SearchScope = "all"
  ): Promise<SearchResultItem[]> {
    const q = rawQuery.trim();
    const pattern = q ? `%${q}%` : "%";

    const results: SearchResultItem[] = [];

    if (scope === "all" || scope === "trainings") {
      const trainings = await query<{
        id: string;
        slug: string;
        title: string;
        subtitle: string | null;
        lessons_count: number;
        is_free: boolean;
        thumbnail_url: string | null;
      }>(
        `SELECT id, slug, title, subtitle, lessons_count, is_free, thumbnail_url
         FROM trainings
         WHERE title ILIKE $1 OR COALESCE(subtitle, '') ILIKE $1 OR schedule_label ILIKE $1
         ORDER BY is_featured DESC, created_at ASC
         LIMIT 12`,
        [pattern]
      );

      for (const row of trainings.rows) {
        results.push({
          kind: "training",
          id: row.id,
          slug: row.slug,
          title: row.title,
          subtitle: `Training · ${row.lessons_count} lessons`,
          thumbnailUrl: row.thumbnail_url,
          isFree: row.is_free,
        });
      }
    }

    if (scope === "all" || scope === "news") {
      const news = await query<{
        id: string;
        slug: string;
        title: string;
        summary: string | null;
        author_label: string;
        published_at: Date;
        thumbnail_url: string | null;
      }>(
        `SELECT id, slug, title, summary, author_label, published_at, thumbnail_url
         FROM news_posts
         WHERE is_approved = TRUE
           AND (title ILIKE $1 OR COALESCE(summary, '') ILIKE $1 OR author_label ILIKE $1)
         ORDER BY published_at DESC
         LIMIT 12`,
        [pattern]
      );

      for (const row of news.rows) {
        results.push({
          kind: "news",
          id: row.id,
          slug: row.slug,
          title: row.title,
          subtitle: row.author_label,
          publishedAt: row.published_at.toISOString(),
          thumbnailUrl: row.thumbnail_url,
        });
      }
    }

    if (scope === "all" || scope === "people") {
      const people = await query<{
        id: string;
        full_name: string;
        member_type: MemberType;
        department: string | null;
        role: string;
      }>(
        `SELECT id, full_name, member_type, department, role
         FROM users
         WHERE approval_status = 'approved'
           AND (full_name ILIKE $1 OR COALESCE(department, '') ILIKE $1)
         ORDER BY created_at DESC
         LIMIT 12`,
        [pattern]
      );

      for (const row of people.rows) {
        const tag =
          row.role === "admin"
            ? "Admin"
            : row.member_type === "within"
              ? "Member · Within"
              : "Member · Outside";
        results.push({
          kind: "person",
          id: row.id,
          fullName: row.full_name,
          subtitle: row.department ? `${tag} · ${row.department}` : tag,
          memberType: row.member_type,
          department: row.department,
        });
      }
    }

    return results;
  },
};
