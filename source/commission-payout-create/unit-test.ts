import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { createMoney } from "@sharadox/money-web-library/money";
import { cancelCommission } from "@sharadox/referral-web-library/commission-cancel";
import { createCommission } from "@sharadox/referral-web-library/commission-create";
import { earnCommission } from "@sharadox/referral-web-library/commission-earn";
import { createCommissionPayout } from "@sharadox/referral-web-library/commission-payout-create";
import { payCommissionPayout } from "@sharadox/referral-web-library/commission-payout-pay";
import { createReferralCode } from "@sharadox/referral-web-library/referral-code-create";
import { updateCommission } from "@sharadox/referral-web-library/commission-update";
import { ReferralRefusal } from "@sharadox/referral-web-library/referral-refusal";
import { TEST_REFERRAL_OPTIONS } from "@sharadox/referral-web-library/test-referral-configuration";
import { createTestReferralDatabase } from "@sharadox/referral-web-library/test-referral-database";
import type { TestReferralDatabase } from "@sharadox/referral-web-library/test-referral-database/type";

let memory: TestReferralDatabase;
beforeAll(async () => {
  memory = await createTestReferralDatabase();
});
afterAll(() => memory.close());

const REFERRER = "0190f0b8-0000-7000-8000-000000000001";
const OTHER = "0190f0b8-0000-7000-8000-000000000002";
const MISSING = "0190f0b8-0000-7000-8000-00000000ffff";
const euros = (cents: number) => createMoney(cents, "EUR");
const refused = (reason: string) => new ReferralRefusal(reason as never);
let codes = 0;

/** A commission of 5% on `base` cents for `referrer`, earned unless told. */
async function commission(base: number, { earned = true, referrer = REFERRER } = {}) {
  codes += 1;
  const code = await createReferralCode(
    memory.database,
    { referrerPartyId: referrer, code: `CODE${codes}` },
    TEST_REFERRAL_OPTIONS,
  );
  const made = (await createCommission(
    memory.database,
    { referralCodeId: code.id, baseAmount: euros(base) },
    TEST_REFERRAL_OPTIONS,
  ))!;
  if (earned) await earnCommission(memory.database, { commissionId: made.id }, TEST_REFERRAL_OPTIONS);
  return made.id;
}
const payout = (commissionIds: string[], kind: "cash" | "credit" = "cash", options = TEST_REFERRAL_OPTIONS) =>
  createCommissionPayout(memory.database, { referrerPartyId: REFERRER, commissionIds, kind }, options);

test("gathers earned commissions into cash with the withholding, or credit, and tells the application", async () => {
  const one = await commission(68_376); // 34,19 €
  const two = await commission(10_000); // 5,00 €
  const onEvent = vi.fn(async () => {});
  const cash = await payout([one, two], "cash", { ...TEST_REFERRAL_OPTIONS, onEvent });
  expect(cash).toMatchObject({
    referrerPartyId: REFERRER,
    amount: euros(3919),
    kind: { type: "cash", withholding: euros(901), net: euros(3018) }, // 23% of 39,19 € is 9,0137 €
    document: null,
    state: "unpaid",
    commissionIds: [one, two].sort(),
    paidAt: null,
  });
  expect(onEvent).toHaveBeenCalledWith(
    { name: "commission-payout-created", commissionPayoutId: cash.id },
    expect.anything(),
  );
  const credit = await payout([await commission(2000)], "credit");
  expect(credit).toMatchObject({ amount: euros(100), kind: { type: "credit" } });
  const plain = { ...TEST_REFERRAL_OPTIONS, withholdingBasisPoints: undefined, payoutKinds: undefined };
  expect((await payout([await commission(2000)], "cash", plain)).kind).toEqual({
    type: "cash",
    withholding: euros(0),
    net: euros(100),
  });
});

test("refuses what it can't pay", async () => {
  await expect(payout([])).rejects.toThrow(refused("commissions-invalid"));
  const one = await commission(1000);
  await expect(payout([one, one])).rejects.toThrow(refused("commissions-invalid"));
  await expect(payout(Array.from({ length: 101 }, () => one))).rejects.toThrow(refused("commissions-invalid"));
  await expect(payout([one], "credit", { ...TEST_REFERRAL_OPTIONS, payoutKinds: ["cash"] })).rejects.toThrow(
    refused("payout-kind-refused"),
  );
  await expect(payout([MISSING])).rejects.toThrow(refused("commission-missing"));
  await expect(payout([await commission(1000, { referrer: OTHER })])).rejects.toThrow(
    refused("commission-other-referrer"),
  );
  await expect(payout([await commission(1000, { earned: false })])).rejects.toThrow(refused("commission-not-earned"));
  const canceled = await commission(1000);
  await cancelCommission(memory.database, { commissionId: canceled, reason: "Refunded." }, TEST_REFERRAL_OPTIONS);
  await expect(payout([canceled])).rejects.toThrow(refused("commission-canceled"));
  await payout([one], "credit");
  await expect(payout([one])).rejects.toThrow(refused("commission-in-payout"));
  const paid = await commission(1000);
  const { id } = await payout([paid], "credit");
  await payCommissionPayout(memory.database, { commissionPayoutId: id }, TEST_REFERRAL_OPTIONS);
  await expect(payout([paid])).rejects.toThrow(refused("commission-in-payout"));
  // A commission recomputed to zero pays nothing on its own.
  const zero = await commission(10_000, { earned: false });
  await updateCommission(memory.database, { commissionId: zero, baseAmount: euros(9) }, TEST_REFERRAL_OPTIONS);
  await earnCommission(memory.database, { commissionId: zero }, TEST_REFERRAL_OPTIONS);
  await expect(payout([zero])).rejects.toThrow(refused("commissions-invalid"));
});
