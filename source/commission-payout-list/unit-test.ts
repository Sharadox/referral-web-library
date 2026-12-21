import { afterAll, beforeAll, expect, test } from "vitest";
import { createMoney } from "@sharadox/money-web-library/money";
import { cancelCommission } from "@sharadox/referral-web-library/commission-cancel";
import { createCommission } from "@sharadox/referral-web-library/commission-create";
import { earnCommission } from "@sharadox/referral-web-library/commission-earn";
import { createCommissionPayout } from "@sharadox/referral-web-library/commission-payout-create";
import { setCommissionPayoutDocument } from "@sharadox/referral-web-library/commission-payout-document-set";
import { payCommissionPayout } from "@sharadox/referral-web-library/commission-payout-pay";
import { createReferralCode } from "@sharadox/referral-web-library/referral-code-create";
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
const FILE = "0190f0b8-0000-7000-8000-0000000000f1";
const euros = (cents: number) => createMoney(cents, "EUR");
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
import { listCommissionPayouts } from "@sharadox/referral-web-library/commission-payout-list";
import { readReferrerSummary } from "@sharadox/referral-web-library/referrer-summary-read";

test("lists payouts newest first, by referrer, kind and state, and sums a referrer's commissions", async () => {
  const cash = await payout([await commission(10_000)]); // 5,00 €, 1,15 € withheld
  await setCommissionPayoutDocument(
    memory.database,
    { commissionPayoutId: cash.id, documentNumber: "FR 1", fileId: FILE },
    TEST_REFERRAL_OPTIONS,
  );
  await payCommissionPayout(memory.database, { commissionPayoutId: cash.id }, TEST_REFERRAL_OPTIONS);
  const credit = await payout([await commission(20_000)], "credit"); // 10,00 €
  await payCommissionPayout(memory.database, { commissionPayoutId: credit.id }, TEST_REFERRAL_OPTIONS);
  const unpaid = await payout([await commission(4000)]); // 2,00 €
  await commission(6000); // earned 3,00 €
  await commission(8000, { earned: false }); // pending 4,00 €
  const canceled = await commission(100_000);
  await cancelCommission(memory.database, { commissionId: canceled, reason: "Refunded." }, TEST_REFERRAL_OPTIONS);
  await commission(1000, { referrer: OTHER });
  const list = async (input: object) =>
    (await listCommissionPayouts(memory.database, input, TEST_REFERRAL_OPTIONS)).items.map(({ id }) => id);
  expect(await list({})).toEqual([unpaid.id, credit.id, cash.id]);
  expect(await list({ referrerPartyId: OTHER })).toEqual([]);
  expect(await list({ referrerPartyId: REFERRER, kind: "cash" })).toEqual([unpaid.id, cash.id]);
  expect(await list({ kind: "credit" })).toEqual([credit.id]);
  expect(await list({ state: "unpaid" })).toEqual([unpaid.id]);
  expect(await list({ state: "paid", limit: 1 })).toEqual([credit.id]);
  expect(await readReferrerSummary(memory.database, { referrerPartyId: REFERRER }, TEST_REFERRAL_OPTIONS)).toEqual({
    referrerPartyId: REFERRER,
    pending: euros(400),
    earned: euros(300),
    inPayout: euros(200),
    paid: euros(1500),
    paidInCash: euros(500),
    paidAsCredit: euros(1000),
    withheld: euros(115),
  });
  expect(
    (await readReferrerSummary(memory.database, { referrerPartyId: MISSING }, TEST_REFERRAL_OPTIONS)).paid,
  ).toEqual(euros(0));
});
