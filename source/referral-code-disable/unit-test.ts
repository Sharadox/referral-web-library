import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { createReferralCode } from "@sharadox/referral-web-library/referral-code-create";
import { disableReferralCode } from "@sharadox/referral-web-library/referral-code-disable";
import { enableReferralCode } from "@sharadox/referral-web-library/referral-code-enable";
import { TEST_REFERRAL_OPTIONS } from "@sharadox/referral-web-library/test-referral-configuration";
import { createTestReferralDatabase } from "@sharadox/referral-web-library/test-referral-database";
import type { TestReferralDatabase } from "@sharadox/referral-web-library/test-referral-database/type";
import type { ReferralOptions } from "@sharadox/referral-web-library/referral/type";

let memory: TestReferralDatabase;
beforeAll(async () => {
  memory = await createTestReferralDatabase();
});
afterAll(() => memory.close());

test("disables a code once, and enables it again once", async () => {
  const code = await createReferralCode(
    memory.database,
    { referrerPartyId: "0190f0b8-0000-7000-8000-000000000001", code: "PAUSE1" },
    TEST_REFERRAL_OPTIONS,
  );
  const onEvent = vi.fn<NonNullable<ReferralOptions["onEvent"]>>(async () => {});
  const options = { ...TEST_REFERRAL_OPTIONS, onEvent };
  const disabled = await disableReferralCode(memory.database, { referralCodeId: code.id }, options);
  expect(disabled.state).toBe("disabled");
  expect(disabled.disabledAt).toBeInstanceOf(Date);
  await disableReferralCode(memory.database, { referralCodeId: code.id }, options);
  const enabled = await enableReferralCode(memory.database, { referralCodeId: code.id }, options);
  expect([enabled.state, enabled.disabledAt]).toEqual(["active", null]);
  await enableReferralCode(memory.database, { referralCodeId: code.id }, options);
  expect(onEvent.mock.calls.map(([event]) => event)).toEqual([
    { name: "referral-code-disabled", referralCodeId: code.id },
    { name: "referral-code-enabled", referralCodeId: code.id },
  ]);
});
