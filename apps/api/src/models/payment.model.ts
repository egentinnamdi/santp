import crypto from "crypto";
import { query } from "../config/db.js";

export type PaymentCategory = "votes" | "seller" | "adverts" | "campaigns";
export type PaymentMethod = "card" | "bank_transfer" | "ussd";
export type PaymentStatus = "pending" | "successful" | "failed";

export interface PaymentItemRecord {
  id: string;
  slug: string;
  category: PaymentCategory;
  title: string;
  shortTitle: string;
  subtitle: string;
  amountKobo: number;
  serviceChargeKobo: number;
  totalKobo: number;
  isDefaultDue: boolean;
}

export interface PaymentTransactionRecord {
  id: string;
  userId: string;
  paidBy: string;
  itemId: string | null;
  category: PaymentCategory;
  title: string;
  shortTitle: string;
  amountKobo: number;
  serviceChargeKobo: number;
  totalKobo: number;
  method: PaymentMethod;
  status: PaymentStatus;
  reference: string;
  provider: string;
  paidAt: string | null;
  createdAt: string;
}

interface ItemRow {
  id: string;
  slug: string;
  category: PaymentCategory;
  title: string;
  short_title: string;
  subtitle: string;
  amount_kobo: number;
  service_charge_kobo: number;
  is_default_due: boolean;
}

interface TxRow {
  id: string;
  user_id: string;
  paid_by: string;
  item_id: string | null;
  category: PaymentCategory;
  title: string;
  short_title: string;
  amount_kobo: number;
  service_charge_kobo: number;
  total_kobo: number;
  method: PaymentMethod;
  status: PaymentStatus;
  reference: string;
  provider: string;
  paid_at: Date | null;
  created_at: Date;
}

function mapItem(r: ItemRow): PaymentItemRecord {
  return {
    id: r.id,
    slug: r.slug,
    category: r.category,
    title: r.title,
    shortTitle: r.short_title,
    subtitle: r.subtitle,
    amountKobo: r.amount_kobo,
    serviceChargeKobo: r.service_charge_kobo,
    totalKobo: r.amount_kobo + r.service_charge_kobo,
    isDefaultDue: r.is_default_due,
  };
}

function mapTx(r: TxRow): PaymentTransactionRecord {
  return {
    id: r.id,
    userId: r.user_id,
    paidBy: r.paid_by,
    itemId: r.item_id,
    category: r.category,
    title: r.title,
    shortTitle: r.short_title,
    amountKobo: r.amount_kobo,
    serviceChargeKobo: r.service_charge_kobo,
    totalKobo: r.total_kobo,
    method: r.method,
    status: r.status,
    reference: r.reference,
    provider: r.provider,
    paidAt: r.paid_at ? r.paid_at.toISOString() : null,
    createdAt: r.created_at.toISOString(),
  };
}

export function generatePaymentReference(): string {
  const num = crypto.randomInt(1000, 9999);
  const tail = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `SANTP-${num}${tail}`;
}

export const PaymentModel = {
  async listItems(): Promise<PaymentItemRecord[]> {
    const res = await query<ItemRow>(
      `SELECT id, slug, category, title, short_title, subtitle,
              amount_kobo, service_charge_kobo, is_default_due
       FROM payment_items
       ORDER BY sort_order ASC, created_at ASC`
    );
    return res.rows.map(mapItem);
  },

  async getItemBySlug(slug: string): Promise<PaymentItemRecord | null> {
    const res = await query<ItemRow>(
      `SELECT id, slug, category, title, short_title, subtitle,
              amount_kobo, service_charge_kobo, is_default_due
       FROM payment_items
       WHERE slug = $1
       LIMIT 1`,
      [slug]
    );
    return res.rows[0] ? mapItem(res.rows[0]) : null;
  },

  async getDefaultDueItem(): Promise<PaymentItemRecord | null> {
    const res = await query<ItemRow>(
      `SELECT id, slug, category, title, short_title, subtitle,
              amount_kobo, service_charge_kobo, is_default_due
       FROM payment_items
       ORDER BY is_default_due DESC, sort_order ASC
       LIMIT 1`
    );
    return res.rows[0] ? mapItem(res.rows[0]) : null;
  },

  async listUserTransactions(
    userId: string,
    limit = 60
  ): Promise<PaymentTransactionRecord[]> {
    const res = await query<TxRow>(
      `SELECT t.id, t.user_id, u.full_name AS paid_by, t.item_id, t.category,
              t.title, t.short_title, t.amount_kobo, t.service_charge_kobo,
              t.total_kobo, t.method, t.status, t.reference, t.provider,
              t.paid_at, t.created_at
       FROM payment_transactions t
       INNER JOIN users u ON u.id = t.user_id
       WHERE t.user_id = $1::uuid
       ORDER BY t.created_at DESC
       LIMIT $2`,
      [userId, limit]
    );
    return res.rows.map(mapTx);
  },

  async getTotalPaidThisTermKobo(userId: string): Promise<number> {
    const res = await query<{ total: string | null }>(
      `SELECT COALESCE(SUM(total_kobo), 0)::text AS total
       FROM payment_transactions
       WHERE user_id = $1::uuid
         AND status = 'successful'`,
      [userId]
    );
    return Number.parseInt(res.rows[0]?.total ?? "0", 10) || 0;
  },

  async createTransaction(input: {
    userId: string;
    item: PaymentItemRecord;
    method: PaymentMethod;
    status: PaymentStatus;
    reference: string;
    provider: string;
    providerReference?: string | null;
  }): Promise<PaymentTransactionRecord> {
    const paidAtClause = input.status === "successful" ? "NOW()" : "NULL";
    const res = await query<TxRow>(
      `WITH ins AS (
        INSERT INTO payment_transactions (
          user_id, item_id, category, title, short_title,
          amount_kobo, service_charge_kobo, total_kobo,
          method, status, reference, provider, provider_reference, paid_at
        )
        VALUES (
          $1::uuid, $2::uuid, $3, $4, $5,
          $6, $7, $8,
          $9, $10, $11, $12, $13, ${paidAtClause}
        )
        RETURNING *
      )
      SELECT ins.id, ins.user_id, u.full_name AS paid_by, ins.item_id, ins.category,
             ins.title, ins.short_title, ins.amount_kobo, ins.service_charge_kobo,
             ins.total_kobo, ins.method, ins.status, ins.reference, ins.provider,
             ins.paid_at, ins.created_at
      FROM ins
      INNER JOIN users u ON u.id = ins.user_id`,
      [
        input.userId,
        input.item.id,
        input.item.category,
        input.item.title,
        input.item.shortTitle,
        input.item.amountKobo,
        input.item.serviceChargeKobo,
        input.item.totalKobo,
        input.method,
        input.status,
        input.reference,
        input.provider,
        input.providerReference ?? null,
      ]
    );
    return mapTx(res.rows[0]);
  },

  async updateTransactionStatusByReference(
    reference: string,
    status: PaymentStatus,
    providerReference?: string | null
  ): Promise<PaymentTransactionRecord | null> {
    const res = await query<TxRow>(
      `WITH upd AS (
        UPDATE payment_transactions
        SET status = $2,
            provider_reference = COALESCE($3, provider_reference),
            paid_at = CASE WHEN $2 = 'successful' THEN COALESCE(paid_at, NOW()) ELSE paid_at END
        WHERE reference = $1
        RETURNING *
      )
      SELECT upd.id, upd.user_id, u.full_name AS paid_by, upd.item_id, upd.category,
             upd.title, upd.short_title, upd.amount_kobo, upd.service_charge_kobo,
             upd.total_kobo, upd.method, upd.status, upd.reference, upd.provider,
             upd.paid_at, upd.created_at
      FROM upd
      INNER JOIN users u ON u.id = upd.user_id`,
      [reference, status, providerReference ?? null]
    );
    return res.rows[0] ? mapTx(res.rows[0]) : null;
  },

  async getByReferenceForUser(
    reference: string,
    userId: string
  ): Promise<PaymentTransactionRecord | null> {
    const res = await query<TxRow>(
      `SELECT t.id, t.user_id, u.full_name AS paid_by, t.item_id, t.category,
              t.title, t.short_title, t.amount_kobo, t.service_charge_kobo,
              t.total_kobo, t.method, t.status, t.reference, t.provider,
              t.paid_at, t.created_at
       FROM payment_transactions t
       INNER JOIN users u ON u.id = t.user_id
       WHERE t.reference = $1 AND t.user_id = $2::uuid
       LIMIT 1`,
      [reference, userId]
    );
    return res.rows[0] ? mapTx(res.rows[0]) : null;
  },
};
