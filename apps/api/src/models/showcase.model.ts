import { getPool, query } from "../config/db.js";

export interface TeamMemberAvatar {
  initials: string;
  name: string;
  spriteCol: number;
  spriteRow: number;
}

export interface ShowcaseProjectRecord {
  id: string;
  slug: string;
  title: string;
  category: string;
  creatorLabel: string;
  summary: string;
  coverImageUrl: string;
  heroImageUrl: string;
  teamMembers: TeamMemberAvatar[];
  tags: string[];
  isFeatured: boolean;
  applauseCount: number;
  isApplauded: boolean;
  sortOrder: number;
  createdAt: string;
}

export type CompetitionStatus = "open" | "coming_soon" | "closed";
export type CompetitionCardTheme = "navy" | "orange" | "muted";

export interface CompetitionStep {
  number: number;
  title: string;
  subtitle: string;
}

export interface CompetitionRecord {
  id: string;
  slug: string;
  title: string;
  heroTitleLines: string[];
  subtitle: string;
  status: CompetitionStatus;
  statusLabel: string;
  cardTheme: CompetitionCardTheme;
  steps: CompetitionStep[];
  eligibilityTitle: string;
  eligibilitySubtitle: string;
  sortOrder: number;
  createdAt: string;
}

export type EntryStatus = "pending" | "approved" | "rejected";

export interface CompetitionEntryRecord {
  id: string;
  competitionId: string;
  competitionSlug: string;
  competitionTitle: string;
  userId: string;
  submitterName: string;
  title: string;
  category: string;
  description: string;
  link: string | null;
  fileLabel: string | null;
  previewImageUrl: string | null;
  photos: string[];
  status: EntryStatus;
  createdAt: string;
}

interface ProjectRow {
  id: string;
  slug: string;
  title: string;
  category: string;
  creator_label: string;
  summary: string;
  cover_image_url: string;
  hero_image_url: string;
  team_members: TeamMemberAvatar[] | null;
  tags: string[] | null;
  is_featured: boolean;
  applause_count: number;
  is_applauded: boolean;
  sort_order: number;
  created_at: Date;
}

interface CompetitionRow {
  id: string;
  slug: string;
  title: string;
  hero_title_lines: string[] | null;
  subtitle: string;
  status: CompetitionStatus;
  status_label: string;
  card_theme: CompetitionCardTheme;
  steps: CompetitionStep[] | null;
  eligibility_title: string;
  eligibility_subtitle: string;
  sort_order: number;
  created_at: Date;
}

interface EntryRow {
  id: string;
  competition_id: string;
  competition_slug: string;
  competition_title: string;
  user_id: string;
  submitter_name: string;
  title: string;
  category: string;
  description: string;
  project_link: string | null;
  file_label: string | null;
  preview_image_url: string | null;
  photos: string[] | null;
  status: EntryStatus;
  created_at: Date;
}

function mapProject(row: ProjectRow): ShowcaseProjectRecord {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    category: row.category,
    creatorLabel: row.creator_label,
    summary: row.summary,
    coverImageUrl: row.cover_image_url,
    heroImageUrl: row.hero_image_url,
    teamMembers: Array.isArray(row.team_members) ? row.team_members : [],
    tags: Array.isArray(row.tags) ? row.tags : [],
    isFeatured: row.is_featured,
    applauseCount: row.applause_count,
    isApplauded: Boolean(row.is_applauded),
    sortOrder: row.sort_order,
    createdAt: row.created_at.toISOString(),
  };
}

function mapCompetition(row: CompetitionRow): CompetitionRecord {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    heroTitleLines:
      Array.isArray(row.hero_title_lines) && row.hero_title_lines.length > 0
        ? row.hero_title_lines
        : [row.title],
    subtitle: row.subtitle,
    status: row.status,
    statusLabel: row.status_label,
    cardTheme: row.card_theme,
    steps: Array.isArray(row.steps) ? row.steps : [],
    eligibilityTitle: row.eligibility_title,
    eligibilitySubtitle: row.eligibility_subtitle,
    sortOrder: row.sort_order,
    createdAt: row.created_at.toISOString(),
  };
}

function mapEntry(row: EntryRow): CompetitionEntryRecord {
  return {
    id: row.id,
    competitionId: row.competition_id,
    competitionSlug: row.competition_slug,
    competitionTitle: row.competition_title,
    userId: row.user_id,
    submitterName: row.submitter_name,
    title: row.title,
    category: row.category,
    description: row.description,
    link: row.project_link,
    fileLabel: row.file_label,
    previewImageUrl: row.preview_image_url,
    photos: Array.isArray(row.photos) ? row.photos : [],
    status: row.status,
    createdAt: row.created_at.toISOString(),
  };
}

export const ShowcaseModel = {
  async listProjects(userId?: string): Promise<ShowcaseProjectRecord[]> {
    const res = await query<ProjectRow>(
      `SELECT p.id, p.slug, p.title, p.category, p.creator_label, p.summary,
              p.cover_image_url, p.hero_image_url, p.team_members, p.tags,
              p.is_featured, p.applause_count, p.sort_order, p.created_at,
              CASE
                WHEN $1::uuid IS NOT NULL THEN EXISTS(
                  SELECT 1 FROM project_applause a
                  WHERE a.project_id = p.id AND a.user_id = $1::uuid
                )
                ELSE FALSE
              END AS is_applauded
       FROM showcase_projects p
       ORDER BY p.is_featured DESC, p.sort_order ASC, p.created_at DESC`,
      [userId ?? null]
    );
    return res.rows.map(mapProject);
  },

  async getProjectBySlug(
    slug: string,
    userId?: string
  ): Promise<ShowcaseProjectRecord | null> {
    const res = await query<ProjectRow>(
      `SELECT p.id, p.slug, p.title, p.category, p.creator_label, p.summary,
              p.cover_image_url, p.hero_image_url, p.team_members, p.tags,
              p.is_featured, p.applause_count, p.sort_order, p.created_at,
              CASE
                WHEN $2::uuid IS NOT NULL THEN EXISTS(
                  SELECT 1 FROM project_applause a
                  WHERE a.project_id = p.id AND a.user_id = $2::uuid
                )
                ELSE FALSE
              END AS is_applauded
       FROM showcase_projects p
       WHERE p.slug = $1
       LIMIT 1`,
      [slug, userId ?? null]
    );
    return res.rows[0] ? mapProject(res.rows[0]) : null;
  },

  async toggleApplause(
    slug: string,
    userId: string
  ): Promise<{ isApplauded: boolean; applauseCount: number } | null> {
    const client = await getPool().connect();
    try {
      await client.query("BEGIN");

      const projectRes = await client.query<{ id: string }>(
        `SELECT id FROM showcase_projects WHERE slug = $1 FOR UPDATE`,
        [slug]
      );
      const project = projectRes.rows[0];
      if (!project) {
        await client.query("ROLLBACK");
        return null;
      }

      const deleted = await client.query<{ id: string }>(
        `DELETE FROM project_applause
         WHERE project_id = $1::uuid AND user_id = $2::uuid
         RETURNING id`,
        [project.id, userId]
      );

      let isApplauded: boolean;
      let applauseCount: number;

      if (deleted.rowCount && deleted.rowCount > 0) {
        const updated = await client.query<{ applause_count: number }>(
          `UPDATE showcase_projects
           SET applause_count = GREATEST(0, applause_count - 1)
           WHERE id = $1::uuid
           RETURNING applause_count`,
          [project.id]
        );
        isApplauded = false;
        applauseCount = updated.rows[0].applause_count;
      } else {
        await client.query(
          `INSERT INTO project_applause (project_id, user_id)
           VALUES ($1::uuid, $2::uuid)
           ON CONFLICT (project_id, user_id) DO NOTHING`,
          [project.id, userId]
        );
        const updated = await client.query<{ applause_count: number }>(
          `UPDATE showcase_projects
           SET applause_count = applause_count + 1
           WHERE id = $1::uuid
           RETURNING applause_count`,
          [project.id]
        );
        isApplauded = true;
        applauseCount = updated.rows[0].applause_count;
      }

      await client.query("COMMIT");
      return { isApplauded, applauseCount };
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  },

  async listCompetitions(): Promise<CompetitionRecord[]> {
    const res = await query<CompetitionRow>(
      `SELECT id, slug, title, hero_title_lines, subtitle, status, status_label,
              card_theme, steps, eligibility_title, eligibility_subtitle,
              sort_order, created_at
       FROM competitions
       ORDER BY sort_order ASC, created_at ASC`
    );
    return res.rows.map(mapCompetition);
  },

  async getCompetitionBySlug(slug: string): Promise<CompetitionRecord | null> {
    const res = await query<CompetitionRow>(
      `SELECT id, slug, title, hero_title_lines, subtitle, status, status_label,
              card_theme, steps, eligibility_title, eligibility_subtitle,
              sort_order, created_at
       FROM competitions
       WHERE slug = $1
       LIMIT 1`,
      [slug]
    );
    return res.rows[0] ? mapCompetition(res.rows[0]) : null;
  },

  async countUserEntriesForCompetition(
    competitionId: string,
    userId: string
  ): Promise<number> {
    const res = await query<{ count: string }>(
      `SELECT COUNT(*)::text AS count
       FROM competition_entries
       WHERE competition_id = $1::uuid AND user_id = $2::uuid`,
      [competitionId, userId]
    );
    return Number.parseInt(res.rows[0]?.count ?? "0", 10) || 0;
  },

  async createCompetitionEntry(input: {
    competitionId: string;
    userId: string;
    title: string;
    category: string;
    description: string;
    link?: string | null;
    fileLabel?: string | null;
    previewImageUrl?: string | null;
    photos?: string[];
  }): Promise<CompetitionEntryRecord> {
    const photos = (input.photos ?? []).slice(0, 3);
    const preview =
      input.previewImageUrl ?? (photos.length > 0 ? photos[0] : null);

    const res = await query<EntryRow>(
      `WITH ins AS (
        INSERT INTO competition_entries (
          competition_id, user_id, title, category, description,
          project_link, file_label, preview_image_url, photos, status
        )
        VALUES (
          $1::uuid, $2::uuid, $3, $4, $5,
          $6, $7, $8, $9::jsonb, 'pending'
        )
        RETURNING *
      )
      SELECT ins.id, ins.competition_id, c.slug AS competition_slug,
             c.title AS competition_title, ins.user_id,
             u.full_name AS submitter_name, ins.title, ins.category,
             ins.description, ins.project_link, ins.file_label,
             ins.preview_image_url, ins.photos, ins.status, ins.created_at
      FROM ins
      INNER JOIN competitions c ON c.id = ins.competition_id
      INNER JOIN users u ON u.id = ins.user_id`,
      [
        input.competitionId,
        input.userId,
        input.title,
        input.category,
        input.description,
        input.link ?? null,
        input.fileLabel ?? null,
        preview,
        JSON.stringify(photos),
      ]
    );
    return mapEntry(res.rows[0]);
  },
};
