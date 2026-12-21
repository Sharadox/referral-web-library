import { sql, type Kysely } from "kysely";
import { createMoney } from "@sharadox/money-web-library/money";
import { ReferralRefusal } from "@sharadox/referral-web-library/referral-refusal";
import type { CommissionPayoutRow } from "@sharadox/referral-web-library/commission-payout-query/type";
import type { ReferralDatabase } from "@sharadox/referral-web-library/referral-database/type";
import type {
  CommissionPayout,
  CommissionPayoutState,
  ReferralOptions,
} from "@sharadox/referral-web-library/referral/type";

/** The payout's state: paid, or unpaid. */
export const commissionPayoutState = sql<CommissionPayoutState>`case
  when exists (select 1 from commission_payout_paid p where p.commission_payout_id = commission_payout.id)
  then 'paid' else 'unpaid' end`;

/**
 * The query every payout read starts from, as `CommissionPayoutRow`s, to filter and order further.
 *
 * @example
 * const rows = await selectCommissionPayouts(database).where("commission_payout.id", "=", id).execute();
 */
export function selectCommissionPayouts(database: Kysely<ReferralDatabase>) {
  return database.selectFrom("commission_payout").select([
    "commission_payout.id",
    "commission_payout.referrer_party_id as referrerPartyId",
    "commission_payout.amount",
    sql<string | null>`(select c.withholding_amount from commission_payout_cash c
      where c.commission_payout_id = commission_payout.id)`.as("withholdingAmount"),
    sql<string | null>`(select d.document_number from commission_payout_document d
      where d.commission_payout_id = commission_payout.id)`.as("documentNumber"),
    sql<string | null>`(select d.file_id from commission_payout_document d
      where d.commission_payout_id = commission_payout.id)`.as("fileId"),
    commissionPayoutState.as("state"),
    sql<string[]>`array(select l.commission_id::text from commission_payout_line l
      where l.commission_payout_id = commission_payout.id order by l.commission_id)`.as("commissionIds"),
    "commission_payout.created_at as createdAt",
    sql<Date | null>`(select p.created_at from commission_payout_paid p
      where p.commission_payout_id = commission_payout.id)`.as("paidAt"),
  ]);
}

/**
 * A row of `selectCommissionPayouts` as a `CommissionPayout` in the company's currency.
 *
 * @example
 * const payout = toCommissionPayout(row, "EUR");
 */
export function toCommissionPayout(row: CommissionPayoutRow, currency: string): CommissionPayout {
  const amount = createMoney(Number(row.amount), currency);
  const withholding = row.withholdingAmount === null ? null : Number(row.withholdingAmount);
  return {
    id: row.id,
    referrerPartyId: row.referrerPartyId,
    amount,
    kind:
      withholding === null
        ? { type: "credit" }
        : {
            type: "cash",
            withholding: createMoney(withholding, currency),
            net: createMoney(amount.amount - withholding, currency),
          },
    document: row.documentNumber === null ? null : { documentNumber: row.documentNumber, fileId: row.fileId! },
    state: row.state,
    commissionIds: row.commissionIds,
    createdAt: row.createdAt,
    paidAt: row.paidAt,
  };
}

/**
 * Locks a payout for the rest of the transaction and reads it. Refuses `commission-payout-missing`.
 *
 * @example
 * const payout = await lockCommissionPayout(transaction, id, options);
 */
export async function lockCommissionPayout(
  transaction: Kysely<ReferralDatabase>,
  id: string,
  options: Pick<ReferralOptions, "currency">,
): Promise<CommissionPayout> {
  const locked = await transaction
    .selectFrom("commission_payout")
    .select("id")
    .where("id", "=", id)
    .forUpdate()
    .executeTakeFirst();
  if (!locked) throw new ReferralRefusal("commission-payout-missing");
  const row = await selectCommissionPayouts(transaction)
    .where("commission_payout.id", "=", id)
    .executeTakeFirstOrThrow();
  return toCommissionPayout(row, options.currency);
}
