import { afterAll, beforeAll, expect, test } from "vitest";
import { createReferralCode } from "@sharadox/referral-web-library/referral-code-create";
import { disableReferralCode } from "@sharadox/referral-web-library/referral-code-disable";
import { listReferralCodes } from "@sharadox/referral-web-library/referral-code-list";
import { TEST_REFERRAL_OPTIONS } from "@sharadox/referral-web-library/test-referral-configuration";
import { createTestReferralDatabase } from "@sharadox/referral-web-library/test-referral-database";
import type { TestReferralDatabase } from "@sharadox/referral-web-library/test-referral-database/type";

let memory: TestReferralDatabase;
beforeAll(async () => {
  memory = await createTestReferralDatabase();
});
afterAll(() => memory.close());

const ANA = "0190f0b8-0000-7000-8000-000000000001";
const RUI = "0190f0b8-0000-7000-8000-000000000002";

test("lists codes newest first, by referrer, id and state, a page at a time", async () => {
  const create = (referrerPartyId: string, code: string, extra: object = {}) =>
    createReferralCode(memory.database, { referrerPartyId, code, ...extra }, TEST_REFERRAL_OPTIONS);
  const first = await create(ANA, "ANA1");
  const second = await create(ANA, "ANA2", { expiryDate: "2026-12-31" });
  const third = await create(RUI, "RUI3");
  await disableReferralCode(memory.database, { referralCodeId: third.id }, TEST_REFERRAL_OPTIONS);
  const list = (input: object) => listReferralCodes(memory.database, input, TEST_REFERRAL_OPTIONS);
  expect((await list({})).items.map(({ code }) => code)).toEqual(["RUI3", "ANA2", "ANA1"]);
  expect((await list({ referrerPartyId: ANA })).items.map(({ id }) => id)).toEqual([second.id, first.id]);
  expect((await list({ state: "expired" })).items.map(({ id }) => id)).toEqual([second.id]);
  expect((await list({ state: "disabled" })).items.map(({ id }) => id)).toEqual([third.id]);
  expect((await list({ referralCodeIds: [first.id] })).items.map(({ id }) => id)).toEqual([first.id]);
  expect(await list({ referralCodeIds: [] })).toEqual({ items: [], nextCursor: null });
  const page = await list({ limit: 2 });
  expect(page.items).toHaveLength(2);
  expect((await list({ cursor: page.nextCursor })).items.map(({ id }) => id)).toEqual([first.id]);
});
