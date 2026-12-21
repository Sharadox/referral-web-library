import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { createMoney } from "@sharadox/money-web-library/money";
import { createReferralCode } from "@sharadox/referral-web-library/referral-code-create";
import { ReferralRefusal } from "@sharadox/referral-web-library/referral-refusal";
import { TEST_REFERRAL_OPTIONS } from "@sharadox/referral-web-library/test-referral-configuration";
import { createTestReferralDatabase } from "@sharadox/referral-web-library/test-referral-database";
import type { TestReferralDatabase } from "@sharadox/referral-web-library/test-referral-database/type";
import type { ReferralOptions } from "@sharadox/referral-web-library/referral/type";
import { cancelCommission } from "@sharadox/referral-web-library/commission-cancel";
import { createCommission } from "@sharadox/referral-web-library/commission-create";
import { earnCommission } from "@sharadox/referral-web-library/commission-earn";
import { createCommissionPayout } from "@sharadox/referral-web-library/commission-payout-create";
import { readCommission } from "@sharadox/referral-web-library/commission-read";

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

test("earns once, cancels once, and never cancels one in a payout", async () => {
  const { id } = await code();
  const create = async () =>
    (await createCommission(
      memory.database,
      { referralCodeId: id, baseAmount: euros(10_000) },
      TEST_REFERRAL_OPTIONS,
    ))!;
  const onEvent = vi.fn<NonNullable<ReferralOptions["onEvent"]>>(async () => {});
  const options = { ...TEST_REFERRAL_OPTIONS, onEvent };
  const commission = await create();
  const earned = await earnCommission(memory.database, { commissionId: commission.id }, options);
  expect(earned.state).toBe("earned");
  expect(earned.earnedAt).toBeInstanceOf(Date);
  expect(await earnCommission(memory.database, { commissionId: commission.id }, options)).toEqual(earned);
  const canceled = await cancelCommission(
    memory.database,
    { commissionId: commission.id, reason: " Refunded beyond what was earned. " },
    options,
  );
  expect(canceled).toMatchObject({ state: "canceled", canceledReason: "Refunded beyond what was earned." });
  expect(await cancelCommission(memory.database, { commissionId: commission.id, reason: "Again." }, options)).toEqual(
    canceled,
  );
  await expect(earnCommission(memory.database, { commissionId: commission.id }, options)).rejects.toThrow(
    refused("commission-canceled"),
  );
  expect(onEvent.mock.calls.map(([event]) => event.name)).toEqual(["commission-earned", "commission-canceled"]);
  const held = await create();
  await earnCommission(memory.database, { commissionId: held.id }, options);
  await createCommissionPayout(
    memory.database,
    { referrerPartyId: REFERRER, commissionIds: [held.id], kind: "credit" },
    TEST_REFERRAL_OPTIONS,
  );
  await expect(cancelCommission(memory.database, { commissionId: held.id, reason: "No." }, options)).rejects.toThrow(
    refused("commission-in-payout"),
  );
  await expect(cancelCommission(memory.database, { commissionId: held.id, reason: " " }, options)).rejects.toThrow(
    refused("reason-invalid"),
  );
  await expect(earnCommission(memory.database, { commissionId: MISSING }, options)).rejects.toThrow(
    refused("commission-missing"),
  );
  expect((await readCommission(memory.database, { commissionId: held.id }, options)).state).toBe("in-payout");
  await expect(readCommission(memory.database, { commissionId: MISSING }, options)).rejects.toThrow(
    refused("commission-missing"),
  );
});
