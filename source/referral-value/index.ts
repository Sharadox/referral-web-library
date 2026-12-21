import { createMoney } from "@sharadox/money-web-library/money";
import { percentageOf } from "@sharadox/money-web-library/percentage-of";
import { ReferralRefusal } from "@sharadox/referral-web-library/referral-refusal";
import type { Money, ReferralValue } from "@sharadox/referral-web-library/referral/type";

/**
 * Whether a value is a percentage (else a fixed amount).
 *
 * @example
 * isPercentage({ basisPoints: 500 }); // true
 */
export function isPercentage(value: ReferralValue): value is { basisPoints: number } {
  return "basisPoints" in value;
}

/**
 * A value checked: a percentage of 0 to 10,000 basis points (whole), or an amount of whole minor units, zero or more,
 * in the company's currency. Refuses `value-invalid` otherwise.
 *
 * @example
 * checkReferralValue({ basisPoints: 500 }, "EUR"); // { basisPoints: 500 }
 */
export function checkReferralValue(value: ReferralValue, currency: string): ReferralValue {
  if (isPercentage(value)) {
    const { basisPoints } = value;
    if (!Number.isInteger(basisPoints) || basisPoints < 0 || basisPoints > 10_000) {
      throw new ReferralRefusal("value-invalid");
    }
    return { basisPoints };
  }
  const { amount } = value;
  if (amount.currency !== currency || !Number.isSafeInteger(amount.amount) || amount.amount < 0) {
    throw new ReferralRefusal("value-invalid");
  }
  return { amount: createMoney(amount.amount, currency) };
}

/** A value applied to an amount: its percentage (half up), or the fixed amount, never more than the amount. */
function take(value: ReferralValue, from: Money): Money {
  const checked = checkReferralValue(value, from.currency);
  if (isPercentage(checked)) return percentageOf(from, checked.basisPoints);
  return createMoney(Math.min(checked.amount.amount, from.amount), from.currency);
}

/**
 * What the arriving client gets off a total (the work's total after its other discounts, as the client sees it): a
 * percentage of it, rounded half up to the cent, or the fixed amount, never more than the total (it never goes below
 * zero). Zero takes nothing off.
 *
 * @example
 * calculateReferralDiscount({ basisPoints: 500 }, createMoney(88_531, "EUR")); // 44,27 €
 */
export function calculateReferralDiscount(discount: ReferralValue, total: Money): Money {
  return take(discount, total);
}

/**
 * What the referrer earns on one referral, from its base (the work's total after every discount, the referral's
 * included, without tax): a percentage of it, rounded half up to the cent, or the fixed amount once, never more than
 * the base. Zero earns nothing (and makes no commission).
 *
 * @example
 * calculateCommissionAmount({ amount: createMoney(5000, "EUR") }, createMoney(3000, "EUR")); // 30,00 €
 */
export function calculateCommissionAmount(earning: ReferralValue, base: Money): Money {
  return take(earning, base);
}
