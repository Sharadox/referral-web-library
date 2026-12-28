import { afterAll, beforeAll, expect, test } from "vitest";
import { createReferralCode } from "@sharadox/referral-web-library/referral-code-create";
import { checkReferralCode } from "@sharadox/referral-web-library/referral-code-check";
import { disableReferralCode } from "@sharadox/referral-web-library/referral-code-disable";
import { ReferralRefusal } from "@sharadox/referral-web-library/referral-refusal";
import { TEST_REFERRAL_OPTIONS } from "@sharadox/referral-web-library/test-referral-configuration";
import { createTestReferralDatabase } from "@sharadox/referral-web-library/test-referral-database";
import type { TestReferralDatabase } from "@sharadox/referral-web-library/test-referral-database/type";
import type { ReferralOptions } from "@sharadox/referral-web-library/referral/type";

let memory: TestReferralDatabase;
beforeAll(async () => {
  memory = await createTestReferralDatabase();
});
afterAll(() => memory.close());

const REFERRER = "0190f0b8-0000-7000-8000-000000000001";
const CLIENT = "0190f0b8-0000-7000-8000-000000000002";
const refused = (reason: string) => new ReferralRefusal(reason as never);
const create = (code: string, extra: object = {}) =>
  createReferralCode(memory.database, { referrerPartyId: REFERRER, code, ...extra }, TEST_REFERRAL_OPTIONS);
const check = (code: string, arrival: "link" | "coupon" | "manual", options: ReferralOptions = TEST_REFERRAL_OPTIONS) =>
  checkReferralCode(memory.database, { code, arrival, clientPartyId: CLIENT }, options);

test("a code may refer by the ways it allows; staff may set any code", async () => {
  const both = await create("BOTH1");
  expect((await check("both1", "link")).id).toBe(both.id);
  expect((await check("BOTH1", "coupon")).id).toBe(both.id);
  await create("LINK1", { ways: ["link"] });
  await expect(check("LINK1", "coupon")).rejects.toThrow(refused("referral-code-way-refused"));
  await create("TYPED1", { ways: ["coupon"] });
  await expect(check("TYPED1", "link")).rejects.toThrow(refused("referral-code-way-refused"));
  expect((await check("TYPED1", "manual")).code).toBe("TYPED1");
  await expect(check("NOPE1", "coupon")).rejects.toThrow(refused("referral-code-missing"));
});

test("a disabled, expired or used-up code refers nothing, nor does the client's own", async () => {
  const off = await create("OFF1");
  await disableReferralCode(memory.database, { referralCodeId: off.id }, TEST_REFERRAL_OPTIONS);
  await expect(check("OFF1", "manual")).rejects.toThrow(refused("referral-code-disabled"));
  await create("LAST1", { expiryDate: "2027-01-05" });
  expect((await check("LAST1", "coupon")).code).toBe("LAST1"); // its last day is today
  await create("PAST1", { expiryDate: "2027-01-04" });
  await expect(check("PAST1", "coupon")).rejects.toThrow(refused("referral-code-expired"));
  await create("LIMIT1", { useLimit: 2 });
  expect((await check("LIMIT1", "coupon", TEST_REFERRAL_OPTIONS)).code).toBe("LIMIT1"); // the test count: none yet
  expect((await check("LIMIT1", "coupon", { ...TEST_REFERRAL_OPTIONS, countUses: async () => 1 })).code).toBe("LIMIT1");
  await expect(check("LIMIT1", "coupon", { ...TEST_REFERRAL_OPTIONS, countUses: async () => 2 })).rejects.toThrow(
    refused("referral-code-used-up"),
  );
  const uncounted = { ...TEST_REFERRAL_OPTIONS, countUses: undefined };
  await expect(check("LIMIT1", "coupon", uncounted)).rejects.toThrow(refused("referral-code-used-up"));
  expect(await check("BOTH2", "coupon").catch(() => null)).toBeNull();
  await create("SELF1");
  await expect(
    checkReferralCode(
      memory.database,
      { code: "SELF1", arrival: "coupon", clientPartyId: REFERRER },
      TEST_REFERRAL_OPTIONS,
    ),
  ).rejects.toThrow(refused("referral-code-own"));
  expect(
    (await checkReferralCode(memory.database, { code: "SELF1", arrival: "coupon" }, TEST_REFERRAL_OPTIONS)).code,
  ).toBe("SELF1");
});
