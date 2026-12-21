import { expect, test } from "vitest";
import { readReferralCodeFromAddress, writeReferralAddress } from "@sharadox/referral-web-library/referral-link";

test("reads a code from an address's parameter, in capitals, and ignores what isn't one", () => {
  expect(readReferralCodeFromAddress("https://luispiresdecor.com/pt?referral=ana2027")).toBe("ANA2027");
  expect(readReferralCodeFromAddress(new URL("https://example.com/?ref=RUI1234&x=1"), "ref")).toBe("RUI1234");
  for (const address of [
    "https://example.com/",
    "https://example.com/?referral=",
    "https://example.com/?referral=no",
    "https://example.com/?referral=%3Cscript%3E",
    "not an address",
  ]) {
    expect(readReferralCodeFromAddress(address)).toBeNull();
  }
});

test("writes a code into an address, replacing the one it carried", () => {
  expect(writeReferralAddress("https://luispiresdecor.com/pt", "ana2027")).toBe(
    "https://luispiresdecor.com/pt?referral=ANA2027",
  );
  expect(writeReferralAddress("https://example.com/?ref=OLD1&x=1", "NEW2", "ref")).toBe(
    "https://example.com/?ref=NEW2&x=1",
  );
});
