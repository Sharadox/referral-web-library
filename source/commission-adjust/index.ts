import type { Kysely } from "kysely";
import { inTransaction } from "@sharadox/database-web-library/transaction";
import { lockCommissions } from "@sharadox/referral-web-library/commission-query";
import { recomputeCommission } from "@sharadox/referral-web-library/commission-recompute";
import { ReferralRefusal } from "@sharadox/referral-web-library/referral-refusal";
import { checkBase } from "@sharadox/referral-web-library/referral-write";
import type { ReferralDatabase } from "@sharadox/referral-web-library/referral-database/type";
import type { Commission, Money, ReferralOptions } from "@sharadox/referral-web-library/referral/type";

/**
 * Recomputes a commission on a new base after the work's money moved back (a refund): pending or already earned,
 * with the earning it was made with, its state kept; it may become zero. Once in a payout or paid it stays (the
 * payout is deleted first, or the difference settled by hand), as does a canceled one. Tells the application
 * `commission-updated` when the amount changed. Refusals: `commission-missing`, `amount-invalid`,
 * `commission-in-payout`, `payout-paid`, `commission-canceled`.
 *
 * @example
 * await adjustCommission(database, { commissionId, baseAmount: createMoney(60_000, "EUR") }, options);
 */
export async function adjustCommission(
  database: Kysely<ReferralDatabase>,
  { commissionId, baseAmount }: { commissionId: string; baseAmount: Money },
  options: ReferralOptions,
): Promise<Commission> {
  const base = checkBase(baseAmount, options);
  return inTransaction(database, async (transaction) => {
    const [commission] = await lockCommissions(transaction, [commissionId], options);
    const { state } = commission!;
    if (state === "canceled") throw new ReferralRefusal("commission-canceled");
    if (state === "in-payout") throw new ReferralRefusal("commission-in-payout");
    if (state === "paid") throw new ReferralRefusal("payout-paid");
    return recomputeCommission(transaction, commission!, base, options);
  });
}
