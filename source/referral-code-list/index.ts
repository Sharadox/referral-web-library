import { sql, type Kysely } from "kysely";
import { readPage } from "@sharadox/interface-web-library/page";
import {
  referralCodeState,
  selectReferralCodes,
  toReferralCode,
} from "@sharadox/referral-web-library/referral-code-query";
import { companyToday } from "@sharadox/referral-web-library/referral-write";
import type { Page, PageKey } from "@sharadox/interface-web-library/page/type";
import type { ReferralCodeListInput } from "@sharadox/referral-web-library/referral-code-list/type";
import type { ReferralDatabase } from "@sharadox/referral-web-library/referral-database/type";
import type { ReferralCode, ReferralOptions } from "@sharadox/referral-web-library/referral/type";

/** Newest first (UUIDv7 ids grow with time). */
const ORDER: PageKey[] = [{ expression: sql`referral_code.id`, direction: "desc", type: "uuid" }];

/**
 * One page of codes, newest first: a referrer's, some by id, in a state, at most `limit` (100), after `cursor`. Throws
 * interface-web-library's `PageInputError` for a wrong limit or cursor.
 *
 * @example
 * const page = await listReferralCodes(database, { referrerPartyId, state: "active" }, options);
 */
export async function listReferralCodes(
  database: Kysely<ReferralDatabase>,
  { referrerPartyId, referralCodeIds, state, cursor, limit }: ReferralCodeListInput,
  options: ReferralOptions,
): Promise<Page<ReferralCode>> {
  const today = companyToday(options);
  let query = selectReferralCodes(database, today);
  if (referrerPartyId) query = query.where("referral_code.referrer_party_id", "=", referrerPartyId);
  if (referralCodeIds) {
    if (referralCodeIds.length === 0) return { items: [], nextCursor: null };
    query = query.where("referral_code.id", "in", referralCodeIds);
  }
  if (state) query = query.where(referralCodeState(today), "=", state);
  const page = await readPage(query, ORDER, { cursor, limit });
  return { ...page, items: page.items.map((row) => toReferralCode(row, options.currency)) };
}
