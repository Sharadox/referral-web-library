import type { Kysely } from "kysely";
import { inTransaction } from "@sharadox/database-web-library/transaction";
import { lockCommissions } from "@sharadox/referral-web-library/commission-query";
import { recomputeCommission } from "@sharadox/referral-web-library/commission-recompute";
import { ReferralRefusal } from "@sharadox/referral-web-library/referral-refusal";
import { checkBase } from "@sharadox/referral-web-library/referral-write";
import type { ReferralDatabase } from "@sharadox/referral-web-library/referral-database/type";
import type { Commission, Money, ReferralOptions } from "@sharadox/referral-web-library/referral/type";

/**
 * Recomputes a pending commission on a new base (a change order moved the work's total), with the earning it was
 * made with; it may become zero, and grow again. Once earned or canceled it stays (a refund after earning is
 * `adjustCommission`'s). Tells the application `commission-updated` when the amount changed. Refusals:
 * `commission-missing`, `amount-invalid`, `commission-earned` (also once in a payout or paid), `commission-canceled`.
 *
 * @example
 * await updateCommission(database, { commissionId, baseAmount: createMoney(75_000, "EUR") }, options);
 */
export async function updateCommission(
  database: Kysely<ReferralDatabase>,
  { commissionId, baseAmount }: { commissionId: string; baseAmount: Money },
  options: ReferralOptions,
): Promise<Commission> {
  const base = checkBase(baseAmount, options);
  return inTransaction(database, async (transaction) => {
    const [commission] = await lockCommissions(transaction, [commissionId], options);
    if (commission!.state === "canceled") throw new ReferralRefusal("commission-canceled");
    if (commission!.state !== "pending") throw new ReferralRefusal("commission-earned");
    return recomputeCommission(transaction, commission!, base, options);
  });
}
