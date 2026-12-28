import { sql, type Kysely } from "kysely";
import { readPage } from "@sharadox/interface-web-library/page";
import {
  commissionPayoutState,
  selectCommissionPayouts,
  toCommissionPayout,
} from "@sharadox/referral-web-library/commission-payout-query";
import type { Page, PageKey } from "@sharadox/interface-web-library/page/type";
import type { CommissionPayoutListInput } from "@sharadox/referral-web-library/commission-payout-list/type";
import type { ReferralDatabase } from "@sharadox/referral-web-library/referral-database/type";
import type { CommissionPayout, ReferralOptions } from "@sharadox/referral-web-library/referral/type";

/** Newest first (UUIDv7 ids grow with time). */
const ORDER: PageKey[] = [{ expression: sql`commission_payout.id`, direction: "desc", type: "uuid" }];

/**
 * One page of payouts, newest first: a referrer's, of a kind, in a state, at most `limit` (100), after `cursor`. Throws
 * interface-web-library's `PageInputError` for a wrong limit or cursor.
 *
 * @example
 * const unpaid = await listCommissionPayouts(database, { state: "unpaid" }, options);
 */
export async function listCommissionPayouts(
  database: Kysely<ReferralDatabase>,
  { referrerPartyId, kind, state, cursor, limit }: CommissionPayoutListInput,
  options: Pick<ReferralOptions, "currency">,
): Promise<Page<CommissionPayout>> {
  let query = selectCommissionPayouts(database);
  if (referrerPartyId) query = query.where("commission_payout.referrer_party_id", "=", referrerPartyId);
  if (kind) {
    const table = kind === "cash" ? sql.table("commission_payout_cash") : sql.table("commission_payout_credit");
    query = query.where(
      sql<boolean>`exists (select 1 from ${table} k where k.commission_payout_id = commission_payout.id)`,
    );
  }
  if (state) query = query.where(commissionPayoutState, "=", state);
  const page = await readPage(query, ORDER, { cursor, limit });
  return { ...page, items: page.items.map((row) => toCommissionPayout(row, options.currency)) };
}
