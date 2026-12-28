import type { Kysely } from "kysely";
import { databaseErrorCode } from "@sharadox/database-web-library/database-error-code";
import { inTransaction } from "@sharadox/database-web-library/transaction";
import { DEFAULT_REFERRAL_TERMS } from "@sharadox/referral-web-library/referral";
import { lockReferralCode } from "@sharadox/referral-web-library/referral-code-query";
import { checkWays, writeLimits, writeValue, writeWays } from "@sharadox/referral-web-library/referral-code-terms";
import {
  isReferralCodeText,
  normalizeReferralCode,
  randomReferralCode,
  suggestReferralCode,
} from "@sharadox/referral-web-library/referral-code-text";
import { ReferralRefusal } from "@sharadox/referral-web-library/referral-refusal";
import { announce, checkDay } from "@sharadox/referral-web-library/referral-write";
import type { ReferralCodeCreateInput } from "@sharadox/referral-web-library/referral-code-create/type";
import type { ReferralDatabase } from "@sharadox/referral-web-library/referral-database/type";
import type { ReferralCode, ReferralOptions } from "@sharadox/referral-web-library/referral/type";

/** How many suggested codes are tried before giving up on a taken one. */
const ATTEMPTS = 5;

/**
 * Inserts a code with its text, or refuses `code-taken` when another has it (whatever the case). It looks first, so a
 * taken suggestion leaves the transaction usable for the next one; two at once meet the unique key.
 */
async function insertCode(
  transaction: Kysely<ReferralDatabase>,
  referrerPartyId: string,
  code: string,
): Promise<string> {
  const taken = await transaction
    .selectFrom("referral_code")
    .select("id")
    .where((expression) => expression(expression.fn("lower", ["code"]), "=", code.toLowerCase()))
    .executeTakeFirst();
  if (taken) throw new ReferralRefusal("code-taken");
  try {
    const { id } = await transaction
      .insertInto("referral_code")
      .values({ referrer_party_id: referrerPartyId, code })
      .returning("id")
      .executeTakeFirstOrThrow();
    return id;
  } catch (error) {
    if (databaseErrorCode(error) === "23505") throw new ReferralRefusal("code-taken");
    throw error;
  }
}

/**
 * Creates a referrer's code: the code given (refused `code-invalid` unless 4 to 20 letters and digits; stored in
 * capitals), or one suggested from the referrer's `name` (`ANA2027`), or a random one; its ways, discount and earning
 * as given or the company's defaults (zero is a value); and its last day and use limit, when given. Tells the
 * application `referral-code-created` (to send "Your Referral Code"). Refusals: `code-invalid`, `code-taken`,
 * `ways-invalid`, `value-invalid`, `date-invalid`, `use-limit-invalid`.
 *
 * @example
 * const code = await createReferralCode(database, { referrerPartyId, name: "Ana Sofia" }, options); // ANA2027
 */
export async function createReferralCode(
  database: Kysely<ReferralDatabase>,
  input: ReferralCodeCreateInput,
  options: ReferralOptions,
): Promise<ReferralCode> {
  const terms = options.defaults ?? DEFAULT_REFERRAL_TERMS;
  const ways = checkWays(input.ways ?? terms.ways);
  const expiryDate = input.expiryDate ? checkDay(input.expiryDate) : null;
  if (input.code !== undefined && !isReferralCodeText(input.code)) throw new ReferralRefusal("code-invalid");
  return inTransaction(database, async (transaction) => {
    let id: string | undefined;
    if (input.code !== undefined) {
      id = await insertCode(transaction, input.referrerPartyId, normalizeReferralCode(input.code));
    } else {
      for (let attempt = 0; id === undefined; attempt += 1) {
        const code = input.name ? suggestReferralCode(input.name, options.random) : randomReferralCode(options.random);
        try {
          id = await insertCode(transaction, input.referrerPartyId, code);
        } catch (error) {
          if (attempt + 1 >= ATTEMPTS) throw error;
        }
      }
    }
    await writeWays(transaction, id, ways);
    await writeValue(transaction, id, "discount", input.discount ?? terms.discount, options.currency);
    await writeValue(transaction, id, "earning", input.earning ?? terms.earning, options.currency);
    await writeLimits(transaction, id, { expiryDate, useLimit: input.useLimit ?? null });
    await announce(transaction, options, { name: "referral-code-created", referralCodeId: id });
    return lockReferralCode(transaction, id, options);
  });
}
