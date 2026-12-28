import type { Kysely } from "kysely";
import { inTransaction } from "@sharadox/database-web-library/transaction";
import { lockCommissions } from "@sharadox/referral-web-library/commission-query";
import { REASON_MAXIMUM_LENGTH } from "@sharadox/referral-web-library/referral";
import { ReferralRefusal } from "@sharadox/referral-web-library/referral-refusal";
import { announce, checkText } from "@sharadox/referral-web-library/referral-write";
import type { ReferralDatabase } from "@sharadox/referral-web-library/referral-database/type";
import type { Commission, ReferralOptions } from "@sharadox/referral-web-library/referral/type";

/**
 * Cancels a commission, with why (the work was canceled, or refunded beyond what was earned): pending or earned, it
 * will never be paid. One in a payout is refused: delete the unpaid payout first; a paid one stays paid. Canceling a
 * canceled commission changes nothing. Tells the application `commission-canceled`. Refusals: `reason-invalid`,
 * `commission-missing`, `commission-in-payout`.
 *
 * @example
 * await cancelCommission(database, { commissionId, reason: "The job was canceled." }, options);
 */
export async function cancelCommission(
  database: Kysely<ReferralDatabase>,
  { commissionId, reason }: { commissionId: string; reason: string },
  options: ReferralOptions,
): Promise<Commission> {
  const text = checkText(reason, REASON_MAXIMUM_LENGTH, "reason-invalid");
  return inTransaction(database, async (transaction) => {
    const [commission] = await lockCommissions(transaction, [commissionId], options);
    if (commission!.state === "canceled") return commission!;
    if (commission!.commissionPayoutId) throw new ReferralRefusal("commission-in-payout");
    await transaction
      .insertInto("commission_canceled")
      .values({ commission_id: commissionId, reason_text: text })
      .execute();
    await announce(transaction, options, { name: "commission-canceled", commissionId });
    return (await lockCommissions(transaction, [commissionId], options))[0]!;
  });
}
