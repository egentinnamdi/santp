import crypto from "crypto";
import { query } from "../config/db.js";
import { toPublicUser, type PublicUser, type UserRow } from "./user.model.js";

export interface ProfileStats {
  trainingsCount: number;
  groupsCount: number;
  certificatesCount: number;
}

export interface MyPostSummary {
  id: string;
  slug: string;
  title: string;
  category: "academy" | "events" | "christian";
  status: "pending" | "approved" | "rejected";
  publishedAt: string;
  createdAt: string;
}

function initialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SA";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function makeDmKey(userA: string, userB: string): string {
  return [userA, userB].sort().join(":");
}

function makeDmSlug(dmKey: string): string {
  const hash = crypto
    .createHash("sha256")
    .update(dmKey)
    .digest("hex")
    .slice(0, 14);
  return `dm-${hash}`;
}

export const ProfileModel = {
  async getStats(userId: string): Promise<ProfileStats> {
    const [trainingsRes, groupsRes, certsRes] = await Promise.all([
      query<{ count: string }>(
        `SELECT COUNT(*)::text AS count
         FROM training_enrollments
         WHERE user_id = $1::uuid`,
        [userId]
      ),
      query<{ count: string }>(
        `SELECT COUNT(*)::text AS count
         FROM study_group_members
         WHERE user_id = $1::uuid`,
        [userId]
      ),
      query<{ count: string }>(
        `SELECT COUNT(*)::text AS count
         FROM training_enrollments te
         WHERE te.user_id = $1::uuid
           AND EXISTS (
             SELECT 1 FROM training_lessons tl WHERE tl.training_id = te.training_id
           )
           AND NOT EXISTS (
             SELECT 1
             FROM training_lessons tl
             LEFT JOIN lesson_progress lp
               ON lp.lesson_id = tl.id AND lp.user_id = $1::uuid
             WHERE tl.training_id = te.training_id
               AND lp.id IS NULL
           )`,
        [userId]
      ),
    ]);

    return {
      trainingsCount: Number.parseInt(trainingsRes.rows[0]?.count ?? "0", 10) || 0,
      groupsCount: Number.parseInt(groupsRes.rows[0]?.count ?? "0", 10) || 0,
      certificatesCount: Number.parseInt(certsRes.rows[0]?.count ?? "0", 10) || 0,
    };
  },

  async listMyPosts(userId: string): Promise<MyPostSummary[]> {
    const res = await query<{
      id: string;
      slug: string;
      title: string;
      category: "academy" | "events" | "christian";
      status: "pending" | "approved" | "rejected";
      published_at: Date;
      created_at: Date;
    }>(
      `SELECT id, slug, title, category, status, published_at, created_at
       FROM news_posts
       WHERE author_id = $1::uuid
       ORDER BY created_at DESC
       LIMIT 30`,
      [userId]
    );

    return res.rows.map((r) => ({
      id: r.id,
      slug: r.slug,
      title: r.title,
      category: r.category,
      status: r.status,
      publishedAt: r.published_at.toISOString(),
      createdAt: r.created_at.toISOString(),
    }));
  },

  async updateProfile(
    userId: string,
    input: {
      fullName: string;
      department?: string | null;
      avatarUrl?: string | null;
    }
  ): Promise<PublicUser | null> {
    const hasAvatar = input.avatarUrl !== undefined;
    const res = await query<UserRow>(
      `UPDATE users
       SET full_name = $2,
           department = $3,
           avatar_url = CASE WHEN $4 THEN $5 ELSE avatar_url END,
           updated_at = NOW()
       WHERE id = $1::uuid
       RETURNING *`,
      [
        userId,
        input.fullName.trim(),
        input.department?.trim() || null,
        hasAvatar,
        input.avatarUrl ?? null,
      ]
    );
    return res.rows[0] ? toPublicUser(res.rows[0]) : null;
  },

  async updatePushPreference(
    userId: string,
    enabled: boolean
  ): Promise<PublicUser | null> {
    const res = await query<UserRow>(
      `UPDATE users
       SET push_notifications_enabled = $2,
           updated_at = NOW()
       WHERE id = $1::uuid
       RETURNING *`,
      [userId, enabled]
    );
    return res.rows[0] ? toPublicUser(res.rows[0]) : null;
  },

  async updatePasswordHash(userId: string, passwordHash: string): Promise<void> {
    await query(
      `UPDATE users
       SET password_hash = $2,
           updated_at = NOW()
       WHERE id = $1::uuid`,
      [userId, passwordHash]
    );
  },

  /**
   * Opens or creates an auto-accepted direct support thread with the academy Admin.
   */
  async openAdminSupportChat(userId: string): Promise<
    | { isAdminSelf: true }
    | { isAdminSelf: false; slug: string; adminName: string }
    | null
  > {
    const adminRes = await query<{ id: string; full_name: string }>(
      `SELECT id, full_name
       FROM users
       WHERE role = 'admin' AND id <> $1::uuid
       ORDER BY created_at ASC
       LIMIT 1`,
      [userId]
    );

    const admin = adminRes.rows[0];
    if (!admin) {
      const selfCheck = await query<{ role: string }>(
        `SELECT role FROM users WHERE id = $1::uuid LIMIT 1`,
        [userId]
      );
      if (selfCheck.rows[0]?.role === "admin") {
        return { isAdminSelf: true };
      }
      return null;
    }

    const dmKey = makeDmKey(userId, admin.id);
    const slug = makeDmSlug(dmKey);

    const inserted = await query<{ id: string; slug: string }>(
      `INSERT INTO chat_conversations (
        slug, title, conversation_type, dm_status, initiated_by,
        avatar_initials, avatar_color, dm_key, last_message_preview, last_message_at
      )
      VALUES ($1, $2, 'dm', 'accepted', $3::uuid, $4, '#2e9e2e', $5, NULL, NOW())
      ON CONFLICT (dm_key) DO UPDATE
      SET dm_status = 'accepted'
      RETURNING id, slug`,
      [slug, admin.full_name, userId, initialsFromName(admin.full_name), dmKey]
    );

    const conv = inserted.rows[0];
    await query(
      `INSERT INTO chat_participants (conversation_id, user_id)
       VALUES ($1, $2::uuid), ($1, $3::uuid)
       ON CONFLICT DO NOTHING`,
      [conv.id, userId, admin.id]
    );

    return {
      isAdminSelf: false,
      slug: conv.slug,
      adminName: admin.full_name,
    };
  },
};
