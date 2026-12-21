import type { Kysely } from "kysely";
import { databaseErrorCode } from "@sharadox/database-web-library/database-error-code";
import { inTransaction } from "@sharadox/database-web-library/transaction";
import { lockReferralCode } from "@sharadox/referral-web-library/referral-code-query";
import { checkWays, writeLimits, writeValue, writeWays } from "@sharadox/referral-web-library/referral-code-terms";
import { isReferralCodeText, normalizeReferralCode } from "@sharadox/referral-web-library/referral-code-text";
import { ReferralRefusal } from "@sharadox/referral-web-library/referral-refusal";
import { announce, checkDay } from "@sharadox/referral-web-library/referral-write";
import type { ReferralCodeUpdateInput } from "@sharadox/referral-web-library/referral-code-update/type";
import type { ReferralDatabase } from "@sharadox/referral-web-library/referral-database/type";
import type { ReferralCode, ReferralOptions } from "@sharadox/referral-web-library/referral/type";

/**
 * Changes a code: its text, ways, discount, earning, last day or use limit, only what is given. It changes the code for
 * referrals made afterwards: work already referred keeps the discount it was quoted with, and commissions keep the
 * earning they were made with. Tells the application `referral-code-updated`. Refusals: `referral-code-missing`,
 * `code-invalid`, `code-taken`, `ways-invalid`, `value-invalid`, `date-invalid`, `use-limit-invalid`.
 *
 * @example
 * await updateReferralCode(database, { referralCodeId, earning: { amount: createMoney(5000, "EUR") } }, options);
 */
export async function updateReferralCode(
  database: Kysely<ReferralDatabase>,
  { referralCodeId, code, ways, discount, earning, expiryDate, useLimit }: ReferralCodeUpdateInput,
  options: ReferralOptions,
): Promise<ReferralCode> {
  if (code !== undefined && !isReferralCodeText(code)) throw new ReferralRefusal("code-invalid");
  const checkedWays = ways && checkWays(ways);
  const day = expiryDate ? checkDay(expiryDate) : expiryDate;
  return inTransaction(database, async (transaction) => {
    const current = await lockReferralCode(transaction, referralCodeId, options);
    if (code !== undefined && normalizeReferralCode(code) !== current.code) {
      const text = normalizeReferralCode(code);
      const taken = await transaction
        .selectFrom("referral_code")
        .select("id")
        .where("code", "=", text)
        .executeTakeFirst();
      if (taken) throw new ReferralRefusal("code-taken");
      try {
        await transaction.updateTable("referral_code").set({ code: text }).where("id", "=", referralCodeId).execute();
      } catch (error) {
        if (databaseErrorCode(error) === "23505") throw new ReferralRefusal("code-taken");
        throw error;
      }
    }
    if (checkedWays) await writeWays(transaction, referralCodeId, checkedWays);
    if (discount) await writeValue(transaction, referralCodeId, "discount", discount, options.currency);
    if (earning) await writeValue(transaction, referralCodeId, "earning", earning, options.currency);
    await writeLimits(transaction, referralCodeId, { expiryDate: day, useLimit });
    await announce(transaction, options, { name: "referral-code-updated", referralCodeId });
    return lockReferralCode(transaction, referralCodeId, options);
  });
}
