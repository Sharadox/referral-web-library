import { expect, test } from "vitest";
import {
  isReferralCodeText,
  normalizeReferralCode,
  randomReferralCode,
  suggestReferralCode,
} from "@sharadox/referral-web-library/referral-code-text";

test("a code is written in capitals, whatever the case it is typed in, without spaces around", () => {
  expect(normalizeReferralCode("  ana2027 ")).toBe("ANA2027");
  expect(isReferralCodeText("ANA2027")).toBe(true);
  expect(isReferralCodeText("ana2027")).toBe(true);
  for (const wrong of ["ABC", "A".repeat(21), "ANA-2027", "ANA 2027", "ÁNA2027", ""]) {
    expect(isReferralCodeText(wrong)).toBe(false);
  }
});

test("a suggestion is the name's first word in plain capitals (up to 8), then four digits", () => {
  const sequence =
    (...values: number[]) =>
    () =>
      values.shift() ?? 0;
  expect(suggestReferralCode("Ana Sofia", sequence(0.2, 0.0, 0.2, 0.7))).toBe("ANA2027");
  expect(suggestReferralCode("  joão  ", sequence(0.5, 0.5, 0.5, 0.5))).toBe("JOAO5555");
  expect(suggestReferralCode("Maximiliano", () => 0.999)).toBe("MAXIMILI9999");
  expect(suggestReferralCode("李小龍 ltd", () => 0)).toBe("REF0000");
  expect(suggestReferralCode("O'Neil", () => 0)).toBe("ONEIL0000");
  expect(isReferralCodeText(suggestReferralCode("Ana"))).toBe(true);
});

test("a random code is 8 capitals and digits without look-alikes", () => {
  const code = randomReferralCode();
  expect(code).toMatch(/^[0-9A-HJKMNP-TV-Z]{8}$/);
  expect(randomReferralCode(() => 0)).toBe("00000000");
  expect(randomReferralCode(() => 0.999)).toBe("ZZZZZZZZ");
});
