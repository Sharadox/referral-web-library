import { afterAll, beforeAll, expect, test } from "vitest";
import { createCommission } from "@sharadox/referral-web-library/commission-create";
import { earnCommission } from "@sharadox/referral-web-library/commission-earn";
import { createReferralOperations } from "@sharadox/referral-web-library/referral-operation";
import { TEST_REFERRAL_OPTIONS } from "@sharadox/referral-web-library/test-referral-configuration";
import { createTestReferralDatabase } from "@sharadox/referral-web-library/test-referral-database";
import type { ReferralOperation } from "@sharadox/referral-web-library/referral-operation/type";
import type { TestReferralDatabase } from "@sharadox/referral-web-library/test-referral-database/type";

let memory: TestReferralDatabase;
beforeAll(async () => {
  memory = await createTestReferralDatabase();
});
afterAll(() => memory.close());

const REFERRER = "0190f0b8-0000-7000-8000-000000000001";
const CLIENT = "0190f0b8-0000-7000-8000-000000000002";
const FILE = "0190f0b8-0000-7000-8000-0000000000f1";
const operations = createReferralOperations(TEST_REFERRAL_OPTIONS);
const euros = (amount: number) => ({ amount, currency: "EUR" });

/** Calls an operation as an API would: the JSON body parsed by its input, the answer checked by its output. */
async function call(name: keyof typeof operations, body: unknown) {
  const operation = operations[name] as unknown as ReferralOperation;
  const answer = await operation.run(memory.database, operation.input.parse(JSON.parse(JSON.stringify(body))));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- each answer has its own shape
  return operation.output.parse(answer) as any;
}

test("declares every operation once, named after its key, with its way and words", () => {
  expect(Object.keys(operations)).toEqual([
    "referral-code-list",
    "referral-code-read",
    "referral-code-create",
    "referral-code-update",
    "referral-code-disable",
    "referral-code-enable",
    "referral-code-check",
    "commission-list",
    "commission-read",
    "commission-adjust",
    "commission-cancel",
    "commission-payout-list",
    "commission-payout-read",
    "commission-payout-create",
    "commission-payout-document-set",
    "commission-payout-pay",
    "commission-payout-delete",
    "referrer-summary-read",
  ]);
  for (const [key, operation] of Object.entries(operations)) {
    expect(operation.name).toBe(key);
    expect(["create", "read", "write", "delete"]).toContain(operation.way);
    expect(operation.description.length).toBeGreaterThan(10);
  }
});

test("an agent makes a code, checks it, and pays its referrer through the operations", async () => {
  const created = await call("referral-code-create", {
    referrerPartyId: REFERRER,
    code: "ana2027",
    discount: { amount: euros(2500) },
    earning: { basisPoints: 1000 },
    expiryDate: "2027-12-31",
  });
  expect(created).toMatchObject({ code: "ANA2027", ways: ["link", "coupon"], discount: { amount: euros(2500) } });
  expect((await call("referral-code-read", { code: "ana2027" })).id).toBe(created.id);
  expect((await call("referral-code-read", { referralCodeId: created.id })).code).toBe("ANA2027");
  expect((await call("referral-code-list", { referrerPartyId: REFERRER })).items).toHaveLength(1);
  const updated = await call("referral-code-update", { referralCodeId: created.id, ways: ["coupon"], useLimit: null });
  expect(updated.ways).toEqual(["coupon"]);
  expect((await call("referral-code-check", { code: "ANA2027", arrival: "coupon", clientPartyId: CLIENT })).id).toBe(
    created.id,
  );
  expect((await call("referral-code-disable", { referralCodeId: created.id })).state).toBe("disabled");
  expect((await call("referral-code-enable", { referralCodeId: created.id })).state).toBe("active");

  // The platform makes and earns the commissions as the work moves.
  const make = async () => {
    const made = await createCommission(
      memory.database,
      { referralCodeId: created.id, baseAmount: euros(10_000) },
      TEST_REFERRAL_OPTIONS,
    );
    await earnCommission(memory.database, { commissionId: made!.id }, TEST_REFERRAL_OPTIONS);
    return made!.id;
  };
  const [one, two] = [await make(), await make()];
  expect((await call("commission-list", { state: "earned" })).items).toHaveLength(2);
  expect((await call("commission-read", { commissionId: one })).amount).toEqual(euros(1000));
  expect((await call("commission-cancel", { commissionId: two, reason: "Refunded." })).state).toBe("canceled");
  const payout = await call("commission-payout-create", {
    referrerPartyId: REFERRER,
    commissionIds: [one],
    kind: "cash",
  });
  expect(payout.kind).toEqual({ type: "cash", withholding: euros(230), net: euros(770) });
  await call("commission-payout-document-set", { commissionPayoutId: payout.id, documentNumber: "FR 1", fileId: FILE });
  expect((await call("commission-payout-pay", { commissionPayoutId: payout.id })).state).toBe("paid");
  expect((await call("commission-payout-read", { commissionPayoutId: payout.id })).document.fileId).toBe(FILE);
  expect((await call("commission-payout-list", { state: "paid" })).items).toHaveLength(1);
  expect((await call("referrer-summary-read", { referrerPartyId: REFERRER })).withheld).toEqual(euros(230));
  const three = await make();
  const mistaken = await call("commission-payout-create", {
    referrerPartyId: REFERRER,
    commissionIds: [three],
    kind: "credit",
  });
  expect((await call("commission-payout-delete", { commissionPayoutId: mistaken.id })).id).toBe(mistaken.id);
});
