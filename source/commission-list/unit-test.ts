import { afterAll, beforeAll, expect, test } from "vitest";
import { createMoney } from "@sharadox/money-web-library/money";
import { createReferralCode } from "@sharadox/referral-web-library/referral-code-create";
import { TEST_REFERRAL_OPTIONS } from "@sharadox/referral-web-library/test-referral-configuration";
import { createTestReferralDatabase } from "@sharadox/referral-web-library/test-referral-database";
import type { TestReferralDatabase } from "@sharadox/referral-web-library/test-referral-database/type";
import { createCommission } from "@sharadox/referral-web-library/commission-create";
import { earnCommission } from "@sharadox/referral-web-library/commission-earn";
import { listCommissions } from "@sharadox/referral-web-library/commission-list";
import { createCommissionPayout } from "@sharadox/referral-web-library/commission-payout-create";
import { readCommissionsById } from "@sharadox/referral-web-library/commission-query";

let memory: TestReferralDatabase;
beforeAll(async () => {
  memory = await createTestReferralDatabase();
});
afterAll(() => memory.close());

const REFERRER = "0190f0b8-0000-7000-8000-000000000001";
const euros = (cents: number) => createMoney(cents, "EUR");
let codes = 0;
const code = (extra: object = {}) => {
  codes += 1;
  return createReferralCode(
    memory.database,
    { referrerPartyId: REFERRER, code: `CODE${codes}`, ...extra },
    TEST_REFERRAL_OPTIONS,
  );
};

test("lists commissions newest first, by referrer, code, payout, id and state, a page at a time", async () => {
  const first = await code();
  const second = await code({ referrerPartyId: "0190f0b8-0000-7000-8000-000000000002" });
  const create = async (referralCodeId: string) =>
    (await createCommission(memory.database, { referralCodeId, baseAmount: euros(10_000) }, TEST_REFERRAL_OPTIONS))!;
  const one = await create(first.id);
  const two = await create(first.id);
  const three = await create(second.id);
  await earnCommission(memory.database, { commissionId: two.id }, TEST_REFERRAL_OPTIONS);
  const payout = await createCommissionPayout(
    memory.database,
    { referrerPartyId: REFERRER, commissionIds: [two.id], kind: "credit" },
    TEST_REFERRAL_OPTIONS,
  );
  const list = async (input: object) =>
    (await listCommissions(memory.database, input, TEST_REFERRAL_OPTIONS)).items.map(({ id }) => id);
  expect(await list({})).toEqual([three.id, two.id, one.id]);
  expect(await list({ referrerPartyId: REFERRER })).toEqual([two.id, one.id]);
  expect(await list({ referralCodeId: second.id })).toEqual([three.id]);
  expect(await list({ commissionPayoutId: payout.id })).toEqual([two.id]);
  expect(await list({ commissionIds: [one.id, three.id] })).toEqual([three.id, one.id]);
  expect(await list({ commissionIds: [] })).toEqual([]);
  expect(await list({ state: "in-payout" })).toEqual([two.id]);
  expect(await list({ state: "pending", limit: 1 })).toEqual([three.id]);
  expect(await readCommissionsById(memory.database, [], TEST_REFERRAL_OPTIONS)).toEqual([]);
});
