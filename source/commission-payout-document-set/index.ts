import type { Kysely } from "kysely";
import { inTransaction } from "@sharadox/database-web-library/transaction";
import { lockCommissionPayout } from "@sharadox/referral-web-library/commission-payout-query";
import { DOCUMENT_NUMBER_MAXIMUM_LENGTH } from "@sharadox/referral-web-library/referral";
import { ReferralRefusal } from "@sharadox/referral-web-library/referral-refusal";
import { announce, checkText } from "@sharadox/referral-web-library/referral-write";
import type { CommissionPayoutDocumentSetInput } from "@sharadox/referral-web-library/commission-payout-document-set/type";
import type { ReferralDatabase } from "@sharadox/referral-web-library/referral-database/type";
import type { CommissionPayout, ReferralOptions } from "@sharadox/referral-web-library/referral/type";

/**
 * Sets (or replaces) the referrer's document on an unpaid payout: its number and its file. Cash needs it before it is
 * paid; credit may carry one too. When a document is replaced, deleting the old file is the application's work: read
 * the payout first for the old file's id (the database keeps a file while a payout names it). Tells the application
 * `commission-payout-document-set`. Refusals: `document-number-invalid`, `commission-payout-missing`, `payout-paid`.
 *
 * @example
 * await setCommissionPayoutDocument(database, { commissionPayoutId, documentNumber: "FR ATSIRE01FR/12", fileId }, options);
 */
export async function setCommissionPayoutDocument(
  database: Kysely<ReferralDatabase>,
  { commissionPayoutId, documentNumber, fileId }: CommissionPayoutDocumentSetInput,
  options: ReferralOptions,
): Promise<CommissionPayout> {
  const number = checkText(documentNumber, DOCUMENT_NUMBER_MAXIMUM_LENGTH, "document-number-invalid");
  return inTransaction(database, async (transaction) => {
    const payout = await lockCommissionPayout(transaction, commissionPayoutId, options);
    if (payout.state === "paid") throw new ReferralRefusal("payout-paid");
    await transaction
      .insertInto("commission_payout_document")
      .values({ commission_payout_id: commissionPayoutId, document_number: number, file_id: fileId })
      .onConflict((conflict) =>
        conflict.column("commission_payout_id").doUpdateSet({ document_number: number, file_id: fileId }),
      )
      .execute();
    await announce(transaction, options, { name: "commission-payout-document-set", commissionPayoutId });
    return lockCommissionPayout(transaction, commissionPayoutId, options);
  });
}
