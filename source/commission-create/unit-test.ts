import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { createMoney } from "@sharadox/money-web-library/money";
import { createReferralCode } from "@sharadox/referral-web-library/referral-code-create";
import { ReferralRefusal } from "@sharadox/referral-web-library/referral-refusal";
import { TEST_REFERRAL_OPTIONS } from "@sharadox/referral-web-library/test-referral-configuration";
import { createTestReferralDatabase } from "@sharadox/referral-web-library/test-referral-database";
import type { TestReferralDatabase } from "@sharadox/referral-web-library/test-referral-database/type";
import { createCommission } from "@sharadox/referral-web-library/commission-create";
import { updateReferralCode } from "@sharadox/referral-web-library/referral-code-update";

let memory: TestReferralDatabase;
beforeAll(async () => {
  memory = await createTestReferralDatabase();
});
afterAll(() => memory.close());

const REFERRER = "0190f0b8-0000-7000-8000-000000000001";
const MISSING = "0190f0b8-0000-7000-8000-00000000ffff";
const euros = (cents: number) => createMoney(cents, "EUR");
const refused = (reason: string) => new ReferralRefusal(reason as never);
let codes = 0;
const code = (extra: object = {}) => {
  codes += 1;
  return createReferralCode(
    memory.database,
    { referrerPartyId: REFERRER, code: `CODE${codes}`, ...extra },
    TEST_REFERRAL_OPTIONS,
  );
};

test("makes a pending commission with the code's earning, kept when the code changes, and tells the application", async () => {
  const { id } = await code();
  const onEvent = vi.fn(async () => {});
  const commission = await createCommission(
    memory.database,
    { referralCodeId: id, baseAmount: euros(68_376) },
    { ...TEST_REFERRAL_OPTIONS, onEvent },
  );
  expect(commission).toMatchObject({
    referralCodeId: id,
    referrerPartyId: REFERRER,
    code: "CODE1",
    earning: { basisPoints: 500 },
    baseAmount: euros(68_376),
    amount: euros(3419),
    state: "pending",
    commissionPayoutId: null,
    earnedAt: null,
    canceledAt: null,
    canceledReason: null,
  });
  expect(onEvent).toHaveBeenCalledWith({ name: "commission-created", commissionId: commission!.id }, expect.anything());
  await updateReferralCode(
    memory.database,
    { referralCodeId: id, earning: { amount: euros(1) } },
    TEST_REFERRAL_OPTIONS,
  );
  const fixed = await createCommission(
    memory.database,
    { referralCodeId: id, baseAmount: euros(500) },
    TEST_REFERRAL_OPTIONS,
  );
  expect(fixed).toMatchObject({ earning: { amount: euros(1) }, amount: euros(1) });
});

test("an earning of zero makes no commission; a fixed one is never more than the base", async () => {
  const zero = await code({ earning: { basisPoints: 0 } });
  expect(
    await createCommission(
      memory.database,
      { referralCodeId: zero.id, baseAmount: euros(10_000) },
      TEST_REFERRAL_OPTIONS,
    ),
  ).toBeNull();
  const fixed = await code({ earning: { amount: euros(5000) } });
  const capped = await createCommission(
    memory.database,
    { referralCodeId: fixed.id, baseAmount: euros(3000) },
    TEST_REFERRAL_OPTIONS,
  );
  expect(capped).toMatchObject({ earning: { amount: euros(5000) }, amount: euros(3000) });
});

test("refuses a missing code and a base that isn't one", async () => {
  await expect(
    createCommission(memory.database, { referralCodeId: MISSING, baseAmount: euros(1) }, TEST_REFERRAL_OPTIONS),
  ).rejects.toThrow(refused("referral-code-missing"));
  const { id } = await code();
  await expect(
    createCommission(memory.database, { referralCodeId: id, baseAmount: euros(-1) }, TEST_REFERRAL_OPTIONS),
  ).rejects.toThrow(refused("amount-invalid"));
});
