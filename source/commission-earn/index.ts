import type { Kysely } from "kysely";
import { inTransaction } from "@sharadox/database-web-library/transaction";
import { lockCommissions } from "@sharadox/referral-web-library/commission-query";
import { ReferralRefusal } from "@sharadox/referral-web-library/referral-refusal";
import { announce } from "@sharadox/referral-web-library/referral-write";
import type { ReferralDatabase } from "@sharadox/referral-web-library/referral-database/type";
import type { Commission, ReferralOptions } from "@sharadox/referral-web-library/referral/type";

/**
 * Earns a pending commission: the work reached the company's moment (paid in full, or delivered). Its amount is then
 * fixed and it may be paid out. Earning an earned commission changes nothing (a webhook may come twice). Tells the
 * application `commission-earned` (to send "You Earned a Commission"). Refusals: `commission-missing`,
 * `commission-canceled`.
 *
 * @example
 * await earnCommission(transaction, { commissionId }, options);
 */
export async function earnCommission(
  database: Kysely<ReferralDatabase>,
  { commissionId }: { commissionId: string },
  options: ReferralOptions,
): Promise<Commission> {
  return inTransaction(database, async (transaction) => {
    const [commission] = await lockCommissions(transaction, [commissionId], options);
    if (commission!.state === "canceled") throw new ReferralRefusal("commission-canceled");
    if (commission!.state !== "pending") return commission!;
    await transaction.insertInto("commission_earned").values({ commission_id: commissionId }).execute();
    await announce(transaction, options, { name: "commission-earned", commissionId });
    return (await lockCommissions(transaction, [commissionId], options))[0]!;
  });
}
