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
};
