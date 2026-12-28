import { expect, test } from "vitest";
import { createMoney } from "@sharadox/money-web-library/money";
import {
  dateFieldWords,
  discountWords,
  earningWords,
  explainReferralRefusal,
  formatDay,
  formatReferralValue,
  numberFieldWords,
  REFERRAL_WORDS,
  say,
  stateWords,
  wayWords,
} from "@sharadox/referral-web-library/referral-words";

test("says every word in both languages, filling placeholders", () => {
  expect(say(REFERRAL_WORDS.code.off, "en", { value: "5%" })).toBe("5% Off");
  expect(say(REFERRAL_WORDS.code.until, "pt")).toBe("Até {day}");
  expect(wayWords("coupon", "pt")).toBe("Escrito como Cupão");
  expect(stateWords("code", "expired", "en")).toBe("Expired");
  expect(stateWords("commission", "in-payout", "pt")).toBe("A Ser Paga");
  expect(stateWords("payout", "unpaid", "en")).toBe("Unpaid");
  expect(formatDay("2027-12-31", "en")).toBe("31 Dec 2027");
  expect(dateFieldWords("en").chooseDate).toBe("Choose a Date");
  expect(numberFieldWords("pt")).toEqual({ decrease: "Diminuir", increase: "Aumentar" });
  for (const group of Object.values(REFERRAL_WORDS)) {
    for (const text of Object.values(group)) expect(Object.keys(text).sort()).toEqual(["en", "pt"]);
  }
});

test("writes values, discounts and earnings, zero included", () => {
  expect(formatReferralValue({ basisPoints: 1250 }, "pt")).toBe("12,5%");
  expect(formatReferralValue({ basisPoints: 500 }, "en")).toBe("5%");
  expect(formatReferralValue({ amount: createMoney(2500, "EUR") }, "en")).toBe("€25.00");
  expect(discountWords({ basisPoints: 500 }, "en")).toBe("5% Off");
  expect(discountWords({ amount: createMoney(0, "EUR") }, "pt")).toBe("Sem Desconto");
  expect(discountWords({ basisPoints: 0 }, "en")).toBe("No Discount");
  expect(earningWords({ amount: createMoney(5000, "EUR") }, "en")).toBe("Earns €50.00");
  expect(earningWords({ basisPoints: 0 }, "pt")).toBe("Não Ganha Nada");
  expect(earningWords({ amount: createMoney(0, "EUR") }, "en")).toBe("Earns Nothing");
});

test("explains a refusal: the application's words first, then the library's, else the reason", () => {
  expect(explainReferralRefusal({ reason: "referral-code-way-refused" }, "en")).toBe("This code can't be typed.");
  expect(
    explainReferralRefusal({ reason: "rate-limited" }, "en", { "rate-limited": { en: "Slow down.", pt: "Devagar." } }),
  ).toBe("Slow down.");
  expect(explainReferralRefusal({ reason: "unknown" }, "pt")).toBe("unknown");
});
