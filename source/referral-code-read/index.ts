import type { Kysely } from "kysely";
import { selectReferralCodes, toReferralCode } from "@sharadox/referral-web-library/referral-code-query";
import { isReferralCodeText, normalizeReferralCode } from "@sharadox/referral-web-library/referral-code-text";
import { ReferralRefusal } from "@sharadox/referral-web-library/referral-refusal";
import { companyToday } from "@sharadox/referral-web-library/referral-write";
import type { ReferralDatabase } from "@sharadox/referral-web-library/referral-database/type";
import type { ReferralCode, ReferralOptions } from "@sharadox/referral-web-library/referral/type";

/**
 * Reads one code, by its id or by its text (whatever the case it is typed in). Refuses `referral-code-missing`.
 *
 * @example
 * const code = await readReferralCode(database, { code: "ana2027" }, options);
 */
export async function readReferralCode(
  database: Kysely<ReferralDatabase>,
  input: { referralCodeId: string } | { code: string },
  options: ReferralOptions,
): Promise<ReferralCode> {
  let query = selectReferralCodes(database, companyToday(options));
  if ("referralCodeId" in input) query = query.where("referral_code.id", "=", input.referralCodeId);
  else {
    if (!isReferralCodeText(input.code)) throw new ReferralRefusal("referral-code-missing");
    query = query.where("referral_code.code", "=", normalizeReferralCode(input.code));
  }
  const row = await query.executeTakeFirst();
  if (!row) throw new ReferralRefusal("referral-code-missing");
  return toReferralCode(row, options.currency);
}
