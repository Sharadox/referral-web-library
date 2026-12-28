import { sql } from "kysely";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { createMoney } from "@sharadox/money-web-library/money";
import { createReferralCode } from "@sharadox/referral-web-library/referral-code-create";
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

test("creates a code with the company's defaults, suggested from the name, and tells the application", async () => {
  const onEvent = vi.fn(async () => {});
  const digits = [0.2, 0.0, 0.2, 0.7];
  const code = await createReferralCode(
    memory.database,
    { referrerPartyId: REFERRER, name: "Ana Sofia" },
    { ...TEST_REFERRAL_OPTIONS, onEvent, random: () => digits.shift() ?? 0 },
  );
  expect(code).toMatchObject({
    referrerPartyId: REFERRER,
    code: "ANA2027",
    ways: ["link", "coupon"],
    discount: { basisPoints: 500 },
    earning: { basisPoints: 500 },
    expiryDate: null,
    useLimit: null,
    state: "active",
    disabledAt: null,
  });
  expect(onEvent).toHaveBeenCalledWith({ name: "referral-code-created", referralCodeId: code.id }, expect.anything());
});

test("takes what is given: the code in capitals, one way, amounts, a last day and a limit; zero is a value", async () => {
  const code = await createReferralCode(
    memory.database,
    {
      referrerPartyId: REFERRER,
      code: " joao10 ",
      ways: ["coupon"],
      discount: { amount: euros(0) },
      earning: { amount: euros(2500) },
      expiryDate: "2027-12-31",
      useLimit: 3,
    },
    TEST_REFERRAL_OPTIONS,
  );
  expect(code).toMatchObject({
    code: "JOAO10",
    ways: ["coupon"],
    discount: { amount: euros(0) },
    earning: { amount: euros(2500) },
    expiryDate: "2027-12-31",
    useLimit: 3,
  });
  await expect(
    createReferralCode(memory.database, { referrerPartyId: REFERRER, code: "Joao10" }, TEST_REFERRAL_OPTIONS),
  ).rejects.toThrow(refused("code-taken"));
});

test("without defaults or a name: both ways, nothing given or earned, and a random code", async () => {
  const options = { ...TEST_REFERRAL_OPTIONS, defaults: undefined };
  const code = await createReferralCode(memory.database, { referrerPartyId: REFERRER }, options);
  expect(code.code).toMatch(/^[0-9A-Z]{8}$/);
  expect(code).toMatchObject({ ways: ["link", "coupon"], discount: { basisPoints: 0 }, earning: { basisPoints: 0 } });
});

test("tries other suggestions when one is taken, then gives up", async () => {
  await createReferralCode(memory.database, { referrerPartyId: REFERRER, code: "RUI0000" }, TEST_REFERRAL_OPTIONS);
  const sequence = [0, 0, 0, 0, 0.1, 0.1, 0.1, 0.1];
  const second = await createReferralCode(
    memory.database,
    { referrerPartyId: REFERRER, name: "Rui" },
    { ...TEST_REFERRAL_OPTIONS, random: () => sequence.shift() ?? 0 },
  );
  expect(second.code).toBe("RUI1111");
  await expect(
    createReferralCode(
      memory.database,
      { referrerPartyId: REFERRER, name: "Rui" },
      { ...TEST_REFERRAL_OPTIONS, random: () => 0 },
    ),
  ).rejects.toThrow(refused("code-taken"));
});

test("refuses what isn't a code, a way, a value, a day or a limit", async () => {
  const attempt = (input: object) =>
    createReferralCode(memory.database, { referrerPartyId: REFERRER, ...input }, TEST_REFERRAL_OPTIONS);
  await expect(attempt({ code: "AB" })).rejects.toThrow(refused("code-invalid"));
  await expect(attempt({ code: "NOWAY1", ways: [] })).rejects.toThrow(refused("ways-invalid"));
  await expect(attempt({ code: "NOWAY2", ways: ["email"] })).rejects.toThrow(refused("ways-invalid"));
  await expect(attempt({ code: "VALUE1", discount: { basisPoints: 10_001 } })).rejects.toThrow(
    refused("value-invalid"),
  );
  await expect(attempt({ code: "VALUE2", earning: { amount: createMoney(1, "USD") } })).rejects.toThrow(
    refused("value-invalid"),
  );
  await expect(attempt({ code: "DAY1", expiryDate: "2027-02-30" })).rejects.toThrow(refused("date-invalid"));
  await expect(attempt({ code: "LIMIT1", useLimit: 0 })).rejects.toThrow(refused("use-limit-invalid"));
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
  await raceTrigger();
  const create = (code: string) =>
    createReferralCode(memory.database, { referrerPartyId: REFERRER, code }, TEST_REFERRAL_OPTIONS);
  await expect(create("RACE1234")).rejects.toThrow(refused("code-taken"));
  await expect(create("FAIL1234")).rejects.toThrow("broken");
  await sql`drop trigger referral_code_race on platform.referral_code`.execute(memory.database);
});
