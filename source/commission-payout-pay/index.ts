import type { Kysely } from "kysely";
import { inTransaction } from "@sharadox/database-web-library/transaction";
import { lockCommissionPayout } from "@sharadox/referral-web-library/commission-payout-query";
import { ReferralRefusal } from "@sharadox/referral-web-library/referral-refusal";
import { announce } from "@sharadox/referral-web-library/referral-write";
import type { ReferralDatabase } from "@sharadox/referral-web-library/referral-database/type";
import type { CommissionPayout, ReferralOptions } from "@sharadox/referral-web-library/referral/type";

/**
 * Marks a payout paid: the cash net of withholding was transferred (it needs the referrer's document first), or the
 * credit is now the referrer's to spend. From then on it never changes. Tells the application
 * `commission-payout-paid` (to send "Commission Paid", and, for credit, to make the credit spendable). Refusals:
 * `commission-payout-missing`, `payout-paid`, `payout-document-missing`.
 *
 * @example
 * await payCommissionPayout(database, { commissionPayoutId }, options);
 */
export async function payCommissionPayout(
  database: Kysely<ReferralDatabase>,
  { commissionPayoutId }: { commissionPayoutId: string },
  options: ReferralOptions,
): Promise<CommissionPayout> {
  return inTransaction(database, async (transaction) => {
    const payout = await lockCommissionPayout(transaction, commissionPayoutId, options);
    if (payout.state === "paid") throw new ReferralRefusal("payout-paid");
    if (payout.kind.type === "cash" && !payout.document) throw new ReferralRefusal("payout-document-missing");
    await transaction
      .insertInto("commission_payout_paid")
      .values({ commission_payout_id: commissionPayoutId })
      .execute();
    await announce(transaction, options, { name: "commission-payout-paid", commissionPayoutId });
    return lockCommissionPayout(transaction, commissionPayoutId, options);
  });
}
