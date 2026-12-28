import type { Kysely } from "kysely";
import { lockCommissions } from "@sharadox/referral-web-library/commission-query";
import { calculateCommissionAmount } from "@sharadox/referral-web-library/referral-value";
import { announce } from "@sharadox/referral-web-library/referral-write";
import type { ReferralDatabase } from "@sharadox/referral-web-library/referral-database/type";
import type { Commission, Money, ReferralOptions } from "@sharadox/referral-web-library/referral/type";

/**
 * Inside the caller's transaction, a commission locked there gets its amount again on a new base (checked already),
 * with the earning it was made with; tells the application `commission-updated` when the amount or base changed and
 * answers the commission as it is now. The callers decide which states may change (`updateCommission`,
 * `adjustCommission`).
 *
 * @example
 * const [commission] = await lockCommissions(transaction, [commissionId], options);
 * await recomputeCommission(transaction, commission!, base, options);
 */
export async function recomputeCommission(
  transaction: Kysely<ReferralDatabase>,
  commission: Commission,
  base: Money,
  options: ReferralOptions,
): Promise<Commission> {
  const amount = calculateCommissionAmount(commission.earning, base);
  if (amount.amount === commission.amount.amount && base.amount === commission.baseAmount.amount) return commission;
  await transaction
    .updateTable("commission")
    .set({ amount: amount.amount, base_amount: base.amount })
    .where("id", "=", commission.id)
    .execute();
  await announce(transaction, options, { name: "commission-updated", commissionId: commission.id });
  return (await lockCommissions(transaction, [commission.id], options))[0]!;
}
