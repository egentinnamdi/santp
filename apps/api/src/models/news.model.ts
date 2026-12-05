import { query } from "../config/db.js";

export type NewsCategory = "academy" | "events" | "christian";
export type PostModerationStatus = "pending" | "approved" | "rejected";

export interface NewsPostDetail {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  body: string;
  category: NewsCategory;
  authorId: string | null;
  authorLabel: string;
  authorInitials: string;
  thumbnailUrl: string | null;
  heroVariant: "expo" | "photo";
  heroKicker: string | null;
  isFeatured: boolean;
  status: PostModerationStatus;
  likesCount: number;
  commentsCount: number;
  isLiked: boolean;
  publishedAt: string;
  createdAt: string;
}

export interface NewsCommentItem {
  id: string;
  postId: string;
  parentId: string | null;
  authorUserId: string;
  authorName: string;
  authorDepartment: string | null;
  authorAvatarUrl: string | null;
  isAdminReply: boolean;
  body: string;
  likesCount: number;
  isLiked: boolean;
  createdAt: string;
}

interface PostRow {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  body: string | null;
  category: NewsCategory;
  author_id: string | null;
  author_label: string;
  author_initials: string;
  thumbnail_url: string | null;
  hero_variant: "expo" | "photo";
  hero_kicker: string | null;
  is_featured: boolean;
  status: PostModerationStatus;
  seed_likes_count: number;
  real_likes_count: string;
  comments_count: string;
  is_liked: boolean;
  published_at: Date;
  created_at: Date;
}

function mapPostRow(row: PostRow): NewsPostDetail {
  const realLikes = Number.parseInt(row.real_likes_count, 10) || 0;
  const commentsCount = Number.parseInt(row.comments_count, 10) || 0;
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    body: row.body || row.summary || "",
    category: row.category,
    authorId: row.author_id,
    authorLabel: row.author_label,
    authorInitials: row.author_initials || "SA",
    thumbnailUrl: row.thumbnail_url,
    heroVariant: row.hero_variant || "photo",
    heroKicker: row.hero_kicker,
    isFeatured: row.is_featured,
    status: row.status,
    likesCount: row.seed_likes_count + realLikes,
    commentsCount,
    isLiked: row.is_liked,
    publishedAt: row.published_at.toISOString(),
    createdAt: row.created_at.toISOString(),
  };
}

function slugifyPost(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base || "post"}-${suffix}`;
}

function initialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SA";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const POST_SELECT = `
  SELECT
    p.id, p.slug, p.title, p.summary, p.body, p.category,
    p.author_id, p.author_label, p.author_initials, p.thumbnail_url,
    p.hero_variant, p.hero_kicker, p.is_featured, p.status,
    p.seed_likes_count, p.published_at, p.created_at,
    (SELECT COUNT(*) FROM news_post_likes l WHERE l.post_id = p.id) AS real_likes_count,
    (SELECT COUNT(*) FROM news_post_comments c WHERE c.post_id = p.id) AS comments_count,
    CASE
      WHEN $1::uuid IS NULL THEN FALSE
      ELSE EXISTS (
        SELECT 1 FROM news_post_likes l
        WHERE l.post_id = p.id AND l.user_id = $1::uuid
      )
    END AS is_liked
  FROM news_posts p
`;

export const NewsModel = {
  async listApproved(
    category: NewsCategory | "all" = "all",
    userId?: string
  ): Promise<NewsPostDetail[]> {
    const params: unknown[] = [userId ?? null];
    let where = `WHERE p.status = 'approved' AND p.is_approved = TRUE`;
    if (category !== "all") {
      params.push(category);
      where += ` AND p.category = $${params.length}`;
    }

    const result = await query<PostRow>(
      `${POST_SELECT}
       ${where}
       ORDER BY p.is_featured DESC, p.published_at DESC
       LIMIT 40`,
      params
    );

    return result.rows.map(mapPostRow);
  },

  async getBySlug(
    slug: string,
    userId?: string
  ): Promise<NewsPostDetail | null> {
    const result = await query<PostRow>(
      `${POST_SELECT}
       WHERE p.slug = $2
       LIMIT 1`,
      [userId ?? null, slug]
    );
    const row = result.rows[0];
    return row ? mapPostRow(row) : null;
  },

  async togglePostLike(
    slug: string,
    userId: string
  ): Promise<{ liked: boolean; likesCount: number } | null> {
    const postRes = await query<{ id: string; seed_likes_count: number }>(
      `SELECT id, seed_likes_count FROM news_posts WHERE slug = $1 LIMIT 1`,
      [slug]
    );
    const post = postRes.rows[0];
    if (!post) return null;

    const existing = await query<{ id: string }>(
      `SELECT id FROM news_post_likes WHERE post_id = $1 AND user_id = $2 LIMIT 1`,
      [post.id, userId]
    );

    let liked: boolean;
    if (existing.rows[0]) {
      await query(
        `DELETE FROM news_post_likes WHERE post_id = $1 AND user_id = $2`,
        [post.id, userId]
      );
      liked = false;
    } else {
      await query(
        `INSERT INTO news_post_likes (post_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [post.id, userId]
      );
      liked = true;
    }

    const countRes = await query<{ cnt: string }>(
      `SELECT COUNT(*) AS cnt FROM news_post_likes WHERE post_id = $1`,
      [post.id]
    );
    const realLikes = Number.parseInt(countRes.rows[0]?.cnt || "0", 10);

    return { liked, likesCount: post.seed_likes_count + realLikes };
  },

  async listComments(
    slug: string,
    userId?: string
  ): Promise<{ postId: string; postTitle: string; comments: NewsCommentItem[] } | null> {
    const postRes = await query<{ id: string; title: string }>(
      `SELECT id, title FROM news_posts WHERE slug = $1 LIMIT 1`,
      [slug]
    );
    const post = postRes.rows[0];
    if (!post) return null;

    const res = await query<{
      id: string;
      post_id: string;
      parent_id: string | null;
      user_id: string;
      full_name: string;
      department: string | null;
      author_avatar_url: string | null;
      is_admin_reply: boolean;
      body: string;
      seed_likes_count: number;
      real_likes_count: string;
      is_liked: boolean;
      created_at: Date;
    }>(
      `SELECT
        c.id, c.post_id, c.parent_id, c.user_id, u.full_name, u.department,
        c.author_avatar_url, c.is_admin_reply, c.body, c.seed_likes_count, c.created_at,
        (SELECT COUNT(*) FROM news_comment_likes cl WHERE cl.comment_id = c.id) AS real_likes_count,
        CASE
          WHEN $2::uuid IS NULL THEN FALSE
          ELSE EXISTS (
            SELECT 1 FROM news_comment_likes cl
            WHERE cl.comment_id = c.id AND cl.user_id = $2::uuid
          )
        END AS is_liked
       FROM news_post_comments c
       INNER JOIN users u ON u.id = c.user_id
       WHERE c.post_id = $1
       ORDER BY c.created_at ASC`,
      [post.id, userId ?? null]
    );

    return {
      postId: post.id,
      postTitle: post.title,
      comments: res.rows.map((r) => ({
        id: r.id,
        postId: r.post_id,
        parentId: r.parent_id,
        authorUserId: r.user_id,
        authorName: r.full_name,
        authorDepartment: r.department,
        authorAvatarUrl: r.author_avatar_url,
        isAdminReply: r.is_admin_reply,
        body: r.body,
        likesCount:
          r.seed_likes_count + (Number.parseInt(r.real_likes_count, 10) || 0),
        isLiked: r.is_liked,
        createdAt: r.created_at.toISOString(),
      })),
    };
  },

  async createComment(input: {
    slug: string;
    userId: string;
    authorName: string;
    isAdmin: boolean;
    body: string;
    parentId?: string | null;
  }): Promise<NewsCommentItem | null> {
    const postRes = await query<{ id: string }>(
      `SELECT id FROM news_posts WHERE slug = $1 LIMIT 1`,
      [input.slug]
    );
    const post = postRes.rows[0];
    if (!post) return null;

    const inserted = await query<{
      id: string;
      post_id: string;
      parent_id: string | null;
      author_name: string;
      author_avatar_url: string | null;
      is_admin_reply: boolean;
      body: string;
      created_at: Date;
    }>(
      `INSERT INTO news_post_comments (
        post_id, parent_id, user_id, author_name, is_admin_reply, body
      )
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING id, post_id, parent_id, author_name, author_avatar_url, is_admin_reply, body, created_at`,
      [
        post.id,
        input.parentId || null,
        input.userId,
        input.authorName,
        input.isAdmin,
        input.body.trim(),
      ]
    );

    const r = inserted.rows[0];
    const userRes = await query<{ department: string | null }>(
      `SELECT department FROM users WHERE id = $1 LIMIT 1`,
      [input.userId]
    );
    return {
      id: r.id,
      postId: r.post_id,
      parentId: r.parent_id,
      authorUserId: input.userId,
      authorName: r.author_name,
      authorDepartment: userRes.rows[0]?.department ?? null,
      authorAvatarUrl: r.author_avatar_url,
      isAdminReply: r.is_admin_reply,
      body: r.body,
      likesCount: 0,
      isLiked: false,
      createdAt: r.created_at.toISOString(),
    };
  },

  async toggleCommentLike(
    commentId: string,
    userId: string
  ): Promise<{ liked: boolean; likesCount: number } | null> {
    const cRes = await query<{ id: string; seed_likes_count: number }>(
      `SELECT id, seed_likes_count FROM news_post_comments WHERE id = $1 LIMIT 1`,
      [commentId]
    );
    const comment = cRes.rows[0];
    if (!comment) return null;

    const existing = await query<{ id: string }>(
      `SELECT id FROM news_comment_likes WHERE comment_id = $1 AND user_id = $2 LIMIT 1`,
      [comment.id, userId]
    );

    let liked: boolean;
    if (existing.rows[0]) {
      await query(
        `DELETE FROM news_comment_likes WHERE comment_id = $1 AND user_id = $2`,
        [comment.id, userId]
      );
      liked = false;
    } else {
      await query(
        `INSERT INTO news_comment_likes (comment_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [comment.id, userId]
      );
      liked = true;
    }

    const countRes = await query<{ cnt: string }>(
      `SELECT COUNT(*) AS cnt FROM news_comment_likes WHERE comment_id = $1`,
      [comment.id]
    );
    const realLikes = Number.parseInt(countRes.rows[0]?.cnt || "0", 10);

    return { liked, likesCount: comment.seed_likes_count + realLikes };
  },

  async submitMemberPost(input: {
    userId: string;
    authorName: string;
    category: NewsCategory;
    title: string;
    body: string;
    thumbnailUrl?: string | null;
  }): Promise<NewsPostDetail> {
    const slug = slugifyPost(input.title);
    const summary = input.body.trim().slice(0, 160);
    const initials = initialsFromName(input.authorName);

    const inserted = await query<{ id: string }>(
      `INSERT INTO news_posts (
        slug, title, summary, body, category, author_id, author_label,
        author_initials, thumbnail_url, hero_variant, is_featured,
        is_approved, status, published_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'photo', FALSE, FALSE, 'pending', NOW())
      RETURNING id`,
      [
        slug,
        input.title.trim(),
        summary,
        input.body.trim(),
        input.category,
        input.userId,
        input.authorName,
        initials,
        input.thumbnailUrl || "/assets/news/thumb-study.png",
      ]
    );

    const created = await this.getBySlug(slug, input.userId);
    if (!created || created.id !== inserted.rows[0].id) {
      throw new Error("Submitted post could not be loaded");
    }
    return created;
  },

  async listForAdmin(
    status: PostModerationStatus | "all" = "pending"
  ): Promise<NewsPostDetail[]> {
    const params: unknown[] = [null];
    let where = "";
    if (status !== "all") {
      params.push(status);
      where = `WHERE p.status = $2`;
    }

    const result = await query<PostRow>(
      `${POST_SELECT}
       ${where}
       ORDER BY p.created_at DESC
       LIMIT 60`,
      params
    );
    return result.rows.map(mapPostRow);
  },

  async countByModerationStatus(): Promise<{
    pending: number;
    approved: number;
    rejected: number;
    total: number;
  }> {
    const res = await query<{ status: PostModerationStatus; cnt: string }>(
      `SELECT status, COUNT(*) AS cnt FROM news_posts GROUP BY status`
    );
    const counts = { pending: 0, approved: 0, rejected: 0, total: 0 };
    for (const row of res.rows) {
      const n = Number.parseInt(row.cnt, 10) || 0;
      if (row.status === "pending") counts.pending = n;
      if (row.status === "approved") counts.approved = n;
      if (row.status === "rejected") counts.rejected = n;
      counts.total += n;
    }
    return counts;
  },

  async updateModerationStatus(
    postId: string,
    status: PostModerationStatus
  ): Promise<NewsPostDetail | null> {
    const updated = await query<{ slug: string }>(
      `UPDATE news_posts
       SET status = $2,
           is_approved = ($2 = 'approved'),
           published_at = CASE WHEN $2 = 'approved' THEN NOW() ELSE published_at END
       WHERE id = $1
       RETURNING slug`,
      [postId, status]
    );
    const slug = updated.rows[0]?.slug;
    if (!slug) return null;
    return this.getBySlug(slug);
  },
};
