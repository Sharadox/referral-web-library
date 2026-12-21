import type { Kysely } from "kysely";
import { inTransaction } from "@sharadox/database-web-library/transaction";
import { createMoney } from "@sharadox/money-web-library/money";
import { percentageOf } from "@sharadox/money-web-library/percentage-of";
import { lockCommissions } from "@sharadox/referral-web-library/commission-query";
import { lockCommissionPayout } from "@sharadox/referral-web-library/commission-payout-query";
import { COMMISSION_PAYOUT_KINDS } from "@sharadox/referral-web-library/referral";
import { ReferralRefusal } from "@sharadox/referral-web-library/referral-refusal";
import { announce } from "@sharadox/referral-web-library/referral-write";
import type { CommissionPayoutCreateInput } from "@sharadox/referral-web-library/commission-payout-create/type";
import type { ReferralDatabase } from "@sharadox/referral-web-library/referral-database/type";
import type { CommissionPayout, ReferralOptions } from "@sharadox/referral-web-library/referral/type";

/** The most commissions one payout gathers. */
const MOST = 100;

/**
 * Gathers a referrer's earned commissions into one unpaid payout: in `cash` (the company's withholding rate taken from
 * the total and recorded; paid once the referrer's document is set) or as `credit` (spent on the referrer's own work:
 * the application records it as a payment by credit). Tells the application `commission-payout-created`. Refusals:
 * `commissions-invalid` (none, more than 100, or one twice), `payout-kind-refused` (the company doesn't pay that way),
 * `commission-missing`, `commission-other-referrer`, `commission-canceled`, `commission-in-payout` (also once paid),
 * `commission-not-earned`.
 *
 * @example
 * const payout = await createCommissionPayout(database, { referrerPartyId, commissionIds, kind: "cash" }, options);
 * // 34,19 € with 23% withheld: 7,86 €, 26,33 € net
 */
export async function createCommissionPayout(
  database: Kysely<ReferralDatabase>,
  { referrerPartyId, commissionIds, kind }: CommissionPayoutCreateInput,
  options: ReferralOptions,
): Promise<CommissionPayout> {
  if (
    commissionIds.length === 0 ||
    commissionIds.length > MOST ||
    new Set(commissionIds).size !== commissionIds.length
  ) {
    throw new ReferralRefusal("commissions-invalid");
  }
  if (!(options.payoutKinds ?? COMMISSION_PAYOUT_KINDS).includes(kind)) {
    throw new ReferralRefusal("payout-kind-refused");
  }
  return inTransaction(database, async (transaction) => {
    const commissions = await lockCommissions(transaction, commissionIds, options);
    for (const commission of commissions) {
      if (commission.referrerPartyId !== referrerPartyId) throw new ReferralRefusal("commission-other-referrer");
      if (commission.state === "canceled") throw new ReferralRefusal("commission-canceled");
      if (commission.state === "in-payout" || commission.state === "paid") {
        throw new ReferralRefusal("commission-in-payout");
      }
      if (commission.state !== "earned") throw new ReferralRefusal("commission-not-earned");
    }
    const total = createMoney(
      commissions.reduce((sum, commission) => sum + commission.amount.amount, 0),
      options.currency,
    );
    if (total.amount === 0) throw new ReferralRefusal("commissions-invalid");
    const { id } = await transaction
      .insertInto("commission_payout")
      .values({ referrer_party_id: referrerPartyId, amount: total.amount })
      .returning("id")
      .executeTakeFirstOrThrow();
    if (kind === "cash") {
      const withholding = percentageOf(total, options.withholdingBasisPoints ?? 0);
      await transaction
        .insertInto("commission_payout_cash")
        .values({ commission_payout_id: id, withholding_amount: withholding.amount })
        .execute();
    } else {
      await transaction.insertInto("commission_payout_credit").values({ commission_payout_id: id }).execute();
    }
    await transaction
      .insertInto("commission_payout_line")
      .values(commissionIds.map((commissionId) => ({ commission_payout_id: id, commission_id: commissionId })))
      .execute();
    await announce(transaction, options, { name: "commission-payout-created", commissionPayoutId: id });
    return lockCommissionPayout(transaction, id, options);
  });
}
