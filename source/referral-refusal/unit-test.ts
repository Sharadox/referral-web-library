import { expect, test } from "vitest";
import { isReferralRefusal, ReferralRefusal } from "@sharadox/referral-web-library/referral-refusal";

test("a refusal carries its reason", () => {
  const refusal = new ReferralRefusal("referral-code-expired");
  expect([refusal.name, refusal.message, refusal.reason]).toEqual([
    "ReferralRefusal",
    "referral-code-expired",
    "referral-code-expired",
  ]);
  expect(isReferralRefusal(refusal)).toBe(true);
  expect(isReferralRefusal(new Error("referral-code-expired"))).toBe(false);
});
