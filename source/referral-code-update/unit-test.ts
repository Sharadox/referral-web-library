import { sql } from "kysely";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { createMoney } from "@sharadox/money-web-library/money";
import { createReferralCode } from "@sharadox/referral-web-library/referral-code-create";
import { updateReferralCode } from "@sharadox/referral-web-library/referral-code-update";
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
const euros = (cents: number) => createMoney(cents, "EUR");
const refused = (reason: string) => new ReferralRefusal(reason as never);

test("changes only what is given, switching a percentage to an amount, and tells the application", async () => {
  const code = await createReferralCode(
    memory.database,
    { referrerPartyId: REFERRER, code: "MARIA1", expiryDate: "2027-06-30", useLimit: 5 },
    TEST_REFERRAL_OPTIONS,
  );
  const onEvent = vi.fn(async () => {});
  const changed = await updateReferralCode(
    memory.database,
    { referralCodeId: code.id, code: "maria2027", ways: ["link"], earning: { amount: euros(5000) } },
    { ...TEST_REFERRAL_OPTIONS, onEvent },
  );
  expect(changed).toMatchObject({
    code: "MARIA2027",
    ways: ["link"],
    discount: { basisPoints: 500 },
    earning: { amount: euros(5000) },
    expiryDate: "2027-06-30",
    useLimit: 5,
  });
  expect(onEvent).toHaveBeenCalledWith({ name: "referral-code-updated", referralCodeId: code.id }, expect.anything());
  const cleared = await updateReferralCode(
    memory.database,
    { referralCodeId: code.id, code: "Maria2027", discount: { amount: euros(1000) }, expiryDate: null, useLimit: null },
    TEST_REFERRAL_OPTIONS,
  );
  expect(cleared).toMatchObject({
    code: "MARIA2027",
    discount: { amount: euros(1000) },
    expiryDate: null,
    useLimit: null,
  });
  const dated = await updateReferralCode(
    memory.database,
    { referralCodeId: code.id, expiryDate: "2027-01-04" },
    TEST_REFERRAL_OPTIONS,
  );
  expect(dated).toMatchObject({ expiryDate: "2027-01-04", state: "expired" });
});

test("refuses a missing code, a taken or wrong text, and wrong terms", async () => {
  const one = await createReferralCode(
    memory.database,
    { referrerPartyId: REFERRER, code: "ONE1" },
    TEST_REFERRAL_OPTIONS,
  );
  await createReferralCode(memory.database, { referrerPartyId: REFERRER, code: "TWO2" }, TEST_REFERRAL_OPTIONS);
  const attempt = (input: object) =>
    updateReferralCode(memory.database, { referralCodeId: one.id, ...input }, TEST_REFERRAL_OPTIONS);
  await expect(attempt({ code: "two2" })).rejects.toThrow(refused("code-taken"));
  await expect(attempt({ code: "T" })).rejects.toThrow(refused("code-invalid"));
  await expect(attempt({ ways: [] })).rejects.toThrow(refused("ways-invalid"));
  await expect(attempt({ earning: { basisPoints: -5 } })).rejects.toThrow(refused("value-invalid"));
  await expect(attempt({ expiryDate: "soon" })).rejects.toThrow(refused("date-invalid"));
  await expect(attempt({ useLimit: 1.5 })).rejects.toThrow(refused("use-limit-invalid"));
  await expect(
    updateReferralCode(
      memory.database,
      { referralCodeId: "0190f0b8-0000-7000-8000-00000000ffff", ways: ["link"] },
      TEST_REFERRAL_OPTIONS,
    ),
  ).rejects.toThrow(refused("referral-code-missing"));
});

// Another request may take the same code between the check and the write: the unique index then refuses it.
const raceTrigger = async () => {
  await sql`create function platform.referral_code_race() returns trigger language plpgsql as $$
    begin
      if new.code = 'RACE1234' then raise unique_violation using message = 'taken meanwhile'; end if;
      if new.code = 'FAIL1234' then raise exception 'broken'; end if;
      return new;
    end $$;
    create trigger referral_code_race before insert or update of code on platform.referral_code
      for each row execute function platform.referral_code_race()`.execute(memory.database);
};

test("a code taken meanwhile is refused as taken; any other failure goes on", async () => {
  const one = await createReferralCode(
    memory.database,
    { referrerPartyId: REFERRER, code: "MINE1234" },
    TEST_REFERRAL_OPTIONS,
  );
  await raceTrigger();
  const rename = (code: string) =>
    updateReferralCode(memory.database, { referralCodeId: one.id, code }, TEST_REFERRAL_OPTIONS);
  await expect(rename("RACE1234")).rejects.toThrow(refused("code-taken"));
  await expect(rename("FAIL1234")).rejects.toThrow("broken");
});
