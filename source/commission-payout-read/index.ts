import type { Kysely } from "kysely";
import { selectCommissionPayouts, toCommissionPayout } from "@sharadox/referral-web-library/commission-payout-query";
import { ReferralRefusal } from "@sharadox/referral-web-library/referral-refusal";
import type { ReferralDatabase } from "@sharadox/referral-web-library/referral-database/type";
import type { CommissionPayout, ReferralOptions } from "@sharadox/referral-web-library/referral/type";

/**
 * Reads one payout. Refuses `commission-payout-missing`.
 *
 * @example
 * const payout = await readCommissionPayout(database, { commissionPayoutId }, options);
 */
export async function readCommissionPayout(
  database: Kysely<ReferralDatabase>,
  { commissionPayoutId }: { commissionPayoutId: string },
  options: Pick<ReferralOptions, "currency">,
): Promise<CommissionPayout> {
  const row = await selectCommissionPayouts(database)
    .where("commission_payout.id", "=", commissionPayoutId)
    .executeTakeFirst();
  if (!row) throw new ReferralRefusal("commission-payout-missing");
  return toCommissionPayout(row, options.currency);
}
