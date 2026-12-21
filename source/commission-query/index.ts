import { sql, type Kysely } from "kysely";
import { createMoney } from "@sharadox/money-web-library/money";
import { readValue } from "@sharadox/referral-web-library/referral-code-query";
import { ReferralRefusal } from "@sharadox/referral-web-library/referral-refusal";
import type { CommissionRow } from "@sharadox/referral-web-library/commission-query/type";
import type { ReferralDatabase } from "@sharadox/referral-web-library/referral-database/type";
import type { Commission, CommissionState, ReferralOptions } from "@sharadox/referral-web-library/referral/type";

/** The commission's state: canceled, paid (in a paid payout), in a payout, earned, or pending. */
export const commissionState = sql<CommissionState>`case
  when exists (select 1 from commission_canceled c where c.commission_id = commission.id) then 'canceled'
  when exists (select 1 from commission_payout_line l join commission_payout_paid p
    on p.commission_payout_id = l.commission_payout_id where l.commission_id = commission.id) then 'paid'
  when exists (select 1 from commission_payout_line l where l.commission_id = commission.id) then 'in-payout'
  when exists (select 1 from commission_earned e where e.commission_id = commission.id) then 'earned'
  else 'pending' end`;

/**
 * The query every commission read starts from, as `CommissionRow`s, to filter and order further.
 *
 * @example
 * const rows = await selectCommissions(database).where("commission.id", "=", id).execute();
 */
export function selectCommissions(database: Kysely<ReferralDatabase>) {
  return database
    .selectFrom("commission")
    .innerJoin("referral_code", "referral_code.id", "commission.referral_code_id")
    .select([
      "commission.id",
      "commission.referral_code_id as referralCodeId",
      "referral_code.referrer_party_id as referrerPartyId",
      "referral_code.code",
      sql<number | null>`(select e.basis_points from commission_earning_percentage e
        where e.commission_id = commission.id)`.as("earningBasisPoints"),
      sql<string | null>`(select e.amount from commission_earning_amount e
        where e.commission_id = commission.id)`.as("earningAmount"),
      "commission.base_amount as baseAmount",
      "commission.amount",
      commissionState.as("state"),
      sql<string | null>`(select l.commission_payout_id from commission_payout_line l
        where l.commission_id = commission.id)`.as("commissionPayoutId"),
      "commission.created_at as createdAt",
      sql<Date | null>`(select e.created_at from commission_earned e where e.commission_id = commission.id)`.as(
        "earnedAt",
      ),
      sql<Date | null>`(select c.created_at from commission_canceled c where c.commission_id = commission.id)`.as(
        "canceledAt",
      ),
      sql<string | null>`(select c.reason_text from commission_canceled c where c.commission_id = commission.id)`.as(
        "canceledReason",
      ),
    ]);
}

/**
 * A row of `selectCommissions` as a `Commission` in the company's currency.
 *
 * @example
 * const commission = toCommission(row, "EUR");
 */
export function toCommission(row: CommissionRow, currency: string): Commission {
  return {
    id: row.id,
    referralCodeId: row.referralCodeId,
    referrerPartyId: row.referrerPartyId,
    code: row.code,
    earning: readValue(row.earningBasisPoints, row.earningAmount, currency),
    baseAmount: createMoney(Number(row.baseAmount), currency),
    amount: createMoney(Number(row.amount), currency),
    state: row.state,
    commissionPayoutId: row.commissionPayoutId,
    createdAt: row.createdAt,
    earnedAt: row.earnedAt,
    canceledAt: row.canceledAt,
    canceledReason: row.canceledReason,
  };
}

/**
 * Reads commissions by id, in the order asked (missing ones left out).
 *
 * @example
 * const [commission] = await readCommissionsById(database, [id], options);
 */
export async function readCommissionsById(
  database: Kysely<ReferralDatabase>,
  ids: readonly string[],
  options: Pick<ReferralOptions, "currency">,
): Promise<Commission[]> {
  if (ids.length === 0) return [];
  const rows = await selectCommissions(database).where("commission.id", "in", ids).execute();
  const byId = new Map(rows.map((row) => [row.id, toCommission(row, options.currency)]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}

/**
 * Locks commissions for the rest of the transaction (in id order, so two callers never wait on each other) and reads
 * them in the order asked. Refuses `commission-missing` when one isn't there.
 *
 * @example
 * const [commission] = await lockCommissions(transaction, [id], options);
 */
export async function lockCommissions(
  transaction: Kysely<ReferralDatabase>,
  ids: readonly string[],
  options: Pick<ReferralOptions, "currency">,
): Promise<Commission[]> {
  const locked = await transaction
    .selectFrom("commission")
    .select("id")
    .where("id", "in", [...ids])
    .orderBy("id")
    .forUpdate()
    .execute();
  if (locked.length !== new Set(ids).size) throw new ReferralRefusal("commission-missing");
  return readCommissionsById(transaction, ids, options);
}
