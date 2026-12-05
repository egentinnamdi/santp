import crypto from "crypto";
import { query } from "../config/db.js";

export type ConversationType = "group" | "dm" | "admin";
export type DmStatus = "pending" | "accepted" | "rejected";
export type MessageTickStatus = "sent" | "delivered" | "seen";

export interface TypingUserItem {
  id: string;
  fullName: string;
}

export interface ChatPersonItem {
  id: string;
  fullName: string;
  initials: string;
  department: string | null;
  memberType: "within" | "outside" | "guest";
  role: "member" | "admin";
  lastSeenAt: string;
  isOnline: boolean;
  conversationSlug?: string;
}

export interface ChatConversationSummary {
  id: string;
  slug: string;
  title: string;
  conversationType: ConversationType;
  dmStatus: DmStatus;
  initiatedBy: string | null;
  isIncomingRequest: boolean;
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
  status: MessageTickStatus;
  deliveredAt: string | null;
  seenAt: string | null;
  editedAt: string | null;
  deletedAt: string | null;
  updatedAt: string;
  createdAt: string;
}

interface MessageRow {
  id: string;
  conversation_id: string;
  sender_user_id: string;
  full_name: string;
  body: string;
  attachment_label: string | null;
  delivered_at: Date | null;
  seen_at: Date | null;
  edited_at: Date | null;
  deleted_at: Date | null;
  updated_at: Date;
  created_at: Date;
}

function mapMessageRow(m: MessageRow, currentUserId: string): ChatMessageItem {
  const status: MessageTickStatus = m.seen_at
    ? "seen"
    : m.delivered_at
      ? "delivered"
      : "sent";

  return {
    id: m.id,
    conversationId: m.conversation_id,
    senderUserId: m.sender_user_id,
    senderName: m.full_name,
    senderInitials: initialsFromName(m.full_name),
    isMe: m.sender_user_id === currentUserId,
    body: m.deleted_at ? "" : m.body,
    attachmentLabel: m.deleted_at ? null : m.attachment_label,
    status,
    deliveredAt: m.delivered_at ? m.delivered_at.toISOString() : null,
    seenAt: m.seen_at ? m.seen_at.toISOString() : null,
    editedAt: m.edited_at ? m.edited_at.toISOString() : null,
    deletedAt: m.deleted_at ? m.deleted_at.toISOString() : null,
    updatedAt: m.updated_at.toISOString(),
    createdAt: m.created_at.toISOString(),
  };
}

const ONLINE_WINDOW_MS = 45_000;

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

function isActivelyOnline(isOnlineFlag: boolean, lastSeen: Date): boolean {
  return isOnlineFlag && Date.now() - lastSeen.getTime() <= ONLINE_WINDOW_MS;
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
  dm_status: DmStatus;
  initiated_by: string | null;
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
  peer_is_online: boolean | null;
}

function mapConvRow(
  row: ConvRow,
  currentUserId: string
): ChatConversationSummary {
  const peerOnline =
    row.peer_is_online && row.peer_last_seen_at
      ? isActivelyOnline(row.peer_is_online, row.peer_last_seen_at)
      : false;

  const peerUser: ChatPersonItem | null =
    row.conversation_type === "dm" && row.peer_id && row.peer_full_name
      ? {
          id: row.peer_id,
          fullName: row.peer_full_name,
          initials: initialsFromName(row.peer_full_name),
          department: row.peer_department,
          memberType: row.peer_member_type ?? "within",
          role: row.peer_role ?? "member",
          lastSeenAt: (
            row.peer_last_seen_at ?? row.last_message_at
          ).toISOString(),
          isOnline: peerOnline,
          conversationSlug: row.slug,
        }
      : null;

  const isIncomingRequest =
    row.conversation_type === "dm" &&
    row.dm_status === "pending" &&
    row.initiated_by !== null &&
    row.initiated_by !== currentUserId;

  return {
    id: row.id,
    slug: row.slug,
    title: peerUser ? peerUser.fullName : row.title,
    conversationType: row.conversation_type,
    dmStatus: row.dm_status,
    initiatedBy: row.initiated_by,
    isIncomingRequest,
    avatarInitials: peerUser ? peerUser.initials : row.avatar_initials,
    avatarColor: peerUser ? colorForUserId(peerUser.id) : row.avatar_color,
    avatarUrl: row.avatar_url,
    studyGroupSlug: row.study_group_slug,
    peerUser,
    lastMessagePreview: row.last_message_preview ?? "",
    lastMessageAt: row.last_message_at.toISOString(),
    unreadCount: Number.parseInt(row.unread_count, 10) || 0,
  };
}

export const ChatModel = {
  async markDeliveredForUser(userId: string): Promise<void> {
    await query(
      `UPDATE chat_messages m
       SET delivered_at = NOW(), updated_at = NOW()
       FROM chat_participants cp
       WHERE cp.conversation_id = m.conversation_id
         AND cp.user_id = $1::uuid
         AND m.sender_user_id <> $1::uuid
         AND m.delivered_at IS NULL`,
      [userId]
    );
  },

  async setPresence(userId: string, online: boolean): Promise<void> {
    if (online) {
      await Promise.all([
        query(
          `UPDATE users SET is_online = TRUE, last_seen_at = NOW() WHERE id = $1`,
          [userId]
        ),
        this.markDeliveredForUser(userId),
      ]);
    } else {
      await Promise.all([
        query(`UPDATE users SET is_online = FALSE WHERE id = $1`, [userId]),
        query(`DELETE FROM chat_typing_states WHERE user_id = $1::uuid`, [userId]),
      ]);
    }
  },

  /**
   * Returns ONLY people who are ALREADY in the user's accepted chat list
   * AND are actively using the app right now (is_online = TRUE within 45s).
   */
  async listActiveContacts(currentUserId: string): Promise<ChatPersonItem[]> {
    const res = await query<{
      id: string;
      full_name: string;
      department: string | null;
      member_type: "within" | "outside" | "guest";
      role: "member" | "admin";
      last_seen_at: Date;
      is_online: boolean;
      slug: string;
    }>(
      `SELECT DISTINCT ON (u.id)
        u.id, u.full_name, u.department, u.member_type, u.role,
        u.last_seen_at, u.is_online, c.slug
       FROM chat_conversations c
       INNER JOIN chat_participants cp_me
         ON cp_me.conversation_id = c.id AND cp_me.user_id = $1::uuid
       INNER JOIN chat_participants cp_peer
         ON cp_peer.conversation_id = c.id AND cp_peer.user_id <> $1::uuid
       INNER JOIN users u
         ON u.id = cp_peer.user_id
       WHERE c.conversation_type = 'dm'
         AND c.dm_status = 'accepted'
         AND u.is_online = TRUE
         AND u.last_seen_at >= NOW() - INTERVAL '45 seconds'
       ORDER BY u.id, u.last_seen_at DESC`,
      [currentUserId]
    );

    return res.rows.map((u) => ({
      id: u.id,
      fullName: u.full_name,
      initials: initialsFromName(u.full_name),
      department: u.department,
      memberType: u.member_type,
      role: u.role,
      lastSeenAt: u.last_seen_at.toISOString(),
      isOnline: true,
      conversationSlug: u.slug,
    }));
  },

  /**
   * Returns accepted chat contacts (used e.g. for News Share sheet).
   */
  async listAcceptedContacts(
    currentUserId: string
  ): Promise<ChatPersonItem[]> {
    const res = await query<{
      id: string;
      full_name: string;
      department: string | null;
      member_type: "within" | "outside" | "guest";
      role: "member" | "admin";
      last_seen_at: Date;
      is_online: boolean;
      slug: string;
    }>(
      `SELECT DISTINCT ON (u.id)
        u.id, u.full_name, u.department, u.member_type, u.role,
        u.last_seen_at, u.is_online, c.slug
       FROM chat_conversations c
       INNER JOIN chat_participants cp_me
         ON cp_me.conversation_id = c.id AND cp_me.user_id = $1::uuid
       INNER JOIN chat_participants cp_peer
         ON cp_peer.conversation_id = c.id AND cp_peer.user_id <> $1::uuid
       INNER JOIN users u
         ON u.id = cp_peer.user_id
       WHERE c.conversation_type = 'dm'
         AND c.dm_status = 'accepted'
       ORDER BY u.id, c.last_message_at DESC`,
      [currentUserId]
    );

    return res.rows.map((u) => ({
      id: u.id,
      fullName: u.full_name,
      initials: initialsFromName(u.full_name),
      department: u.department,
      memberType: u.member_type,
      role: u.role,
      lastSeenAt: u.last_seen_at.toISOString(),
      isOnline: isActivelyOnline(u.is_online, u.last_seen_at),
      conversationSlug: u.slug,
    }));
  },

  /**
   * Opens an existing accepted/pending DM, or initiates a NEW pending DM
   * strictly verified against a real News comment authored by targetUserId.
   */
  async openOrInitiateFromComment(
    currentUserId: string,
    targetUserId: string,
    sourceCommentId?: string
  ): Promise<{
    conversation: ChatConversationSummary;
    errorCode?: "COMMENT_REQUIRED";
  } | null> {
    const targetRes = await query<{ id: string; full_name: string }>(
      `SELECT id, full_name FROM users WHERE id = $1 AND approval_status <> 'rejected' LIMIT 1`,
      [targetUserId]
    );
    const target = targetRes.rows[0];
    if (!target) return null;

    const dmKey = makeDmKey(currentUserId, targetUserId);
    const slug = makeDmSlug(dmKey);

    const existing = await query<{
      id: string;
      slug: string;
      dm_status: DmStatus;
      initiated_by: string | null;
    }>(
      `SELECT id, slug, dm_status, initiated_by
       FROM chat_conversations
       WHERE dm_key = $1
       LIMIT 1`,
      [dmKey]
    );

    if (existing.rows[0] && existing.rows[0].dm_status !== "rejected") {
      const resolved = await this.resolveAccessibleConversation(
        existing.rows[0].slug,
        currentUserId
      );
      return resolved ? { conversation: resolved } : null;
    }

    // Starting a new chat (or re-requesting after rejection) requires a valid news comment from targetUserId
    if (!sourceCommentId) {
      return null;
    }

    const commentCheck = await query<{ id: string }>(
      `SELECT id FROM news_post_comments WHERE id = $1 AND user_id = $2 LIMIT 1`,
      [sourceCommentId, targetUserId]
    );
    if (!commentCheck.rows[0]) {
      return null;
    }

    if (existing.rows[0]) {
      await query(
        `UPDATE chat_conversations
         SET dm_status = 'pending',
             initiated_by = $2,
             last_message_preview = NULL,
             last_message_at = NOW()
         WHERE id = $1`,
        [existing.rows[0].id, currentUserId]
      );
      const resolved = await this.resolveAccessibleConversation(
        existing.rows[0].slug,
        currentUserId
      );
      return resolved ? { conversation: resolved } : null;
    }

    const inserted = await query<{ id: string }>(
      `INSERT INTO chat_conversations (
        slug, title, conversation_type, dm_status, initiated_by,
        avatar_initials, avatar_color, dm_key, last_message_preview, last_message_at
      )
      VALUES ($1, $2, 'dm', 'pending', $3, $4, $5, $6, NULL, NOW())
      ON CONFLICT (dm_key) DO UPDATE SET dm_key = EXCLUDED.dm_key
      RETURNING id`,
      [
        slug,
        target.full_name,
        currentUserId,
        initialsFromName(target.full_name),
        colorForUserId(target.id),
        dmKey,
      ]
    );

    const convId = inserted.rows[0].id;
    await query(
      `INSERT INTO chat_participants (conversation_id, user_id)
       VALUES ($1, $2), ($1, $3)
       ON CONFLICT DO NOTHING`,
      [convId, currentUserId, targetUserId]
    );

    const resolved = await this.resolveAccessibleConversation(
      slug,
      currentUserId
    );
    return resolved ? { conversation: resolved } : null;
  },

  async respondToChatRequest(
    slug: string,
    recipientUserId: string,
    action: "accept" | "reject"
  ): Promise<{
    conversation: ChatConversationSummary;
    initiatorUserId: string;
  } | null> {
    const conv = await this.resolveAccessibleConversation(
      slug,
      recipientUserId
    );
    if (
      !conv ||
      conv.conversationType !== "dm" ||
      conv.dmStatus !== "pending" ||
      !conv.initiatedBy ||
      conv.initiatedBy === recipientUserId
    ) {
      return null;
    }

    const nextStatus: DmStatus = action === "accept" ? "accepted" : "rejected";
    await query(
      `UPDATE chat_conversations
       SET dm_status = $2
       WHERE id = $1`,
      [conv.id, nextStatus]
    );

    if (action === "accept") {
      await this.markRead(conv.id, recipientUserId);
    }

    const updated = await this.resolveAccessibleConversation(
      slug,
      recipientUserId
    );
    if (!updated) return null;

    return {
      conversation: updated,
      initiatorUserId: conv.initiatedBy,
    };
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
        c.id, c.slug, c.title, c.conversation_type, c.dm_status, c.initiated_by,
        c.avatar_initials, c.avatar_color, c.avatar_url, c.study_group_slug,
        c.last_message_preview, c.last_message_at,
        peer.id AS peer_id,
        peer.full_name AS peer_full_name,
        peer.department AS peer_department,
        peer.member_type AS peer_member_type,
        peer.role AS peer_role,
        peer.last_seen_at AS peer_last_seen_at,
        peer.is_online AS peer_is_online,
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
           AND (
             c.dm_status = 'accepted'
             OR (
               c.dm_status = 'pending'
               AND c.last_message_preview IS NOT NULL
             )
           )
         )
         OR c.conversation_type = 'group'
       )
       ${searchClause}
       ORDER BY c.last_message_at DESC
       LIMIT 60`,
      params
    );

    return res.rows.map((row) => mapConvRow(row, currentUserId));
  },

  async ensureGroupConversation(slug: string): Promise<string | null> {
    const existing = await query<{ id: string }>(
      `SELECT id FROM chat_conversations WHERE slug = $1 LIMIT 1`,
      [slug]
    );
    if (existing.rows[0]) return existing.rows[0].id;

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
        slug, title, conversation_type, dm_status, avatar_initials, avatar_color,
        study_group_slug, last_message_preview, last_message_at
      )
      VALUES ($1, $2, 'group', 'accepted', $3, $4, $1, NULL, NOW())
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
        c.id, c.slug, c.title, c.conversation_type, c.dm_status, c.initiated_by,
        c.avatar_initials, c.avatar_color, c.avatar_url, c.study_group_slug,
        c.last_message_preview, c.last_message_at,
        peer.id AS peer_id,
        peer.full_name AS peer_full_name,
        peer.department AS peer_department,
        peer.member_type AS peer_member_type,
        peer.role AS peer_role,
        peer.last_seen_at AS peer_last_seen_at,
        peer.is_online AS peer_is_online,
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
    return row ? mapConvRow(row, currentUserId) : null;
  },

  async markRead(conversationId: string, userId: string): Promise<void> {
    await Promise.all([
      query(
        `INSERT INTO chat_reads (conversation_id, user_id, last_read_at)
         VALUES ($1, $2, NOW())
         ON CONFLICT (conversation_id, user_id)
         DO UPDATE SET last_read_at = NOW()`,
        [conversationId, userId]
      ),
      query(
        `UPDATE chat_messages
         SET delivered_at = COALESCE(delivered_at, NOW()),
             seen_at = NOW(),
             updated_at = NOW()
         WHERE conversation_id = $1
           AND sender_user_id <> $2::uuid
           AND seen_at IS NULL`,
        [conversationId, userId]
      ),
    ]);
  },

  async setTyping(
    slug: string,
    userId: string,
    isTyping: boolean
  ): Promise<boolean> {
    const conversation = await this.resolveAccessibleConversation(slug, userId);
    if (!conversation) return false;

    if (isTyping) {
      await query(
        `INSERT INTO chat_typing_states (conversation_id, user_id, typing_until, updated_at)
         VALUES ($1, $2::uuid, NOW() + INTERVAL '5 seconds', NOW())
         ON CONFLICT (conversation_id, user_id)
         DO UPDATE SET typing_until = NOW() + INTERVAL '5 seconds', updated_at = NOW()`,
        [conversation.id, userId]
      );
    } else {
      await query(
        `DELETE FROM chat_typing_states
         WHERE conversation_id = $1 AND user_id = $2::uuid`,
        [conversation.id, userId]
      );
    }
    return true;
  },

  async listTypingUsers(
    conversationId: string,
    excludeUserId: string
  ): Promise<TypingUserItem[]> {
    const res = await query<{ id: string; full_name: string }>(
      `SELECT u.id, u.full_name
       FROM chat_typing_states t
       INNER JOIN users u ON u.id = t.user_id
       WHERE t.conversation_id = $1
         AND t.user_id <> $2::uuid
         AND t.typing_until > NOW()
       ORDER BY t.updated_at DESC`,
      [conversationId, excludeUserId]
    );
    return res.rows.map((r) => ({ id: r.id, fullName: r.full_name }));
  },

  async getThread(
    slug: string,
    currentUserId: string
  ): Promise<{
    conversation: ChatConversationSummary;
    messages: ChatMessageItem[];
    typingUsers: TypingUserItem[];
    cursor: string;
  } | null> {
    const conversation = await this.resolveAccessibleConversation(
      slug,
      currentUserId
    );
    if (!conversation) return null;

    await this.markRead(conversation.id, currentUserId);

    const [msgRes, typingUsers] = await Promise.all([
      query<MessageRow>(
        `SELECT m.id, m.conversation_id, m.sender_user_id, u.full_name, m.body,
                m.attachment_label, m.delivered_at, m.seen_at, m.edited_at,
                m.deleted_at, m.updated_at, m.created_at
         FROM chat_messages m
         INNER JOIN users u ON u.id = m.sender_user_id
         WHERE m.conversation_id = $1
         ORDER BY m.created_at ASC
         LIMIT 150`,
        [conversation.id]
      ),
      this.listTypingUsers(conversation.id, currentUserId),
    ]);

    const messages = msgRes.rows.map((m) => mapMessageRow(m, currentUserId));
    let maxUpdatedMs = 0;
    for (const m of messages) {
      const ms = new Date(m.updatedAt).getTime();
      if (ms > maxUpdatedMs) maxUpdatedMs = ms;
    }
    const cursor =
      maxUpdatedMs > 0
        ? new Date(maxUpdatedMs).toISOString()
        : new Date().toISOString();

    return {
      conversation,
      messages,
      typingUsers,
      cursor,
    };
  },

  async getMessagesAfter(
    conversationId: string,
    afterIso: string,
    currentUserId: string
  ): Promise<ChatMessageItem[]> {
    const msgRes = await query<MessageRow>(
      `SELECT m.id, m.conversation_id, m.sender_user_id, u.full_name, m.body,
              m.attachment_label, m.delivered_at, m.seen_at, m.edited_at,
              m.deleted_at, m.updated_at, m.created_at
       FROM chat_messages m
       INNER JOIN users u ON u.id = m.sender_user_id
       WHERE m.conversation_id = $1
         AND (m.updated_at > $2::timestamptz OR m.created_at > $2::timestamptz)
       ORDER BY m.created_at ASC
       LIMIT 80`,
      [conversationId, afterIso]
    );

    return msgRes.rows.map((m) => mapMessageRow(m, currentUserId));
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
    dmStatus: DmStatus;
  } | null> {
    const conversation = await this.resolveAccessibleConversation(
      input.slug,
      input.userId
    );
    if (!conversation) return null;

    if (
      conversation.conversationType === "dm" &&
      conversation.dmStatus === "rejected"
    ) {
      throw Object.assign(new Error("This chat request was declined."), {
        statusCode: 403,
      });
    }

    if (
      conversation.conversationType === "dm" &&
      conversation.dmStatus === "pending" &&
      conversation.initiatedBy !== input.userId
    ) {
      throw Object.assign(
        new Error("Accept this chat request first to reply."),
        { statusCode: 403 }
      );
    }

    const peerOnline = Boolean(conversation.peerUser?.isOnline);
    const inserted = await query<MessageRow>(
      `INSERT INTO chat_messages (
        conversation_id, sender_user_id, sender_name, is_seed_me, body,
        attachment_label, delivered_at, updated_at
      )
      VALUES ($1, $2, $3, FALSE, $4, $5, CASE WHEN $6 THEN NOW() ELSE NULL END, NOW())
      RETURNING
        id, conversation_id, sender_user_id, sender_name AS full_name, body,
        attachment_label, delivered_at, seen_at, edited_at, deleted_at,
        updated_at, created_at`,
      [
        conversation.id,
        input.userId,
        input.senderName,
        input.body.trim(),
        input.attachmentLabel ?? null,
        peerOnline,
      ]
    );

    const msg = inserted.rows[0];
    const firstName = input.senderName.trim().split(/\s+/)[0] || "Member";
    const preview =
      conversation.conversationType === "group"
        ? `${firstName}: ${msg.body}`.slice(0, 90)
        : msg.body.slice(0, 90);

    await Promise.all([
      query(
        `UPDATE chat_conversations
         SET last_message_preview = $2, last_message_at = $3
         WHERE id = $1`,
        [conversation.id, preview, msg.created_at]
      ),
      query(
        `DELETE FROM chat_typing_states
         WHERE conversation_id = $1 AND user_id = $2::uuid`,
        [conversation.id, input.userId]
      ),
      this.markRead(conversation.id, input.userId),
    ]);

    return {
      message: mapMessageRow(msg, input.userId),
      peerUserId: conversation.peerUser?.id ?? null,
      conversationSlug: conversation.slug,
      dmStatus: conversation.dmStatus,
    };
  },

  async refreshConversationPreview(
    conversationId: string,
    conversationType: ConversationType
  ): Promise<void> {
    const latestRes = await query<{
      body: string;
      deleted_at: Date | null;
      full_name: string;
      created_at: Date;
    }>(
      `SELECT m.body, m.deleted_at, u.full_name, m.created_at
       FROM chat_messages m
       INNER JOIN users u ON u.id = m.sender_user_id
       WHERE m.conversation_id = $1
       ORDER BY m.created_at DESC
       LIMIT 1`,
      [conversationId]
    );

    const latest = latestRes.rows[0];
    if (!latest) return;

    const previewText = latest.deleted_at
      ? "This message was deleted"
      : conversationType === "group"
        ? `${latest.full_name.trim().split(/\s+/)[0] || "Member"}: ${latest.body}`.slice(
            0,
            90
          )
        : latest.body.slice(0, 90);

    await query(
      `UPDATE chat_conversations
       SET last_message_preview = $2
       WHERE id = $1`,
      [conversationId, previewText]
    );
  },

  async editMessage(input: {
    slug: string;
    messageId: string;
    userId: string;
    body: string;
  }): Promise<ChatMessageItem | null> {
    const conversation = await this.resolveAccessibleConversation(
      input.slug,
      input.userId
    );
    if (!conversation) return null;

    const updated = await query<MessageRow>(
      `UPDATE chat_messages m
       SET body = $3,
           edited_at = NOW(),
           updated_at = NOW()
       FROM users u
       WHERE m.id = $1::uuid
         AND m.conversation_id = $2
         AND m.sender_user_id = $4::uuid
         AND m.deleted_at IS NULL
         AND u.id = m.sender_user_id
       RETURNING
         m.id, m.conversation_id, m.sender_user_id, u.full_name, m.body,
         m.attachment_label, m.delivered_at, m.seen_at, m.edited_at,
         m.deleted_at, m.updated_at, m.created_at`,
      [input.messageId, conversation.id, input.body.trim(), input.userId]
    );

    const row = updated.rows[0];
    if (!row) return null;

    await this.refreshConversationPreview(
      conversation.id,
      conversation.conversationType
    );

    return mapMessageRow(row, input.userId);
  },

  async deleteMessage(input: {
    slug: string;
    messageId: string;
    userId: string;
  }): Promise<ChatMessageItem | null> {
    const conversation = await this.resolveAccessibleConversation(
      input.slug,
      input.userId
    );
    if (!conversation) return null;

    const updated = await query<MessageRow>(
      `UPDATE chat_messages m
       SET body = '',
           attachment_label = NULL,
           deleted_at = NOW(),
           updated_at = NOW()
       FROM users u
       WHERE m.id = $1::uuid
         AND m.conversation_id = $2
         AND m.sender_user_id = $3::uuid
         AND m.deleted_at IS NULL
         AND u.id = m.sender_user_id
       RETURNING
         m.id, m.conversation_id, m.sender_user_id, u.full_name, m.body,
         m.attachment_label, m.delivered_at, m.seen_at, m.edited_at,
         m.deleted_at, m.updated_at, m.created_at`,
      [input.messageId, conversation.id, input.userId]
    );

    const row = updated.rows[0];
    if (!row) return null;

    await this.refreshConversationPreview(
      conversation.id,
      conversation.conversationType
    );

    return mapMessageRow(row, input.userId);
  },
};
