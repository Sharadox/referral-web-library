import type { Kysely } from "kysely";
import { inTransaction } from "@sharadox/database-web-library/transaction";
import { lockCommissionPayout } from "@sharadox/referral-web-library/commission-payout-query";
import { ReferralRefusal } from "@sharadox/referral-web-library/referral-refusal";
import { announce } from "@sharadox/referral-web-library/referral-write";
import type { ReferralDatabase } from "@sharadox/referral-web-library/referral-database/type";
import type { CommissionPayout, ReferralOptions } from "@sharadox/referral-web-library/referral/type";

/**
 * Deletes an unpaid payout (made by mistake): its commissions are earned and free again, and its document row goes
 * (the document's file is the application's to delete: it is in the answer). Tells the application
 * `commission-payout-deleted` first, while the payout is still there to read. Refusals: `commission-payout-missing`,
 * `payout-paid`.
 *
 * @example
 * const deleted = await deleteCommissionPayout(database, { commissionPayoutId }, options);
 * if (deleted.document) await deleteFile(deleted.document.fileId);
 */
export async function deleteCommissionPayout(
  database: Kysely<ReferralDatabase>,
  { commissionPayoutId }: { commissionPayoutId: string },
  options: ReferralOptions,
): Promise<CommissionPayout> {
  return inTransaction(database, async (transaction) => {
    const payout = await lockCommissionPayout(transaction, commissionPayoutId, options);
    if (payout.state === "paid") throw new ReferralRefusal("payout-paid");
    await announce(transaction, options, { name: "commission-payout-deleted", commissionPayoutId });
    await transaction.deleteFrom("commission_payout").where("id", "=", commissionPayoutId).execute();
    return payout;
  });
}
