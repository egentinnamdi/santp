import { query } from "../config/db.js";

export type MemberType = "within" | "outside" | "guest";
export type ApprovalStatus = "pending" | "approved" | "rejected";
export type UserRole = "member" | "admin";

export interface UserRow {
  id: string;
  full_name: string;
  email: string;
  password_hash: string;
  member_type: MemberType;
  department: string | null;
  registration_number: string | null;
  approval_status: ApprovalStatus;
  role: UserRole;
  avatar_url?: string | null;
  push_notifications_enabled?: boolean;
  email_verified_at: Date | null;
  approved_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export interface PublicUser {
  id: string;
  fullName: string;
  email: string;
  memberType: MemberType;
  department: string | null;
  registrationNumber: string | null;
  approvalStatus: ApprovalStatus;
  role: UserRole;
  avatarUrl: string | null;
  pushNotificationsEnabled: boolean;
  emailVerified: boolean;
  emailVerifiedAt: string | null;
  approvedAt: string | null;
  createdAt: string;
}

export function toPublicUser(row: UserRow): PublicUser {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    memberType: row.member_type,
    department: row.department,
    registrationNumber: row.registration_number,
    approvalStatus: row.approval_status,
    role: row.role,
    avatarUrl: row.avatar_url ?? null,
    pushNotificationsEnabled: row.push_notifications_enabled ?? true,
    emailVerified: Boolean(row.email_verified_at),
    emailVerifiedAt: row.email_verified_at
      ? row.email_verified_at.toISOString()
      : null,
    approvedAt: row.approved_at ? row.approved_at.toISOString() : null,
    createdAt: row.created_at.toISOString(),
  };
}

export interface CreateUserInput {
  fullName: string;
  email: string;
  passwordHash: string;
  memberType: MemberType;
  department?: string | null;
  registrationNumber?: string | null;
  approvalStatus?: ApprovalStatus;
}

export const UserModel = {
  async findByEmail(email: string): Promise<UserRow | null> {
    const result = await query<UserRow>(
      `SELECT * FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1`,
      [email.trim()]
    );
    return result.rows[0] ?? null;
  },

  async findById(id: string): Promise<UserRow | null> {
    const result = await query<UserRow>(
      `SELECT * FROM users WHERE id = $1 LIMIT 1`,
      [id]
    );
    return result.rows[0] ?? null;
  },

  async create(input: CreateUserInput): Promise<UserRow> {
    const approvalStatus =
      input.approvalStatus ??
      (input.memberType === "guest" ? "approved" : "pending");
    const approvedAt = approvalStatus === "approved" ? new Date() : null;

    const result = await query<UserRow>(
      `INSERT INTO users (
        full_name,
        email,
        password_hash,
        member_type,
        department,
        registration_number,
        approval_status,
        approved_at
      )
      VALUES ($1, LOWER($2), $3, $4, $5, $6, $7, $8)
      RETURNING *`,
      [
        input.fullName.trim(),
        input.email.trim(),
        input.passwordHash,
        input.memberType,
        input.department?.trim() || null,
        input.registrationNumber?.trim() || null,
        approvalStatus,
        approvedAt,
      ]
    );

    return result.rows[0];
  },

  async markEmailVerified(userId: string): Promise<UserRow | null> {
    const result = await query<UserRow>(
      `UPDATE users
       SET email_verified_at = COALESCE(email_verified_at, NOW()),
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [userId]
    );
    return result.rows[0] ?? null;
  },

  async updatePassword(userId: string, passwordHash: string): Promise<void> {
    await query(
      `UPDATE users
       SET password_hash = $2,
           email_verified_at = COALESCE(email_verified_at, NOW()),
           updated_at = NOW()
       WHERE id = $1`,
      [userId, passwordHash]
    );
  },

  async updateApprovalStatus(
    userId: string,
    status: ApprovalStatus
  ): Promise<UserRow | null> {
    const result = await query<UserRow>(
      `UPDATE users
       SET approval_status = $2,
           approved_at = CASE WHEN $2 = 'approved' THEN NOW() ELSE NULL END,
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [userId, status]
    );
    return result.rows[0] ?? null;
  },

  async listUsers(options: {
    status?: ApprovalStatus | "all";
    search?: string;
    limit?: number;
  }): Promise<UserRow[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (options.status && options.status !== "all") {
      params.push(options.status);
      conditions.push(`approval_status = $${params.length}`);
    }

    if (options.search && options.search.trim().length > 0) {
      params.push(`%${options.search.trim()}%`);
      const idx = params.length;
      conditions.push(
        `(full_name ILIKE $${idx} OR email ILIKE $${idx} OR COALESCE(department, '') ILIKE $${idx} OR COALESCE(registration_number, '') ILIKE $${idx})`
      );
    }

    const limit = Math.min(Math.max(options.limit ?? 100, 1), 200);
    params.push(limit);

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const result = await query<UserRow>(
      `SELECT *
       FROM users
       ${whereClause}
       ORDER BY
         CASE approval_status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END,
         created_at DESC
       LIMIT $${params.length}`,
      params
    );

    return result.rows;
  },

  async countByApprovalStatus(): Promise<{
    pending: number;
    approved: number;
    rejected: number;
    total: number;
  }> {
    const result = await query<{
      pending: string;
      approved: string;
      rejected: string;
      total: string;
    }>(
      `SELECT
        COUNT(*) FILTER (WHERE approval_status = 'pending') AS pending,
        COUNT(*) FILTER (WHERE approval_status = 'approved') AS approved,
        COUNT(*) FILTER (WHERE approval_status = 'rejected') AS rejected,
        COUNT(*) AS total
       FROM users`
    );

    const row = result.rows[0];
    return {
      pending: Number(row?.pending ?? 0),
      approved: Number(row?.approved ?? 0),
      rejected: Number(row?.rejected ?? 0),
      total: Number(row?.total ?? 0),
    };
  },
};
