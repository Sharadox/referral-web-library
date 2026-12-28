import type { Kysely } from "kysely";
import { inTransaction } from "@sharadox/database-web-library/transaction";
import { lockReferralCode } from "@sharadox/referral-web-library/referral-code-query";
import { readReferralCode } from "@sharadox/referral-web-library/referral-code-read";
import { ReferralRefusal } from "@sharadox/referral-web-library/referral-refusal";
import type { ReferralCodeCheckInput } from "@sharadox/referral-web-library/referral-code-check/type";
import type { ReferralDatabase } from "@sharadox/referral-web-library/referral-database/type";
import type { ReferralCode, ReferralOptions } from "@sharadox/referral-web-library/referral/type";

/**
 * Whether a code may refer now, as it came, answering the code when it may. Run it in the transaction that records
 * the referral (the platform's `job_referral`): it locks the code, so referrals counted against its use limit wait in
 * line. Refusals: `referral-code-missing`; `referral-code-way-refused` (a link for a code that allows only typing, or
 * a coupon typed for a code that allows only links: "This Code Can't Be Typed"; staff may set any code);
 * `referral-code-disabled`; `referral-code-expired` (its last day was before today in the company's time zone);
 * `referral-code-used-up` (its referrals, counted by `options.countUses`, reached its use limit; without
 * `countUses`, any code with a limit); `referral-code-own` (the client is the referrer).
 *
 * @example
 * const code = await checkReferralCode(transaction, { code: "ana2027", arrival: "coupon", clientPartyId }, options);
 */
export async function checkReferralCode(
  database: Kysely<ReferralDatabase>,
  { code, arrival, clientPartyId }: ReferralCodeCheckInput,
  options: ReferralOptions,
): Promise<ReferralCode> {
  return inTransaction(database, async (transaction) => {
    const { id } = await readReferralCode(transaction, { code }, options);
    const found = await lockReferralCode(transaction, id, options);
    if (arrival !== "manual" && !found.ways.includes(arrival)) throw new ReferralRefusal("referral-code-way-refused");
    if (found.state === "disabled") throw new ReferralRefusal("referral-code-disabled");
    if (found.state === "expired") throw new ReferralRefusal("referral-code-expired");
    if (found.useLimit !== null) {
      const uses = options.countUses ? await options.countUses(transaction, found.id) : Number.POSITIVE_INFINITY;
      if (uses >= found.useLimit) throw new ReferralRefusal("referral-code-used-up");
    }
    if (clientPartyId !== undefined && clientPartyId === found.referrerPartyId) {
      throw new ReferralRefusal("referral-code-own");
    }
    return found;
  });
}
