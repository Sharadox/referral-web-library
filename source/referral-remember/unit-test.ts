// @vitest-environment happy-dom
import { afterEach, expect, test } from "vitest";
import { saveConsent } from "@sharadox/consent-web-library/consent";
import {
  forgetReferralCode,
  readRememberedReferralCode,
  rememberReferralCode,
} from "@sharadox/referral-web-library/referral-remember";
import type { ConsentConfiguration } from "@sharadox/consent-web-library/consent/type";

const configuration: ConsentConfiguration = {
  storageKey: "consent",
  version: 1,
  categories: [{ key: "required", required: true }, { key: "preferences" }],
};
const options = { consent: { configuration, category: "preferences" }, days: 90 };

afterEach(() => {
  localStorage.clear();
  forgetReferralCode();
});

test("remembers a code only with consent, and forgets it", () => {
  expect(rememberReferralCode("ana2027", options)).toBe(false);
  expect(readRememberedReferralCode()).toBeNull();
  saveConsent(configuration, { preferences: true });
  expect(rememberReferralCode("ana2027", options)).toBe(true);
  expect(readRememberedReferralCode()).toBe("ANA2027");
  forgetReferralCode();
  expect(readRememberedReferralCode()).toBeNull();
});

test("a code in a required category needs no answer", () => {
  expect(rememberReferralCode("RUI1234", { ...options, consent: { configuration, category: "required" } })).toBe(true);
  expect(readRememberedReferralCode()).toBe("RUI1234");
});
