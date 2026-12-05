import { query } from "../config/db.js";

export interface PasswordResetTokenRow {
  id: string;
  user_id: string;
  token_hash: string;
  expires_at: Date;
  used_at: Date | null;
  created_at: Date;
}

const RESET_TOKEN_TTL_MS = 1000 * 60 * 60; // 1 hour

export const PasswordResetModel = {
  async create(
    userId: string,
    tokenHash: string
  ): Promise<PasswordResetTokenRow> {
    const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);
    const result = await query<PasswordResetTokenRow>(
      `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [userId, tokenHash, expiresAt]
    );
    return result.rows[0];
  },

  async findValidByTokenHash(
    tokenHash: string
  ): Promise<PasswordResetTokenRow | null> {
    const result = await query<PasswordResetTokenRow>(
      `SELECT *
       FROM password_reset_tokens
       WHERE token_hash = $1
         AND used_at IS NULL
         AND expires_at > NOW()
       LIMIT 1`,
      [tokenHash]
    );
    return result.rows[0] ?? null;
  },

  async markUsed(id: string): Promise<void> {
    await query(
      `UPDATE password_reset_tokens SET used_at = NOW() WHERE id = $1`,
      [id]
    );
  },

  async invalidateForUser(userId: string): Promise<void> {
    await query(
      `UPDATE password_reset_tokens
       SET used_at = NOW()
       WHERE user_id = $1 AND used_at IS NULL`,
      [userId]
    );
  },
};
