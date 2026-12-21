import { expect, test } from "vitest";
import { createMoney } from "@sharadox/money-web-library/money";
import { ReferralRefusal } from "@sharadox/referral-web-library/referral-refusal";
import { checkBase, checkDay, checkText, companyToday } from "@sharadox/referral-web-library/referral-write";

test("today is the company's day", () => {
  expect(companyToday({ timeZone: "Europe/Lisbon", now: () => new Date("2026-12-31T23:30:00Z") })).toBe("2026-12-31");
  expect(companyToday({ timeZone: "Asia/Singapore", now: () => new Date("2026-12-31T23:30:00Z") })).toBe("2027-01-01");
  expect(companyToday({ timeZone: "UTC" })).toMatch(/^\d{4}-\d{2}-\d{2}$/);
});

test("a base is whole cents of zero or more in the company's currency", () => {
  expect(checkBase(createMoney(0, "EUR"), { currency: "EUR" })).toEqual(createMoney(0, "EUR"));
  for (const wrong of [createMoney(-1, "EUR"), createMoney(1, "USD"), { amount: 1.5, currency: "EUR" }]) {
    expect(() => checkBase(wrong, { currency: "EUR" })).toThrow(new ReferralRefusal("amount-invalid"));
  }
});

test("a day is real, a text typed is trimmed and within its length", () => {
  expect(checkDay("2027-02-28")).toBe("2027-02-28");
  for (const wrong of ["2027-02-30", "2027-2-1", "tomorrow"]) expect(() => checkDay(wrong)).toThrow("date-invalid");
  expect(checkText(" Refunded. ", 20, "reason-invalid")).toBe("Refunded.");
  expect(() => checkText("  ", 20, "reason-invalid")).toThrow("reason-invalid");
  expect(() => checkText("x".repeat(21), 20, "reason-invalid")).toThrow("reason-invalid");
});
