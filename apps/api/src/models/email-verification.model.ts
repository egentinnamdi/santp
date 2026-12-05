import { query } from "../config/db.js";

export interface EmailVerificationCodeRow {
  id: string;
  user_id: string;
  code_hash: string;
  attempts: number;
  expires_at: Date;
  used_at: Date | null;
  created_at: Date;
}

export const VERIFICATION_CODE_TTL_MS = 1000 * 60 * 15; // 15 minutes
export const VERIFICATION_MAX_ATTEMPTS = 5;
export const VERIFICATION_RESEND_COOLDOWN_MS = 1000 * 60; // 60 seconds

export const EmailVerificationModel = {
  async create(
    userId: string,
    codeHash: string
  ): Promise<EmailVerificationCodeRow> {
    const expiresAt = new Date(Date.now() + VERIFICATION_CODE_TTL_MS);
    const result = await query<EmailVerificationCodeRow>(
      `INSERT INTO email_verification_codes (user_id, code_hash, expires_at)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [userId, codeHash, expiresAt]
    );
    return result.rows[0];
  },

  async findLatestActiveByUserId(
    userId: string
  ): Promise<EmailVerificationCodeRow | null> {
    const result = await query<EmailVerificationCodeRow>(
      `SELECT *
       FROM email_verification_codes
       WHERE user_id = $1
         AND used_at IS NULL
         AND expires_at > NOW()
       ORDER BY created_at DESC
       LIMIT 1`,
      [userId]
    );
    return result.rows[0] ?? null;
  },

  async getLastSentAt(userId: string): Promise<Date | null> {
    const result = await query<{ created_at: Date }>(
      `SELECT created_at
       FROM email_verification_codes
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 1`,
      [userId]
    );
    return result.rows[0]?.created_at ?? null;
  },

  async incrementAttempts(id: string): Promise<number> {
    const result = await query<{ attempts: number }>(
      `UPDATE email_verification_codes
       SET attempts = attempts + 1
       WHERE id = $1
       RETURNING attempts`,
      [id]
    );
    return result.rows[0]?.attempts ?? VERIFICATION_MAX_ATTEMPTS;
  },

  async markUsed(id: string): Promise<void> {
    await query(
      `UPDATE email_verification_codes SET used_at = NOW() WHERE id = $1`,
      [id]
    );
  },

  async invalidateForUser(userId: string): Promise<void> {
    await query(
      `UPDATE email_verification_codes
       SET used_at = NOW()
       WHERE user_id = $1 AND used_at IS NULL`,
      [userId]
    );
  },
};
