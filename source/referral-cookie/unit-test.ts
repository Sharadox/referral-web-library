import { expect, test } from "vitest";
import {
  deleteReferralCookie,
  readReferralCookie,
  REFERRAL_COOKIE_NAME,
  writeReferralCookie,
} from "@sharadox/referral-web-library/referral-cookie";

test("writes the remembered code for the company's domain, for a number of days, and deletes it", () => {
  expect(REFERRAL_COOKIE_NAME).toBe("referral");
  expect(writeReferralCookie("ana2027", 90, { domain: "luispiresdecor.com" })).toBe(
    "referral=ANA2027; Domain=luispiresdecor.com; Path=/; Max-Age=7776000; SameSite=Lax; Secure",
  );
  expect(writeReferralCookie("RUI1234", 1, { name: "code" })).toBe(
    "code=RUI1234; Path=/; Max-Age=86400; SameSite=Lax; Secure",
  );
  expect(deleteReferralCookie({ domain: "luispiresdecor.com" })).toBe(
    "referral=; Domain=luispiresdecor.com; Path=/; Max-Age=0; SameSite=Lax; Secure",
  );
  expect(() => writeReferralCookie("no", 90)).toThrow("code-invalid");
  expect(() => writeReferralCookie("ANA2027", 0)).toThrow("days");
});

test("reads the remembered code from a Cookie header, only when it is one", () => {
  expect(readReferralCookie("consent=1; referral=ana2027; other=x")).toBe("ANA2027");
  expect(readReferralCookie("code=RUI1234", { name: "code" })).toBe("RUI1234");
  for (const header of [null, undefined, "", "referral=", "referral=%3Cx%3E", "referrals=ANA2027"]) {
    expect(readReferralCookie(header)).toBeNull();
  }
});
