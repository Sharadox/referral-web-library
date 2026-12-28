import type { Kysely } from "kysely";
import { inTransaction } from "@sharadox/database-web-library/transaction";
import { lockReferralCode } from "@sharadox/referral-web-library/referral-code-query";
import { announce } from "@sharadox/referral-web-library/referral-write";
import type { ReferralDatabase } from "@sharadox/referral-web-library/referral-database/type";
import type { ReferralCode, ReferralOptions } from "@sharadox/referral-web-library/referral/type";

/**
 * Enables a disabled code again. Enabling an enabled code changes nothing. Tells the application
 * `referral-code-enabled`. Refuses `referral-code-missing`.
 *
 * @example
 * await enableReferralCode(database, { referralCodeId }, options);
 */
export async function enableReferralCode(
  database: Kysely<ReferralDatabase>,
  { referralCodeId }: { referralCodeId: string },
  options: ReferralOptions,
): Promise<ReferralCode> {
  return inTransaction(database, async (transaction) => {
    const code = await lockReferralCode(transaction, referralCodeId, options);
    if (!code.disabledAt) return code;
    await transaction.deleteFrom("referral_code_disabled").where("referral_code_id", "=", referralCodeId).execute();
    await announce(transaction, options, { name: "referral-code-enabled", referralCodeId });
    return lockReferralCode(transaction, referralCodeId, options);
  });
}
