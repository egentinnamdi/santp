import { query } from "../config/db.js";
import type { UserRow } from "./user.model.js";

export interface SessionRow {
  id: string;
  user_id: string;
  token_hash: string;
  expires_at: Date;
  created_at: Date;
}

export const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 days

export const SessionModel = {
  async create(userId: string, tokenHash: string): Promise<SessionRow> {
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
    const result = await query<SessionRow>(
      `INSERT INTO sessions (user_id, token_hash, expires_at)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [userId, tokenHash, expiresAt]
    );
    return result.rows[0];
  },

  async findUserByValidTokenHash(tokenHash: string): Promise<UserRow | null> {
    const result = await query<UserRow>(
      `SELECT u.*
       FROM sessions s
       INNER JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = $1
         AND s.expires_at > NOW()
       LIMIT 1`,
      [tokenHash]
    );
    return result.rows[0] ?? null;
  },

  async deleteByTokenHash(tokenHash: string): Promise<void> {
    await query(`DELETE FROM sessions WHERE token_hash = $1`, [tokenHash]);
  },

  async deleteAllForUser(userId: string): Promise<void> {
    await query(`DELETE FROM sessions WHERE user_id = $1`, [userId]);
  },
};
