import { sql, type Kysely } from "kysely";
import { createMoney } from "@sharadox/money-web-library/money";
import type { ReferralDatabase } from "@sharadox/referral-web-library/referral-database/type";
import type { ReferralOptions, ReferrerSummary } from "@sharadox/referral-web-library/referral/type";

/**
 * A referrer's totals: pending, earned (not yet in a payout), in unpaid payouts, and paid (in cash or as credit, and
 * what cash withheld). For "Your Referrals" and the staff's referrer page.
 *
 * @example
 * const { earned, paid } = await readReferrerSummary(database, { referrerPartyId }, options);
 */
export async function readReferrerSummary(
  database: Kysely<ReferralDatabase>,
  { referrerPartyId }: { referrerPartyId: string },
  options: Pick<ReferralOptions, "currency">,
): Promise<ReferrerSummary> {
  const { rows } = await sql<Record<Exclude<keyof ReferrerSummary, "referrerPartyId">, string>>`
    with commission_state as (
      select commission.amount,
        case
          when exists (select 1 from commission_canceled c where c.commission_id = commission.id) then 'canceled'
          when exists (select 1 from commission_payout_line l where l.commission_id = commission.id) then 'payout'
          when exists (select 1 from commission_earned e where e.commission_id = commission.id) then 'earned'
          else 'pending' end as state
      from commission join referral_code on referral_code.id = commission.referral_code_id
      where referral_code.referrer_party_id = ${referrerPartyId}
    ), payout as (
      select commission_payout.amount,
        (select withholding_amount from commission_payout_cash c where c.commission_payout_id = commission_payout.id)
          as withholding,
        exists (select 1 from commission_payout_paid p where p.commission_payout_id = commission_payout.id) as paid
      from commission_payout where commission_payout.referrer_party_id = ${referrerPartyId}
    )
    select
      (select coalesce(sum(amount), 0) from commission_state where state = 'pending') as pending,
      (select coalesce(sum(amount), 0) from commission_state where state = 'earned') as earned,
      (select coalesce(sum(amount), 0) from payout where not paid) as "inPayout",
      (select coalesce(sum(amount), 0) from payout where paid) as paid,
      (select coalesce(sum(amount), 0) from payout where paid and withholding is not null) as "paidInCash",
      (select coalesce(sum(amount), 0) from payout where paid and withholding is null) as "paidAsCredit",
      (select coalesce(sum(withholding), 0) from payout where paid) as withheld`.execute(database);
  const money = (value: string) => createMoney(Number(value), options.currency);
  const row = rows[0]!;
  return {
    referrerPartyId,
    pending: money(row.pending),
    earned: money(row.earned),
    inPayout: money(row.inPayout),
    paid: money(row.paid),
    paidInCash: money(row.paidInCash),
    paidAsCredit: money(row.paidAsCredit),
    withheld: money(row.withheld),
  };
}
