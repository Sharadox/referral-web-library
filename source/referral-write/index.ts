import type { Kysely } from "kysely";
import { createMoney } from "@sharadox/money-web-library/money";
import { zonedParts } from "@sharadox/time-web-library/zoned-time";
import { ReferralRefusal } from "@sharadox/referral-web-library/referral-refusal";
import type { ReferralDatabase } from "@sharadox/referral-web-library/referral-database/type";
import type { ReferralRefusalReason } from "@sharadox/referral-web-library/referral-refusal/type";
import type { Money, ReferralEvent, ReferralOptions } from "@sharadox/referral-web-library/referral/type";

/**
 * Today in the company's time zone (`yyyy-mm-dd`), by the options' clock.
 *
 * @example
 * companyToday({ timeZone: "Europe/Lisbon" }); // "2027-01-05"
 */
export function companyToday(options: Pick<ReferralOptions, "timeZone" | "now">): string {
  return zonedParts((options.now ?? (() => new Date()))(), options.timeZone).date;
}

/**
 * An amount of whole cents, zero or more, in the company's currency. Refuses `amount-invalid` otherwise.
 *
 * @example
 * checkBase(createMoney(68_376, "EUR"), options); // 68376 cents
 */
export function checkBase(money: Money, options: Pick<ReferralOptions, "currency">): Money {
  if (money.currency !== options.currency || !Number.isSafeInteger(money.amount) || money.amount < 0) {
    throw new ReferralRefusal("amount-invalid");
  }
  return createMoney(money.amount, options.currency);
}

/**
 * A real calendar day as `yyyy-mm-dd`. Refuses `date-invalid` otherwise.
 *
 * @example
 * checkDay("2027-02-30"); // throws
 */
export function checkDay(day: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== day) {
    throw new ReferralRefusal("date-invalid");
  }
  return day;
}

/**
 * A text a person typed, trimmed, from 1 to `maximum` characters. Refuses `reason` otherwise.
 *
 * @example
 * checkText(" Refunded. ", 2000, "reason-invalid"); // "Refunded."
 */
export function checkText(text: string, maximum: number, reason: ReferralRefusalReason): string {
  const trimmed = text.trim();
  if (trimmed.length === 0 || trimmed.length > maximum) throw new ReferralRefusal(reason);
  return trimmed;
}

/**
 * Tells the application what happened, in the change's transaction.
 *
 * @example
 * await announce(transaction, options, { name: "commission-earned", commissionId });
 */
export async function announce(
  transaction: Kysely<ReferralDatabase>,
  options: ReferralOptions,
  event: ReferralEvent,
): Promise<void> {
  await options.onEvent?.(event, transaction);
}
