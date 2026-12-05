import webpush from "web-push";
import { query } from "../config/db.js";
import { getVapidConfig } from "../config/env.js";

export interface PushSubscriptionInput {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export interface PushNotificationPayload {
  title: string;
  body: string;
  url: string;
  tag?: string;
}

let vapidConfigured = false;

function ensureVapidConfigured(): boolean {
  if (vapidConfigured) return true;
  const cfg = getVapidConfig();
  if (!cfg) return false;
  webpush.setVapidDetails(cfg.subject, cfg.publicKey, cfg.privateKey);
  vapidConfigured = true;
  return true;
}

export const pushService = {
  getPublicKey(): string | null {
    return getVapidConfig()?.publicKey ?? null;
  },

  async saveSubscription(
    userId: string,
    sub: PushSubscriptionInput,
    userAgent?: string | null
  ): Promise<void> {
    await query(
      `INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth, user_agent, updated_at)
       VALUES ($1::uuid, $2, $3, $4, $5, NOW())
       ON CONFLICT (endpoint) DO UPDATE
       SET user_id = EXCLUDED.user_id,
           p256dh = EXCLUDED.p256dh,
           auth = EXCLUDED.auth,
           user_agent = EXCLUDED.user_agent,
           updated_at = NOW()`,
      [userId, sub.endpoint, sub.keys.p256dh, sub.keys.auth, userAgent ?? null]
    );
  },

  async removeSubscription(userId: string, endpoint: string): Promise<void> {
    await query(
      `DELETE FROM push_subscriptions
       WHERE user_id = $1::uuid AND endpoint = $2`,
      [userId, endpoint]
    );
  },

  async sendPushToUser(
    userId: string,
    payload: PushNotificationPayload
  ): Promise<void> {
    if (!ensureVapidConfigured()) return;

    const res = await query<{
      id: string;
      endpoint: string;
      p256dh: string;
      auth: string;
    }>(
      `SELECT ps.id, ps.endpoint, ps.p256dh, ps.auth
       FROM push_subscriptions ps
       INNER JOIN users u ON u.id = ps.user_id
       WHERE ps.user_id = $1::uuid
         AND COALESCE(u.push_notifications_enabled, TRUE) = TRUE`,
      [userId]
    );

    if (res.rows.length === 0) return;

    const serialized = JSON.stringify({
      title: payload.title,
      body: payload.body,
      url: payload.url,
      tag: payload.tag ?? "santp-chat",
    });

    await Promise.allSettled(
      res.rows.map(async (row) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: row.endpoint,
              keys: { p256dh: row.p256dh, auth: row.auth },
            },
            serialized,
            { TTL: 60 * 60 }
          );
        } catch (err: unknown) {
          const statusCode =
            typeof err === "object" && err !== null && "statusCode" in err
              ? Number((err as { statusCode?: unknown }).statusCode)
              : 0;
          // Prune permanently expired / unsubscribed endpoints
          if (statusCode === 404 || statusCode === 410) {
            await query(`DELETE FROM push_subscriptions WHERE id = $1`, [row.id]).catch(
              () => undefined
            );
          }
        }
      })
    );
  },
};
