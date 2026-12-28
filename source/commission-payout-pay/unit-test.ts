import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { createMoney } from "@sharadox/money-web-library/money";
import { createCommission } from "@sharadox/referral-web-library/commission-create";
import { earnCommission } from "@sharadox/referral-web-library/commission-earn";
import { createCommissionPayout } from "@sharadox/referral-web-library/commission-payout-create";
import { setCommissionPayoutDocument } from "@sharadox/referral-web-library/commission-payout-document-set";
import { payCommissionPayout } from "@sharadox/referral-web-library/commission-payout-pay";
import { createReferralCode } from "@sharadox/referral-web-library/referral-code-create";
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
const MISSING = "0190f0b8-0000-7000-8000-00000000ffff";
const FILE = "0190f0b8-0000-7000-8000-0000000000f1";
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
import { deleteCommissionPayout } from "@sharadox/referral-web-library/commission-payout-delete";
import { readCommission } from "@sharadox/referral-web-library/commission-read";
import { readCommissionPayout } from "@sharadox/referral-web-library/commission-payout-read";

test("cash is paid only against the referrer's document, set or replaced until paid", async () => {
  const cash = await payout([await commission(10_000)]);
  const onEvent = vi.fn<NonNullable<ReferralOptions["onEvent"]>>(async () => {});
  const options = { ...TEST_REFERRAL_OPTIONS, onEvent };
  const pay = () => payCommissionPayout(memory.database, { commissionPayoutId: cash.id }, options);
  await expect(pay()).rejects.toThrow(refused("payout-document-missing"));
  const set = (documentNumber: string, fileId = FILE) =>
    setCommissionPayoutDocument(memory.database, { commissionPayoutId: cash.id, documentNumber, fileId }, options);
  await expect(set("  ")).rejects.toThrow(refused("document-number-invalid"));
  await set("FR 1");
  const other = "0190f0b8-0000-7000-8000-0000000000f2";
  expect((await set(" FR ATSIRE01FR/12 ", other)).document).toEqual({
    documentNumber: "FR ATSIRE01FR/12",
    fileId: other,
  });
  const paid = await pay();
  expect(paid.state).toBe("paid");
  expect(paid.paidAt).toBeInstanceOf(Date);
  expect((await readCommission(memory.database, { commissionId: paid.commissionIds[0]! }, options)).state).toBe("paid");
  await expect(pay()).rejects.toThrow(refused("payout-paid"));
  await expect(set("FR 2")).rejects.toThrow(refused("payout-paid"));
  await expect(deleteCommissionPayout(memory.database, { commissionPayoutId: cash.id }, options)).rejects.toThrow(
    refused("payout-paid"),
  );
  expect(onEvent.mock.calls.map(([event]) => event.name)).toEqual([
    "commission-payout-document-set",
    "commission-payout-document-set",
    "commission-payout-paid",
  ]);
  expect(await readCommissionPayout(memory.database, { commissionPayoutId: cash.id }, options)).toEqual(paid);
});

test("credit is paid without a document; an unpaid payout can be deleted, freeing its commissions", async () => {
  const credit = await payout([await commission(10_000)], "credit");
  expect(
    (await payCommissionPayout(memory.database, { commissionPayoutId: credit.id }, TEST_REFERRAL_OPTIONS)).state,
  ).toBe("paid");
  const freed = await commission(10_000);
  const unpaid = await payout([freed]);
  await setCommissionPayoutDocument(
    memory.database,
    { commissionPayoutId: unpaid.id, documentNumber: "FR 3", fileId: FILE },
    TEST_REFERRAL_OPTIONS,
  );
  const onEvent = vi.fn<NonNullable<ReferralOptions["onEvent"]>>(async () => {});
  const deleted = await deleteCommissionPayout(
    memory.database,
    { commissionPayoutId: unpaid.id },
    { ...TEST_REFERRAL_OPTIONS, onEvent },
  );
  expect(deleted.document).toEqual({ documentNumber: "FR 3", fileId: FILE });
  expect(onEvent).toHaveBeenCalledWith(
    { name: "commission-payout-deleted", commissionPayoutId: unpaid.id },
    expect.anything(),
  );
  expect((await readCommission(memory.database, { commissionId: freed }, TEST_REFERRAL_OPTIONS)).state).toBe("earned");
  for (const attempt of [
    () => readCommissionPayout(memory.database, { commissionPayoutId: unpaid.id }, TEST_REFERRAL_OPTIONS),
    () => payCommissionPayout(memory.database, { commissionPayoutId: MISSING }, TEST_REFERRAL_OPTIONS),
    () => deleteCommissionPayout(memory.database, { commissionPayoutId: MISSING }, TEST_REFERRAL_OPTIONS),
    () =>
      setCommissionPayoutDocument(
        memory.database,
        { commissionPayoutId: MISSING, documentNumber: "FR 4", fileId: FILE },
        TEST_REFERRAL_OPTIONS,
      ),
  ]) {
    await expect(attempt()).rejects.toThrow(refused("commission-payout-missing"));
  }
});
