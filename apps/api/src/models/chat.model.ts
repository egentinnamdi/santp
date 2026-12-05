import crypto from "crypto";
import { query } from "../config/db.js";

export type ConversationType = "group" | "dm" | "admin";

export interface ChatPersonItem {
  id: string;
  fullName: string;
  initials: string;
  department: string | null;
  memberType: "within" | "outside" | "guest";
  role: "member" | "admin";
  lastSeenAt: string;
  isOnline: boolean;
}

export interface ChatConversationSummary {
  id: string;
  slug: string;
  title: string;
  conversationType: ConversationType;
  avatarInitials: string;
  avatarColor: string;
  avatarUrl: string | null;
  studyGroupSlug: string | null;
  peerUser: ChatPersonItem | null;
  lastMessagePreview: string;
  lastMessageAt: string;
  unreadCount: number;
}

export interface ChatMessageItem {
  id: string;
  conversationId: string;
  senderUserId: string;
  senderName: string;
  senderInitials: string;
  isMe: boolean;
  body: string;
  attachmentLabel: string | null;
  createdAt: string;
}

const presenceCache = new Map<string, number>();

function initialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SA";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function colorForUserId(id: string): string {
  const palette = ["#0a47c2", "#071a52", "#2e9e2e", "#7a54c7", "#ff7a00"];
  let sum = 0;
  for (let i = 0; i < id.length; i++) sum += id.charCodeAt(i);
  return palette[sum % palette.length];
}

function isRecentlyOnline(lastSeen: Date): boolean {
  return Date.now() - lastSeen.getTime() <= 5 * 60_000;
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
  peer_id: string | null;
  peer_full_name: string | null;
  peer_department: string | null;
  peer_member_type: "within" | "outside" | "guest" | null;
  peer_role: "member" | "admin" | null;
  peer_last_seen_at: Date | null;
}

function mapConvRow(row: ConvRow): ChatConversationSummary {
  const peerUser: ChatPersonItem | null =
    row.conversation_type === "dm" && row.peer_id && row.peer_full_name
      ? {
          id: row.peer_id,
          fullName: row.peer_full_name,
          initials: initialsFromName(row.peer_full_name),
          department: row.peer_department,
          memberType: row.peer_member_type ?? "within",
          role: row.peer_role ?? "member",
          lastSeenAt: (row.peer_last_seen_at ?? row.last_message_at).toISOString(),
          isOnline: row.peer_last_seen_at
            ? isRecentlyOnline(row.peer_last_seen_at)
            : false,
        }
      : null;

  return {
    id: row.id,
    slug: row.slug,
    title: peerUser ? peerUser.fullName : row.title,
    conversationType: row.conversation_type,
    avatarInitials: peerUser ? peerUser.initials : row.avatar_initials,
    avatarColor: peerUser ? colorForUserId(peerUser.id) : row.avatar_color,
    avatarUrl: row.avatar_url,
    studyGroupSlug: row.study_group_slug,
    peerUser,
    lastMessagePreview: row.last_message_preview ?? "Say hello 👋",
    lastMessageAt: row.last_message_at.toISOString(),
    unreadCount: Number.parseInt(row.unread_count, 10) || 0,
  };
}

export const ChatModel = {
  async touchPresence(userId: string): Promise<void> {
    const now = Date.now();
    const last = presenceCache.get(userId) ?? 0;
    if (now - last < 45_000) return;
    presenceCache.set(userId, now);
    try {
      await query(`UPDATE users SET last_seen_at = NOW() WHERE id = $1`, [
        userId,
      ]);
    } catch {
      // Non-critical presence update
    }
  },

  async listPeople(
    currentUserId: string,
    search?: string
  ): Promise<ChatPersonItem[]> {
    const params: unknown[] = [currentUserId];
    let where = `WHERE id <> $1 AND approval_status <> 'rejected'`;
    if (search && search.trim()) {
      params.push(`%${search.trim()}%`);
      where += ` AND (full_name ILIKE $2 OR email ILIKE $2 OR COALESCE(department, '') ILIKE $2)`;
    }

    const res = await query<{
      id: string;
      full_name: string;
      department: string | null;
      member_type: "within" | "outside" | "guest";
      role: "member" | "admin";
      last_seen_at: Date;
    }>(
      `SELECT id, full_name, department, member_type, role, last_seen_at
       FROM users
       ${where}
       ORDER BY last_seen_at DESC, full_name ASC
       LIMIT 40`,
      params
    );

    return res.rows.map((u) => ({
      id: u.id,
      fullName: u.full_name,
      initials: initialsFromName(u.full_name),
      department: u.department,
      memberType: u.member_type,
      role: u.role,
      lastSeenAt: u.last_seen_at.toISOString(),
      isOnline: isRecentlyOnline(u.last_seen_at),
    }));
  },

  async openOrCreateDirectConversation(
    currentUserId: string,
    targetUserId: string
  ): Promise<ChatConversationSummary | null> {
    const targetRes = await query<{
      id: string;
      full_name: string;
    }>(
      `SELECT id, full_name FROM users WHERE id = $1 AND approval_status <> 'rejected' LIMIT 1`,
      [targetUserId]
    );
    const target = targetRes.rows[0];
    if (!target) return null;

    const dmKey = makeDmKey(currentUserId, targetUserId);
    const slug = makeDmSlug(dmKey);

    const existing = await query<{ id: string }>(
      `SELECT id FROM chat_conversations WHERE dm_key = $1 LIMIT 1`,
      [dmKey]
    );

    let convId = existing.rows[0]?.id;
    if (!convId) {
      const inserted = await query<{ id: string }>(
        `INSERT INTO chat_conversations (
          slug, title, conversation_type, avatar_initials, avatar_color,
          dm_key, last_message_preview, last_message_at
        )
        VALUES ($1, $2, 'dm', $3, $4, $5, NULL, NOW())
        ON CONFLICT (dm_key) DO UPDATE SET dm_key = EXCLUDED.dm_key
        RETURNING id`,
        [
          slug,
          target.full_name,
          initialsFromName(target.full_name),
          colorForUserId(target.id),
          dmKey,
        ]
      );
      convId = inserted.rows[0].id;

      await query(
        `INSERT INTO chat_participants (conversation_id, user_id)
         VALUES ($1, $2), ($1, $3)
         ON CONFLICT DO NOTHING`,
        [convId, currentUserId, targetUserId]
      );
    }

    const list = await this.listConversations(currentUserId);
    const found = list.find((c) => c.id === convId);
    return found ?? null;
  },

  async listConversations(
    currentUserId: string,
    search?: string
  ): Promise<ChatConversationSummary[]> {
    const params: unknown[] = [currentUserId];
    let searchClause = "";
    if (search && search.trim()) {
      params.push(`%${search.trim()}%`);
      searchClause = `
        AND (
          c.title ILIKE $2
          OR COALESCE(peer.full_name, '') ILIKE $2
          OR COALESCE(c.last_message_preview, '') ILIKE $2
        )
      `;
    }

    const res = await query<ConvRow>(
      `SELECT
        c.id, c.slug, c.title, c.conversation_type, c.avatar_initials,
        c.avatar_color, c.avatar_url, c.study_group_slug,
        c.last_message_preview, c.last_message_at,
        peer.id AS peer_id,
        peer.full_name AS peer_full_name,
        peer.department AS peer_department,
        peer.member_type AS peer_member_type,
        peer.role AS peer_role,
        peer.last_seen_at AS peer_last_seen_at,
        (
          SELECT COUNT(*)
          FROM chat_messages m
          LEFT JOIN chat_reads r
            ON r.conversation_id = c.id AND r.user_id = $1::uuid
          WHERE m.conversation_id = c.id
            AND m.sender_user_id <> $1::uuid
            AND m.created_at > COALESCE(r.last_read_at, '1970-01-01'::timestamptz)
        ) AS unread_count
       FROM chat_conversations c
       LEFT JOIN chat_participants cp_other
         ON cp_other.conversation_id = c.id
        AND cp_other.user_id <> $1::uuid
        AND c.conversation_type = 'dm'
       LEFT JOIN users peer
         ON peer.id = cp_other.user_id
       WHERE (
         (
           c.conversation_type = 'dm'
           AND EXISTS (
             SELECT 1 FROM chat_participants cp_me
             WHERE cp_me.conversation_id = c.id AND cp_me.user_id = $1::uuid
           )
         )
         OR c.conversation_type = 'group'
       )
       ${searchClause}
       ORDER BY c.last_message_at DESC
       LIMIT 60`,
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

    // Auto-provision empty real group room for any Phase 3 study/training/tutorial group
    const groupRes = await query<{
      slug: string;
      name: string;
      accent_color: string;
    }>(
      `SELECT slug, name, accent_color FROM study_groups WHERE slug = $1 LIMIT 1`,
      [slug]
    );
    const group = groupRes.rows[0];
    if (!group) return null;

    const inserted = await query<{ id: string }>(
      `INSERT INTO chat_conversations (
        slug, title, conversation_type, avatar_initials, avatar_color,
        study_group_slug, last_message_preview, last_message_at
      )
      VALUES ($1, $2, 'group', $3, $4, $1, NULL, NOW())
      ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title
      RETURNING id`,
      [
        group.slug,
        group.name,
        initialsFromName(group.name),
        group.accent_color || "#0a47c2",
      ]
    );

    return inserted.rows[0].id;
  },

  async resolveAccessibleConversation(
    slug: string,
    currentUserId: string
  ): Promise<ChatConversationSummary | null> {
    const convId = await this.ensureGroupConversation(slug);
    if (!convId) return null;

    const res = await query<ConvRow>(
      `SELECT
        c.id, c.slug, c.title, c.conversation_type, c.avatar_initials,
        c.avatar_color, c.avatar_url, c.study_group_slug,
        c.last_message_preview, c.last_message_at,
        peer.id AS peer_id,
        peer.full_name AS peer_full_name,
        peer.department AS peer_department,
        peer.member_type AS peer_member_type,
        peer.role AS peer_role,
        peer.last_seen_at AS peer_last_seen_at,
        '0'::text AS unread_count
       FROM chat_conversations c
       LEFT JOIN chat_participants cp_other
         ON cp_other.conversation_id = c.id
        AND cp_other.user_id <> $2::uuid
        AND c.conversation_type = 'dm'
       LEFT JOIN users peer
         ON peer.id = cp_other.user_id
       WHERE c.id = $1
         AND (
           c.conversation_type <> 'dm'
           OR EXISTS (
             SELECT 1 FROM chat_participants cp_me
             WHERE cp_me.conversation_id = c.id AND cp_me.user_id = $2::uuid
           )
         )
       LIMIT 1`,
      [convId, currentUserId]
    );

    const row = res.rows[0];
    return row ? mapConvRow(row) : null;
  },

  async markRead(conversationId: string, userId: string): Promise<void> {
    await query(
      `INSERT INTO chat_reads (conversation_id, user_id, last_read_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (conversation_id, user_id)
       DO UPDATE SET last_read_at = NOW()`,
      [conversationId, userId]
    );
  },

  async getThread(
    slug: string,
    currentUserId: string
  ): Promise<{
    conversation: ChatConversationSummary;
    messages: ChatMessageItem[];
  } | null> {
    const conversation = await this.resolveAccessibleConversation(
      slug,
      currentUserId
    );
    if (!conversation) return null;

    await this.markRead(conversation.id, currentUserId);

    const msgRes = await query<{
      id: string;
      conversation_id: string;
      sender_user_id: string;
      full_name: string;
      body: string;
      attachment_label: string | null;
      created_at: Date;
    }>(
      `SELECT m.id, m.conversation_id, m.sender_user_id, u.full_name, m.body, m.attachment_label, m.created_at
       FROM chat_messages m
       INNER JOIN users u ON u.id = m.sender_user_id
       WHERE m.conversation_id = $1
       ORDER BY m.created_at ASC
       LIMIT 150`,
      [conversation.id]
    );

    return {
      conversation,
      messages: msgRes.rows.map((m) => ({
        id: m.id,
        conversationId: m.conversation_id,
        senderUserId: m.sender_user_id,
        senderName: m.full_name,
        senderInitials: initialsFromName(m.full_name),
        isMe: m.sender_user_id === currentUserId,
        body: m.body,
        attachmentLabel: m.attachment_label,
        createdAt: m.created_at.toISOString(),
      })),
    };
  },

  async getMessagesAfter(
    conversationId: string,
    afterIso: string,
    currentUserId: string
  ): Promise<ChatMessageItem[]> {
    const msgRes = await query<{
      id: string;
      conversation_id: string;
      sender_user_id: string;
      full_name: string;
      body: string;
      attachment_label: string | null;
      created_at: Date;
    }>(
      `SELECT m.id, m.conversation_id, m.sender_user_id, u.full_name, m.body, m.attachment_label, m.created_at
       FROM chat_messages m
       INNER JOIN users u ON u.id = m.sender_user_id
       WHERE m.conversation_id = $1
         AND m.created_at > $2::timestamptz
       ORDER BY m.created_at ASC
       LIMIT 50`,
      [conversationId, afterIso]
    );

    return msgRes.rows.map((m) => ({
      id: m.id,
      conversationId: m.conversation_id,
      senderUserId: m.sender_user_id,
      senderName: m.full_name,
      senderInitials: initialsFromName(m.full_name),
      isMe: m.sender_user_id === currentUserId,
      body: m.body,
      attachmentLabel: m.attachment_label,
      createdAt: m.created_at.toISOString(),
    }));
  },

  async sendMessage(input: {
    slug: string;
    userId: string;
    senderName: string;
    body: string;
    attachmentLabel?: string | null;
  }): Promise<{
    message: ChatMessageItem;
    peerUserId: string | null;
    conversationSlug: string;
  } | null> {
    const conversation = await this.resolveAccessibleConversation(
      input.slug,
      input.userId
    );
    if (!conversation) return null;

    const inserted = await query<{
      id: string;
      conversation_id: string;
      sender_user_id: string;
      body: string;
      attachment_label: string | null;
      created_at: Date;
    }>(
      `INSERT INTO chat_messages (
        conversation_id, sender_user_id, sender_name, is_seed_me, body, attachment_label
      )
      VALUES ($1, $2, $3, FALSE, $4, $5)
      RETURNING id, conversation_id, sender_user_id, body, attachment_label, created_at`,
      [
        conversation.id,
        input.userId,
        input.senderName,
        input.body.trim(),
        input.attachmentLabel ?? null,
      ]
    );

    const msg = inserted.rows[0];
    const firstName = input.senderName.trim().split(/\s+/)[0] || "Member";
    const preview =
      conversation.conversationType === "group"
        ? `${firstName}: ${msg.body}`.slice(0, 90)
        : msg.body.slice(0, 90);

    await query(
      `UPDATE chat_conversations
       SET last_message_preview = $2, last_message_at = $3
       WHERE id = $1`,
      [conversation.id, preview, msg.created_at]
    );

    await this.markRead(conversation.id, input.userId);

    return {
      message: {
        id: msg.id,
        conversationId: msg.conversation_id,
        senderUserId: msg.sender_user_id,
        senderName: input.senderName,
        senderInitials: initialsFromName(input.senderName),
        isMe: true,
        body: msg.body,
        attachmentLabel: msg.attachment_label,
        createdAt: msg.created_at.toISOString(),
      },
      peerUserId: conversation.peerUser?.id ?? null,
      conversationSlug: conversation.slug,
    };
  },
};
