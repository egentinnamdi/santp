import { query } from "../config/db.js";

export type NotificationType =
  | "approval"
  | "news"
  | "chat"
  | "training"
  | "social"
  | "system";

export interface NotificationItem {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  targetHref: string | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

interface NotificationRow {
  id: string;
  user_id: string;
  type: NotificationType;
  title: string;
  body: string;
  target_href: string | null;
  read_at: Date | null;
  created_at: Date;
}

function toNotificationItem(row: NotificationRow): NotificationItem {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    body: row.body,
    targetHref: row.target_href,
    isRead: Boolean(row.read_at),
    readAt: row.read_at ? row.read_at.toISOString() : null,
    createdAt: row.created_at.toISOString(),
  };
}

export const NotificationModel = {
  async listForUser(userId: string, limit = 50): Promise<NotificationItem[]> {
    const result = await query<NotificationRow>(
      `SELECT *
       FROM notifications
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT $2`,
      [userId, limit]
    );

    return result.rows.map(toNotificationItem);
  },

  async countUnread(userId: string): Promise<number> {
    const result = await query<{ count: string }>(
      `SELECT COUNT(*) AS count
       FROM notifications
       WHERE user_id = $1 AND read_at IS NULL`,
      [userId]
    );
    return Number(result.rows[0]?.count ?? 0);
  },

  async create(input: {
    userId: string;
    type: NotificationType;
    title: string;
    body: string;
    targetHref?: string | null;
  }): Promise<NotificationItem> {
    const result = await query<NotificationRow>(
      `INSERT INTO notifications (user_id, type, title, body, target_href)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [
        input.userId,
        input.type,
        input.title,
        input.body,
        input.targetHref ?? null,
      ]
    );
    return toNotificationItem(result.rows[0]);
  },

  async markRead(id: string, userId: string): Promise<NotificationItem | null> {
    const result = await query<NotificationRow>(
      `UPDATE notifications
       SET read_at = COALESCE(read_at, NOW())
       WHERE id = $1 AND user_id = $2
       RETURNING *`,
      [id, userId]
    );
    return result.rows[0] ? toNotificationItem(result.rows[0]) : null;
  },

  async markAllRead(userId: string): Promise<number> {
    const result = await query(
      `UPDATE notifications
       SET read_at = NOW()
       WHERE user_id = $1 AND read_at IS NULL`,
      [userId]
    );
    return result.rowCount ?? 0;
  },
};
