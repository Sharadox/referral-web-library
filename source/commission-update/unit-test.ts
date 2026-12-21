import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { createMoney } from "@sharadox/money-web-library/money";
import { createReferralCode } from "@sharadox/referral-web-library/referral-code-create";
import { ReferralRefusal } from "@sharadox/referral-web-library/referral-refusal";
import { TEST_REFERRAL_OPTIONS } from "@sharadox/referral-web-library/test-referral-configuration";
import { createTestReferralDatabase } from "@sharadox/referral-web-library/test-referral-database";
import type { TestReferralDatabase } from "@sharadox/referral-web-library/test-referral-database/type";
import { cancelCommission } from "@sharadox/referral-web-library/commission-cancel";
import { createCommission } from "@sharadox/referral-web-library/commission-create";
import { earnCommission } from "@sharadox/referral-web-library/commission-earn";
import { updateCommission } from "@sharadox/referral-web-library/commission-update";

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

test("recomputes a pending commission with its own earning, down to zero and back", async () => {
  const { id } = await code();
  const commission = (await createCommission(
    memory.database,
    { referralCodeId: id, baseAmount: euros(10_000) },
    TEST_REFERRAL_OPTIONS,
  ))!;
  const onEvent = vi.fn(async () => {});
  const options = { ...TEST_REFERRAL_OPTIONS, onEvent };
  const update = (cents: number) =>
    updateCommission(memory.database, { commissionId: commission.id, baseAmount: euros(cents) }, options);
  expect(await update(12_000)).toMatchObject({ baseAmount: euros(12_000), amount: euros(600) });
  expect(await update(9)).toMatchObject({ amount: euros(0) });
  expect(await update(9)).toMatchObject({ amount: euros(0) }); // nothing changed: no event
  expect(await update(20_000)).toMatchObject({ amount: euros(1000) });
  expect(onEvent).toHaveBeenCalledTimes(3);
});

test("an earned or canceled commission stays; a missing one is refused", async () => {
  const { id } = await code();
  const create = async () =>
    (await createCommission(
      memory.database,
      { referralCodeId: id, baseAmount: euros(10_000) },
      TEST_REFERRAL_OPTIONS,
    ))!;
  const earned = await create();
  await earnCommission(memory.database, { commissionId: earned.id }, TEST_REFERRAL_OPTIONS);
  const update = (commissionId: string, cents = 1) =>
    updateCommission(memory.database, { commissionId, baseAmount: euros(cents) }, TEST_REFERRAL_OPTIONS);
  await expect(update(earned.id)).rejects.toThrow(refused("commission-earned"));
  const canceled = await create();
  await cancelCommission(memory.database, { commissionId: canceled.id, reason: "Canceled." }, TEST_REFERRAL_OPTIONS);
  await expect(update(canceled.id)).rejects.toThrow(refused("commission-canceled"));
  await expect(update(MISSING)).rejects.toThrow(refused("commission-missing"));
  await expect(update(earned.id, -1)).rejects.toThrow(refused("amount-invalid"));
});
