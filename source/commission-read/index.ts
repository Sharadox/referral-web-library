import type { Kysely } from "kysely";
import { readCommissionsById } from "@sharadox/referral-web-library/commission-query";
import { ReferralRefusal } from "@sharadox/referral-web-library/referral-refusal";
import type { ReferralDatabase } from "@sharadox/referral-web-library/referral-database/type";
import type { Commission, ReferralOptions } from "@sharadox/referral-web-library/referral/type";

/**
 * Reads one commission. Refuses `commission-missing`.
 *
 * @example
 * const commission = await readCommission(database, { commissionId }, options);
 */
export async function readCommission(
  database: Kysely<ReferralDatabase>,
  { commissionId }: { commissionId: string },
  options: Pick<ReferralOptions, "currency">,
): Promise<Commission> {
  const [commission] = await readCommissionsById(database, [commissionId], options);
  if (!commission) throw new ReferralRefusal("commission-missing");
  return commission;
}
