import type { ColumnType, Generated } from "kysely";

/** The four audit columns every table has, kept by the audit trigger. */
export interface AuditColumns {
  created_at: ColumnType<Date, Date | string | undefined, never>;
  created_by: ColumnType<string | null, string | null | undefined, never>;
  last_updated_at: ColumnType<Date | null, never, never>;
  last_updated_by: ColumnType<string | null, never, never>;
}

/** A row's own id: a UUIDv7 the database makes unless given. */
export interface Row extends AuditColumns {
  id: Generated<string>;
}

/**
 * Whole cents in a `bigint` column: Postgres drivers read it back as text or a number (always read with `Number()`),
 * and take a number.
 */
export type AmountColumn = ColumnType<string | number | bigint, number, number>;

/** A day (`yyyy-mm-dd`). */
export type DayColumn = ColumnType<Date | string, string, string>;

export interface ReferralCodeTable extends Row {
  referrer_party_id: string;
  code: string;
}

/** A table holding nothing but the code it marks (a way, or a fact). */
export interface ReferralCodeMark extends Row {
  referral_code_id: string;
}

export interface ReferralCodePercentageTable extends ReferralCodeMark {
  basis_points: number;
}

export interface ReferralCodeAmountTable extends ReferralCodeMark {
  amount: AmountColumn;
}

export interface ReferralCodeExpiryTable extends ReferralCodeMark {
  date: DayColumn;
}

export interface ReferralCodeUseLimitTable extends ReferralCodeMark {
  count: number;
}

export interface CommissionTable extends Row {
  referral_code_id: string;
  amount: AmountColumn;
  base_amount: AmountColumn;
}

/** A table holding nothing but the commission it marks (a fact). */
export interface CommissionMark extends Row {
  commission_id: string;
}

export interface CommissionPercentageTable extends CommissionMark {
  basis_points: number;
}

export interface CommissionAmountTable extends CommissionMark {
  amount: AmountColumn;
}

export interface CommissionCanceledTable extends CommissionMark {
  reason_text: string;
}

export interface CommissionPayoutTable extends Row {
  referrer_party_id: string;
  amount: AmountColumn;
}

/** A table holding nothing but the payout it marks (a kind, or a fact). */
export interface CommissionPayoutMark extends Row {
  commission_payout_id: string;
}

export interface CommissionPayoutCashTable extends CommissionPayoutMark {
  withholding_amount: AmountColumn;
}

export interface CommissionPayoutDocumentTable extends CommissionPayoutMark {
  document_number: string;
  file_id: string;
}

export interface CommissionPayoutLineTable extends CommissionPayoutMark {
  commission_id: string;
}

/** The referral tables, as Kysely sees them (the schema first in the search path). */
export interface ReferralDatabase {
  referral_code: ReferralCodeTable;
  referral_code_link: ReferralCodeMark;
  referral_code_coupon: ReferralCodeMark;
  referral_code_discount_percentage: ReferralCodePercentageTable;
  referral_code_discount_amount: ReferralCodeAmountTable;
  referral_code_earning_percentage: ReferralCodePercentageTable;
  referral_code_earning_amount: ReferralCodeAmountTable;
  referral_code_expiry: ReferralCodeExpiryTable;
  referral_code_use_limit: ReferralCodeUseLimitTable;
  referral_code_disabled: ReferralCodeMark;
  commission: CommissionTable;
  commission_earning_percentage: CommissionPercentageTable;
  commission_earning_amount: CommissionAmountTable;
  commission_earned: CommissionMark;
  commission_canceled: CommissionCanceledTable;
  commission_payout: CommissionPayoutTable;
  commission_payout_cash: CommissionPayoutCashTable;
  commission_payout_credit: CommissionPayoutMark;
  commission_payout_document: CommissionPayoutDocumentTable;
  commission_payout_paid: CommissionPayoutMark;
  commission_payout_line: CommissionPayoutLineTable;
}
