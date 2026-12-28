import { afterAll, beforeAll, expect, test } from "vitest";
import { createMoney } from "@sharadox/money-web-library/money";
import { createReferralCode } from "@sharadox/referral-web-library/referral-code-create";
import { readReferralCodesById } from "@sharadox/referral-web-library/referral-code-query";
import { readReferralCode } from "@sharadox/referral-web-library/referral-code-read";
import { ReferralRefusal } from "@sharadox/referral-web-library/referral-refusal";
import { TEST_REFERRAL_OPTIONS } from "@sharadox/referral-web-library/test-referral-configuration";
import { createTestReferralDatabase } from "@sharadox/referral-web-library/test-referral-database";
import type { TestReferralDatabase } from "@sharadox/referral-web-library/test-referral-database/type";

let memory: TestReferralDatabase;
beforeAll(async () => {
  memory = await createTestReferralDatabase();
});
afterAll(() => memory.close());

test("reads a code by id or by its text in any case, and refuses what isn't there", async () => {
  const code = await createReferralCode(
    memory.database,
    {
      referrerPartyId: "0190f0b8-0000-7000-8000-000000000001",
      code: "LUIS77",
      discount: { amount: createMoney(1500, "EUR") },
    },
    TEST_REFERRAL_OPTIONS,
  );
  expect(await readReferralCode(memory.database, { referralCodeId: code.id }, TEST_REFERRAL_OPTIONS)).toEqual(code);
  expect(await readReferralCode(memory.database, { code: " luis77" }, TEST_REFERRAL_OPTIONS)).toEqual(code);
  for (const input of [
    { code: "NONE00" },
    { code: "no" },
    { referralCodeId: "0190f0b8-0000-7000-8000-00000000ffff" },
  ]) {
    await expect(readReferralCode(memory.database, input, TEST_REFERRAL_OPTIONS)).rejects.toThrow(
      new ReferralRefusal("referral-code-missing"),
    );
  }
  expect(await readReferralCodesById(memory.database, [], TEST_REFERRAL_OPTIONS)).toEqual([]);
  expect(
    await readReferralCodesById(memory.database, ["0190f0b8-0000-7000-8000-00000000dead"], TEST_REFERRAL_OPTIONS),
  ).toEqual([]); // one no longer there is left out
});
