import crypto from "crypto";
import { getPool, query } from "../config/db.js";
import { AppError } from "../middlewares/error.middleware.js";

export type PageantCategory = "miss" | "mr";
export type PageantVoteBundle = "free" | "5" | "20" | "50";

export interface VoteBundleSpec {
  bundle: PageantVoteBundle;
  label: string;
  sublabel: string;
  votesCount: number;
  amountKobo: number;
  priceLabel: string;
  ctaLabel: string;
}

export const VOTE_BUNDLES: Record<PageantVoteBundle, VoteBundleSpec> = {
  free: {
    bundle: "free",
    label: "Free vote",
    sublabel: "1 vote",
    votesCount: 1,
    amountKobo: 0,
    priceLabel: "Free",
    ctaLabel: "Cast free vote",
  },
  "5": {
    bundle: "5",
    label: "5 votes",
    sublabel: "₦50 each",
    votesCount: 5,
    amountKobo: 25_000,
    priceLabel: "₦250",
    ctaLabel: "Pay ₦250",
  },
  "20": {
    bundle: "20",
    label: "20 votes",
    sublabel: "₦50 each",
    votesCount: 20,
    amountKobo: 100_000,
    priceLabel: "₦1,000",
    ctaLabel: "Pay ₦1,000",
  },
  "50": {
    bundle: "50",
    label: "50 votes",
    sublabel: "₦50 each",
    votesCount: 50,
    amountKobo: 250_000,
    priceLabel: "₦2,500",
    ctaLabel: "Pay ₦2,500",
  },
};

export const VOTE_BUNDLE_LIST: VoteBundleSpec[] = [
  VOTE_BUNDLES.free,
  VOTE_BUNDLES["5"],
  VOTE_BUNDLES["20"],
  VOTE_BUNDLES["50"],
];

export interface PageantEditionRecord {
  id: string;
  slug: string;
  title: string;
  seasonLabel: string;
  status: "open" | "closed" | "archived";
  isActive: boolean;
  votingEndsAt: string | null;
  pastWinner: {
    eyebrow: string;
    title: string;
    name: string;
    message: string;
    photoUrl: string;
  };
}

export interface PageantContestantRecord {
  id: string;
  editionId: string;
  slug: string;
  category: PageantCategory;
  contestantNumber: string;
  displayName: string;
  department: string;
  levelLabel: string;
  quote: string;
  photoUrl: string;
  votesCount: number;
  position: number;
  positionLabel: string;
  sortOrder: number;
}

export interface PageantVoteRecord {
  id: string;
  editionId: string;
  contestantId: string;
  userId: string;
  category: PageantCategory;
  bundle: PageantVoteBundle;
  votesCount: number;
  amountKobo: number;
  paymentReference: string | null;
  createdAt: string;
}

export interface PageantAwardRecord {
  id: string;
  editionId: string;
  title: string;
  recipientName: string;
  badgeColor: string;
  iconTone: "light" | "dark";
  sortOrder: number;
}

interface EditionRow {
  id: string;
  slug: string;
  title: string;
  season_label: string;
  status: "open" | "closed" | "archived";
  is_active: boolean;
  voting_ends_at: Date | null;
  past_winner_eyebrow: string;
  past_winner_title: string;
  past_winner_name: string;
  past_winner_message: string;
  past_winner_photo_url: string;
}

interface ContestantRow {
  id: string;
  edition_id: string;
  slug: string;
  category: PageantCategory;
  contestant_number: string;
  display_name: string;
  department: string;
  level_label: string;
  quote: string;
  photo_url: string;
  votes_count: number;
  position: number;
  sort_order: number;
}

interface VoteRow {
  id: string;
  edition_id: string;
  contestant_id: string;
  user_id: string;
  category: PageantCategory;
  bundle: PageantVoteBundle;
  votes_count: number;
  amount_kobo: number;
  payment_reference: string | null;
  created_at: Date;
}

interface AwardRow {
  id: string;
  edition_id: string;
  title: string;
  recipient_name: string;
  badge_color: string;
  icon_tone: "light" | "dark";
  sort_order: number;
}

export function formatOrdinal(position: number): string {
  const mod100 = position % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${position}th`;
  const mod10 = position % 10;
  if (mod10 === 1) return `${position}st`;
  if (mod10 === 2) return `${position}nd`;
  if (mod10 === 3) return `${position}rd`;
  return `${position}th`;
}

function mapEdition(r: EditionRow): PageantEditionRecord {
  return {
    id: r.id,
    slug: r.slug,
    title: r.title,
    seasonLabel: r.season_label,
    status: r.status,
    isActive: r.is_active,
    votingEndsAt: r.voting_ends_at ? r.voting_ends_at.toISOString() : null,
    pastWinner: {
      eyebrow: r.past_winner_eyebrow,
      title: r.past_winner_title,
      name: r.past_winner_name,
      message: r.past_winner_message,
      photoUrl: r.past_winner_photo_url,
    },
  };
}

function mapContestant(r: ContestantRow): PageantContestantRecord {
  const pos = Number(r.position);
  return {
    id: r.id,
    editionId: r.edition_id,
    slug: r.slug,
    category: r.category,
    contestantNumber: r.contestant_number,
    displayName: r.display_name,
    department: r.department,
    levelLabel: r.level_label,
    quote: r.quote,
    photoUrl: r.photo_url,
    votesCount: Number(r.votes_count),
    position: pos,
    positionLabel: formatOrdinal(pos),
    sortOrder: Number(r.sort_order),
  };
}

function mapVote(r: VoteRow): PageantVoteRecord {
  return {
    id: r.id,
    editionId: r.edition_id,
    contestantId: r.contestant_id,
    userId: r.user_id,
    category: r.category,
    bundle: r.bundle,
    votesCount: Number(r.votes_count),
    amountKobo: Number(r.amount_kobo),
    paymentReference: r.payment_reference,
    createdAt: r.created_at.toISOString(),
  };
}

function mapAward(r: AwardRow): PageantAwardRecord {
  return {
    id: r.id,
    editionId: r.edition_id,
    title: r.title,
    recipientName: r.recipient_name,
    badgeColor: r.badge_color,
    iconTone: r.icon_tone,
    sortOrder: Number(r.sort_order),
  };
}

function generateVoteReference(): string {
  const num = crypto.randomInt(1000, 9999);
  const tail = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `PGV-${num}${tail}`;
}

export const PageantModel = {
  async getActiveEdition(): Promise<PageantEditionRecord | null> {
    const res = await query<EditionRow>(
      `SELECT id, slug, title, season_label, status, is_active, voting_ends_at,
              past_winner_eyebrow, past_winner_title, past_winner_name,
              past_winner_message, past_winner_photo_url
       FROM pageant_editions
       ORDER BY is_active DESC, created_at DESC
       LIMIT 1`
    );
    return res.rows[0] ? mapEdition(res.rows[0]) : null;
  },

  async listContestantsByCategory(
    editionId: string,
    category: PageantCategory,
    orderBy: "sort" | "votes" = "sort"
  ): Promise<PageantContestantRecord[]> {
    const orderClause =
      orderBy === "votes"
        ? "ORDER BY ranked.votes_count DESC, ranked.sort_order ASC"
        : "ORDER BY ranked.sort_order ASC, ranked.contestant_number ASC";

    const res = await query<ContestantRow>(
      `WITH ranked AS (
         SELECT
           id, edition_id, slug, category, contestant_number,
           display_name, department, level_label, quote, photo_url,
           votes_count, sort_order,
           ROW_NUMBER() OVER (
             PARTITION BY edition_id, category
             ORDER BY votes_count DESC, sort_order ASC
           )::int AS position
         FROM pageant_contestants
         WHERE edition_id = $1 AND category = $2
       )
       SELECT * FROM ranked
       ${orderClause}`,
      [editionId, category]
    );
    return res.rows.map(mapContestant);
  },

  async getContestantBySlug(
    slug: string
  ): Promise<PageantContestantRecord | null> {
    const res = await query<ContestantRow>(
      `WITH target AS (
         SELECT edition_id, category
         FROM pageant_contestants
         WHERE slug = $1
         LIMIT 1
       ),
       ranked AS (
         SELECT
           c.id, c.edition_id, c.slug, c.category, c.contestant_number,
           c.display_name, c.department, c.level_label, c.quote, c.photo_url,
           c.votes_count, c.sort_order,
           ROW_NUMBER() OVER (
             PARTITION BY c.edition_id, c.category
             ORDER BY c.votes_count DESC, c.sort_order ASC
           )::int AS position
         FROM pageant_contestants c
         INNER JOIN target t
           ON t.edition_id = c.edition_id AND t.category = c.category
       )
       SELECT * FROM ranked WHERE slug = $1 LIMIT 1`,
      [slug]
    );
    return res.rows[0] ? mapContestant(res.rows[0]) : null;
  },

  async getUserFreeVoteStatus(
    editionId: string,
    userId: string
  ): Promise<{ miss: boolean; mr: boolean }> {
    const res = await query<{ category: PageantCategory }>(
      `SELECT category
       FROM pageant_votes
       WHERE edition_id = $1 AND user_id = $2 AND bundle = 'free'`,
      [editionId, userId]
    );
    const categories = new Set(res.rows.map((r) => r.category));
    return {
      miss: categories.has("miss"),
      mr: categories.has("mr"),
    };
  },

  async castVote(params: {
    userId: string;
    contestantSlug: string;
    bundle: PageantVoteBundle;
  }): Promise<{
    vote: PageantVoteRecord;
    contestant: PageantContestantRecord;
  }> {
    const spec = VOTE_BUNDLES[params.bundle];
    if (!spec) {
      throw new AppError("Invalid vote bundle selected.", 400);
    }

    const client = await getPool().connect();
    try {
      await client.query("BEGIN");

      const contestantRes = await client.query<{
        id: string;
        edition_id: string;
        category: PageantCategory;
        edition_status: string;
      }>(
        `SELECT c.id, c.edition_id, c.category, e.status AS edition_status
         FROM pageant_contestants c
         INNER JOIN pageant_editions e ON e.id = c.edition_id
         WHERE c.slug = $1
         FOR UPDATE OF c`,
        [params.contestantSlug]
      );

      const target = contestantRes.rows[0];
      if (!target) {
        throw new AppError("Contestant not found.", 404);
      }

      if (target.edition_status !== "open") {
        throw new AppError("Voting is currently closed for this edition.", 400);
      }

      if (params.bundle === "free") {
        const existingFree = await client.query<{ id: string }>(
          `SELECT id
           FROM pageant_votes
           WHERE edition_id = $1 AND user_id = $2 AND category = $3 AND bundle = 'free'
           LIMIT 1`,
          [target.edition_id, params.userId, target.category]
        );
        if (existingFree.rows[0]) {
          throw new AppError(
            `You have already used your free vote in the ${target.category === "miss" ? "Miss" : "Mr"} category.`,
            409
          );
        }
      }

      const paymentReference =
        params.bundle === "free" ? null : generateVoteReference();

      const voteInsert = await client.query<VoteRow>(
        `INSERT INTO pageant_votes (
           edition_id, contestant_id, user_id, category, bundle,
           votes_count, amount_kobo, payment_reference
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id, edition_id, contestant_id, user_id, category, bundle,
                   votes_count, amount_kobo, payment_reference, created_at`,
        [
          target.edition_id,
          target.id,
          params.userId,
          target.category,
          params.bundle,
          spec.votesCount,
          spec.amountKobo,
          paymentReference,
        ]
      );

      await client.query(
        `UPDATE pageant_contestants
         SET votes_count = votes_count + $1,
             updated_at = NOW()
         WHERE id = $2`,
        [spec.votesCount, target.id]
      );

      const updatedContestantRes = await client.query<ContestantRow>(
        `WITH ranked AS (
           SELECT
             id, edition_id, slug, category, contestant_number,
             display_name, department, level_label, quote, photo_url,
             votes_count, sort_order,
             ROW_NUMBER() OVER (
               PARTITION BY edition_id, category
               ORDER BY votes_count DESC, sort_order ASC
             )::int AS position
           FROM pageant_contestants
           WHERE edition_id = $1 AND category = $2
         )
         SELECT * FROM ranked WHERE id = $3 LIMIT 1`,
        [target.edition_id, target.category, target.id]
      );

      await client.query("COMMIT");

      const voteRow = voteInsert.rows[0];
      const updatedContestant = updatedContestantRes.rows[0];
      if (!voteRow || !updatedContestant) {
        throw new AppError("Could not record vote.", 500);
      }

      return {
        vote: mapVote(voteRow),
        contestant: mapContestant(updatedContestant),
      };
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      const pgErr = error as { code?: string; constraint?: string };
      if (
        pgErr?.code === "23505" &&
        pgErr?.constraint === "uq_pageant_votes_free_per_category"
      ) {
        throw new AppError(
          "You have already used your free vote in this category.",
          409
        );
      }
      throw error;
    } finally {
      client.release();
    }
  },

  async listAwards(editionId: string): Promise<PageantAwardRecord[]> {
    const res = await query<AwardRow>(
      `SELECT id, edition_id, title, recipient_name, badge_color, icon_tone, sort_order
       FROM pageant_awards
       WHERE edition_id = $1
       ORDER BY sort_order ASC, created_at ASC`,
      [editionId]
    );
    return res.rows.map(mapAward);
  },
};
