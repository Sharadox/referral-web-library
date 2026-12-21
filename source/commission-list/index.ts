import { sql, type Kysely } from "kysely";
import { readPage } from "@sharadox/interface-web-library/page";
import { commissionState, selectCommissions, toCommission } from "@sharadox/referral-web-library/commission-query";
import type { Page, PageKey } from "@sharadox/interface-web-library/page/type";
import type { CommissionListInput } from "@sharadox/referral-web-library/commission-list/type";
import type { ReferralDatabase } from "@sharadox/referral-web-library/referral-database/type";
import type { Commission, ReferralOptions } from "@sharadox/referral-web-library/referral/type";

/** Newest first (UUIDv7 ids grow with time). */
const ORDER: PageKey[] = [{ expression: sql`commission.id`, direction: "desc", type: "uuid" }];

/**
 * One page of commissions, newest first: a referrer's, a code's, a payout's, some by id (a job's, for the
 * application), in a state, at most `limit` (100), after `cursor`. Throws interface-web-library's `PageInputError` for
 * a wrong limit or cursor.
 *
 * @example
 * const earned = await listCommissions(database, { referrerPartyId, state: "earned" }, options); // ready to pay out
 */
export async function listCommissions(
  database: Kysely<ReferralDatabase>,
  { referrerPartyId, referralCodeId, commissionPayoutId, commissionIds, state, cursor, limit }: CommissionListInput,
  options: Pick<ReferralOptions, "currency">,
): Promise<Page<Commission>> {
  let query = selectCommissions(database);
  if (referrerPartyId) query = query.where("referral_code.referrer_party_id", "=", referrerPartyId);
  if (referralCodeId) query = query.where("commission.referral_code_id", "=", referralCodeId);
  if (commissionPayoutId) {
    query = query.where(
      sql<boolean>`exists (select 1 from commission_payout_line l
        where l.commission_id = commission.id and l.commission_payout_id = ${commissionPayoutId})`,
    );
  }
  if (commissionIds) {
    if (commissionIds.length === 0) return { items: [], nextCursor: null };
    query = query.where("commission.id", "in", commissionIds);
  }
  if (state) query = query.where(commissionState, "=", state);
  const page = await readPage(query, ORDER, { cursor, limit });
  return { ...page, items: page.items.map((row) => toCommission(row, options.currency)) };
}
