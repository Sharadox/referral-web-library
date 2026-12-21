import { expect, test } from "vitest";
import { createMoney } from "@sharadox/money-web-library/money";
import {
  calculateCommissionAmount,
  calculateReferralDiscount,
  checkReferralValue,
  isPercentage,
} from "@sharadox/referral-web-library/referral-value";
import { ReferralRefusal } from "@sharadox/referral-web-library/referral-refusal";

const euros = (cents: number) => createMoney(cents, "EUR");

test.each([
  // discount, total, what the client gets off
  [{ basisPoints: 500 }, 88_531, 4427], // 5% of 885,31 € is 44,2655 €: half up to 44,27 €
  [{ basisPoints: 0 }, 88_531, 0], // zero is a value: nothing off
  [{ basisPoints: 10_000 }, 12_345, 12_345],
  [{ basisPoints: 333 }, 1, 0], // a cent's 3.33% rounds to nothing
  [{ amount: euros(2500) }, 88_531, 2500],
  [{ amount: euros(2500) }, 1000, 1000], // never below zero: at most the total
  [{ amount: euros(0) }, 1000, 0],
  [{ basisPoints: 500 }, 0, 0],
])("the client's discount %o on %i cents is %i cents", (discount, total, expected) => {
  expect(calculateReferralDiscount(discount, euros(total))).toEqual(euros(expected));
});

test.each([
  // earning, base without tax, what the referrer earns
  [{ basisPoints: 500 }, 68_376, 3419], // 5% of 683,76 € is 34,188 €: 34,19 €
  [{ basisPoints: 0 }, 68_376, 0],
  [{ basisPoints: 1250 }, 10_000, 1250],
  [{ amount: euros(5000) }, 68_376, 5000], // fixed: once per referral
  [{ amount: euros(5000) }, 3000, 3000], // never more than the base
  [{ amount: euros(0) }, 3000, 0],
])("the earning %o on a base of %i cents is %i cents", (earning, base, expected) => {
  expect(calculateCommissionAmount(earning, euros(base))).toEqual(euros(expected));
});

test("tells a percentage from an amount", () => {
  expect(isPercentage({ basisPoints: 5 })).toBe(true);
  expect(isPercentage({ amount: euros(5) })).toBe(false);
});

test("checks a value: 0–10,000 basis points, or whole cents of zero or more in the currency", () => {
  expect(checkReferralValue({ basisPoints: 0 }, "EUR")).toEqual({ basisPoints: 0 });
  expect(checkReferralValue({ basisPoints: 10_000 }, "EUR")).toEqual({ basisPoints: 10_000 });
  expect(checkReferralValue({ amount: euros(0) }, "EUR")).toEqual({ amount: euros(0) });
  const refused = [
    { basisPoints: -1 },
    { basisPoints: 10_001 },
    { basisPoints: 2.5 },
    { amount: euros(-1) },
    { amount: { amount: 1.5, currency: "EUR" } },
    { amount: createMoney(100, "USD") },
  ];
  for (const value of refused) {
    expect(() => checkReferralValue(value, "EUR")).toThrow(new ReferralRefusal("value-invalid"));
  }
  expect(() => calculateReferralDiscount({ amount: createMoney(100, "USD") }, euros(100))).toThrow();
});
