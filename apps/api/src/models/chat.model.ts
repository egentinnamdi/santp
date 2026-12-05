import { query } from "../config/db.js";

export type ConversationType = "group" | "dm" | "admin";

export interface ChatConversationSummary {
  id: string;
  slug: string;
  title: string;
  conversationType: ConversationType;
  avatarInitials: string;
  avatarColor: string;
  avatarUrl: string | null;
  studyGroupSlug: string | null;
  lastMessagePreview: string;
  lastMessageAt: string;
  unreadCount: number;
}

export interface ChatMessageItem {
  id: string;
  conversationId: string;
  senderName: string;
  isMe: boolean;
  body: string;
  attachmentLabel: string | null;
  createdAt: string;
}

interface ConvRow {
  id: string;
  slug: string;
  title: string;
  conversation_type: ConversationType;
  avatar_initials: string;
  avatar_color: string;
  avatar_url: string | null;
  study_group_slug: string | null;
  last_message_preview: string | null;
  last_message_at: Date;
  unread_count: string;
}

function initialsFromTitle(title: string): string {
  const parts = title.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "CH";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function mapConvRow(row: ConvRow): ChatConversationSummary {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    conversationType: row.conversation_type,
    avatarInitials: row.avatar_initials,
    avatarColor: row.avatar_color,
    avatarUrl: row.avatar_url,
    studyGroupSlug: row.study_group_slug,
    lastMessagePreview: row.last_message_preview ?? "Start a conversation",
    lastMessageAt: row.last_message_at.toISOString(),
    unreadCount: Number.parseInt(row.unread_count, 10) || 0,
  };
}

export const ChatModel = {
  async listConversations(
    userId?: string,
    search?: string
  ): Promise<ChatConversationSummary[]> {
    const params: unknown[] = [userId ?? null];
    let where = "";
    if (search && search.trim()) {
      params.push(`%${search.trim()}%`);
      where = `WHERE c.title ILIKE $2 OR COALESCE(c.last_message_preview, '') ILIKE $2`;
    }

    const res = await query<ConvRow>(
      `SELECT
        c.id, c.slug, c.title, c.conversation_type, c.avatar_initials,
        c.avatar_color, c.avatar_url, c.study_group_slug,
        c.last_message_preview, c.last_message_at,
        CASE
          WHEN $1::uuid IS NULL THEN
            CASE
              WHEN c.slug = 'robotics-team' THEN 3
              WHEN c.slug = 'tutor-ada' THEN 1
              ELSE 0
            END
          ELSE (
            SELECT COUNT(*)
            FROM chat_messages m
            LEFT JOIN chat_reads r
              ON r.conversation_id = c.id AND r.user_id = $1::uuid
            WHERE m.conversation_id = c.id
              AND (m.sender_user_id IS NULL OR m.sender_user_id <> $1::uuid)
              AND m.is_seed_me = FALSE
              AND (
                (r.last_read_at IS NOT NULL AND m.created_at > r.last_read_at)
                OR (r.last_read_at IS NULL AND c.slug IN ('robotics-team', 'tutor-ada'))
              )
          )
        END AS unread_count
       FROM chat_conversations c
       ${where}
       ORDER BY c.last_message_at DESC
       LIMIT 50`,
      params
    );

    return res.rows.map(mapConvRow);
  },

  async ensureGroupConversation(slug: string): Promise<string | null> {
    const existing = await query<{ id: string }>(
      `SELECT id FROM chat_conversations WHERE slug = $1 LIMIT 1`,
      [slug]
    );
    if (existing.rows[0]) return existing.rows[0].id;

    // Auto-provision chat for any Phase 3 study/training/tutorial group
    const groupRes = await query<{
      slug: string;
      name: string;
      accent_color: string;
      topic: string;
    }>(
      `SELECT slug, name, accent_color, topic FROM study_groups WHERE slug = $1 LIMIT 1`,
      [slug]
    );
    const group = groupRes.rows[0];
    if (!group) return null;

    const inserted = await query<{ id: string }>(
      `INSERT INTO chat_conversations (
        slug, title, conversation_type, avatar_initials, avatar_color,
        study_group_slug, last_message_preview, last_message_at
      )
      VALUES ($1, $2, 'group', $3, $4, $1, $5, NOW())
      ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title
      RETURNING id`,
      [
        group.slug,
        group.name,
        initialsFromTitle(group.name),
        group.accent_color || "#0a47c2",
        `Group created · ${group.topic}`,
      ]
    );

    const convId = inserted.rows[0].id;
    await query(
      `INSERT INTO chat_messages (conversation_id, sender_name, is_seed_me, body)
       SELECT $1, 'SANTP Admin', FALSE, $2
       WHERE NOT EXISTS (SELECT 1 FROM chat_messages WHERE conversation_id = $1)`,
      [
        convId,
        `Welcome to ${group.name}! Share updates, notes, and meeting times here.`,
      ]
    );

    return convId;
  },

  async getThread(
    slug: string,
    userId?: string
  ): Promise<{
    conversation: ChatConversationSummary;
    messages: ChatMessageItem[];
  } | null> {
    const ensuredId = await this.ensureGroupConversation(slug);
    if (!ensuredId) return null;

    const convRes = await query<ConvRow>(
      `SELECT
        c.id, c.slug, c.title, c.conversation_type, c.avatar_initials,
        c.avatar_color, c.avatar_url, c.study_group_slug,
        c.last_message_preview, c.last_message_at,
        '0'::text AS unread_count
       FROM chat_conversations c
       WHERE c.id = $1
       LIMIT 1`,
      [ensuredId]
    );

    const convRow = convRes.rows[0];
    if (!convRow) return null;

    if (userId) {
      await query(
        `INSERT INTO chat_reads (conversation_id, user_id, last_read_at)
         VALUES ($1, $2, NOW())
         ON CONFLICT (conversation_id, user_id)
         DO UPDATE SET last_read_at = NOW()`,
        [convRow.id, userId]
      );
    }

    const msgRes = await query<{
      id: string;
      conversation_id: string;
      sender_user_id: string | null;
      sender_name: string;
      is_seed_me: boolean;
      body: string;
      attachment_label: string | null;
      created_at: Date;
    }>(
      `SELECT id, conversation_id, sender_user_id, sender_name, is_seed_me, body, attachment_label, created_at
       FROM chat_messages
       WHERE conversation_id = $1
       ORDER BY created_at ASC
       LIMIT 120`,
      [convRow.id]
    );

    return {
      conversation: mapConvRow(convRow),
      messages: msgRes.rows.map((m) => ({
        id: m.id,
        conversationId: m.conversation_id,
        senderName: m.sender_name,
        isMe: Boolean(
          (userId && m.sender_user_id === userId) ||
            (!m.sender_user_id && m.is_seed_me)
        ),
        body: m.body,
        attachmentLabel: m.attachment_label,
        createdAt: m.created_at.toISOString(),
      })),
    };
  },

  async sendMessage(input: {
    slug: string;
    userId: string;
    senderName: string;
    body: string;
    attachmentLabel?: string | null;
  }): Promise<ChatMessageItem | null> {
    const convId = await this.ensureGroupConversation(input.slug);
    if (!convId) return null;

    const convTypeRes = await query<{ conversation_type: ConversationType }>(
      `SELECT conversation_type FROM chat_conversations WHERE id = $1 LIMIT 1`,
      [convId]
    );
    const convType = convTypeRes.rows[0]?.conversation_type ?? "group";

    const inserted = await query<{
      id: string;
      conversation_id: string;
      sender_name: string;
      body: string;
      attachment_label: string | null;
      created_at: Date;
    }>(
      `INSERT INTO chat_messages (
        conversation_id, sender_user_id, sender_name, is_seed_me, body, attachment_label
      )
      VALUES ($1, $2, $3, FALSE, $4, $5)
      RETURNING id, conversation_id, sender_name, body, attachment_label, created_at`,
      [
        convId,
        input.userId,
        input.senderName,
        input.body.trim(),
        input.attachmentLabel ?? null,
      ]
    );

    const msg = inserted.rows[0];
    const firstName = input.senderName.trim().split(/\s+/)[0] || "You";
    const preview =
      convType === "group"
        ? `${firstName}: ${msg.body}`.slice(0, 90)
        : msg.body.slice(0, 90);

    await query(
      `UPDATE chat_conversations
       SET last_message_preview = $2, last_message_at = NOW()
       WHERE id = $1`,
      [convId, preview]
    );

    await query(
      `INSERT INTO chat_reads (conversation_id, user_id, last_read_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (conversation_id, user_id)
       DO UPDATE SET last_read_at = NOW()`,
      [convId, input.userId]
    );

    return {
      id: msg.id,
      conversationId: msg.conversation_id,
      senderName: msg.sender_name,
      isMe: true,
      body: msg.body,
      attachmentLabel: msg.attachment_label,
      createdAt: msg.created_at.toISOString(),
    };
  },
};
