import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { createMoney } from "@sharadox/money-web-library/money";
import { createReferralCode } from "@sharadox/referral-web-library/referral-code-create";
import { ReferralRefusal } from "@sharadox/referral-web-library/referral-refusal";
import { TEST_REFERRAL_OPTIONS } from "@sharadox/referral-web-library/test-referral-configuration";
import { createTestReferralDatabase } from "@sharadox/referral-web-library/test-referral-database";
import type { TestReferralDatabase } from "@sharadox/referral-web-library/test-referral-database/type";
import { adjustCommission } from "@sharadox/referral-web-library/commission-adjust";
import { cancelCommission } from "@sharadox/referral-web-library/commission-cancel";
import { createCommission } from "@sharadox/referral-web-library/commission-create";
import { earnCommission } from "@sharadox/referral-web-library/commission-earn";
import { createCommissionPayout } from "@sharadox/referral-web-library/commission-payout-create";
import { payCommissionPayout } from "@sharadox/referral-web-library/commission-payout-pay";
import { createReferralOperations } from "@sharadox/referral-web-library/referral-operation";

let memory: TestReferralDatabase;
beforeAll(async () => {
  memory = await createTestReferralDatabase();
});
afterAll(() => memory.close());

const REFERRER = "0190f0b8-0000-7000-8000-000000000002";
const MISSING = "0190f0b8-0000-7000-8000-00000000ffff";
const euros = (cents: number) => createMoney(cents, "EUR");
const refused = (reason: string) => new ReferralRefusal(reason as never);
let codes = 0;
const commission = async () => {
  codes += 1;
  const { id } = await createReferralCode(
    memory.database,
    { referrerPartyId: REFERRER, code: `ADJUST${codes}` },
    TEST_REFERRAL_OPTIONS,
  );
  return (await createCommission(
    memory.database,
    { referralCodeId: id, baseAmount: euros(10_000) },
    TEST_REFERRAL_OPTIONS,
  ))!;
};

test("adjusts an earned commission to a smaller base after a refund, as it would a pending one", async () => {
  const onEvent = vi.fn(async () => {});
  const options = { ...TEST_REFERRAL_OPTIONS, onEvent };
  const pending = await commission();
  expect(
    await adjustCommission(memory.database, { commissionId: pending.id, baseAmount: euros(8_000) }, options),
  ).toMatchObject({ state: "pending", baseAmount: euros(8_000), amount: euros(400) });
  const earned = await commission();
  await earnCommission(memory.database, { commissionId: earned.id }, TEST_REFERRAL_OPTIONS);
  const adjust = (cents: number) =>
    adjustCommission(memory.database, { commissionId: earned.id, baseAmount: euros(cents) }, options);
  expect(await adjust(6_000)).toMatchObject({ state: "earned", baseAmount: euros(6_000), amount: euros(300) });
  expect(await adjust(6_000)).toMatchObject({ amount: euros(300) }); // nothing changed: no event
  expect(await adjust(0)).toMatchObject({ state: "earned", amount: euros(0) });
  expect(onEvent).toHaveBeenCalledTimes(3);
  expect(onEvent).toHaveBeenLastCalledWith({ name: "commission-updated", commissionId: earned.id }, expect.anything());
});

test("a commission in a payout, paid or canceled stays; a missing one or a wrong base is refused", async () => {
  const earned = await commission();
  await earnCommission(memory.database, { commissionId: earned.id }, TEST_REFERRAL_OPTIONS);
  const payout = await createCommissionPayout(
    memory.database,
    { referrerPartyId: REFERRER, commissionIds: [earned.id], kind: "credit" },
    TEST_REFERRAL_OPTIONS,
  );
  const adjust = (commissionId: string, cents = 1) =>
    adjustCommission(memory.database, { commissionId, baseAmount: euros(cents) }, TEST_REFERRAL_OPTIONS);
  await expect(adjust(earned.id)).rejects.toThrow(refused("commission-in-payout"));
  await payCommissionPayout(memory.database, { commissionPayoutId: payout.id }, TEST_REFERRAL_OPTIONS);
  await expect(adjust(earned.id)).rejects.toThrow(refused("payout-paid"));
  const canceled = await commission();
  await cancelCommission(memory.database, { commissionId: canceled.id, reason: "Canceled." }, TEST_REFERRAL_OPTIONS);
  await expect(adjust(canceled.id)).rejects.toThrow(refused("commission-canceled"));
  await expect(adjust(MISSING)).rejects.toThrow(refused("commission-missing"));
  await expect(adjust(canceled.id, -1)).rejects.toThrow(refused("amount-invalid"));
});

test("is the commission-adjust operation", async () => {
  const operation = createReferralOperations(TEST_REFERRAL_OPTIONS)["commission-adjust"];
  expect(operation.way).toBe("write");
  const pending = await commission();
  const input = operation.input.parse({ commissionId: pending.id, baseAmount: euros(5_000) });
  expect(operation.output.parse(await operation.run(memory.database, input))).toMatchObject({ amount: euros(250) });
});
