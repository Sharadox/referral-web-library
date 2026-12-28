import type { Kysely } from "kysely";
import { inTransaction } from "@sharadox/database-web-library/transaction";
import { lockReferralCode } from "@sharadox/referral-web-library/referral-code-query";
import { announce } from "@sharadox/referral-web-library/referral-write";
import type { ReferralDatabase } from "@sharadox/referral-web-library/referral-database/type";
import type { ReferralCode, ReferralOptions } from "@sharadox/referral-web-library/referral/type";

/**
 * Disables a code: it refers nothing new (typed, it is refused; in a link, ignored), while what it already referred
 * keeps its discount and commission. Disabling a disabled code changes nothing. Tells the application
 * `referral-code-disabled`. Refuses `referral-code-missing`.
 *
 * @example
 * await disableReferralCode(database, { referralCodeId }, options);
 */
export async function disableReferralCode(
  database: Kysely<ReferralDatabase>,
  { referralCodeId }: { referralCodeId: string },
  options: ReferralOptions,
): Promise<ReferralCode> {
  return inTransaction(database, async (transaction) => {
    const code = await lockReferralCode(transaction, referralCodeId, options);
    if (code.disabledAt) return code;
    await transaction.insertInto("referral_code_disabled").values({ referral_code_id: referralCodeId }).execute();
    await announce(transaction, options, { name: "referral-code-disabled", referralCodeId });
    return lockReferralCode(transaction, referralCodeId, options);
  });
}
