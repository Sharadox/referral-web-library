import { sql, type Kysely } from "kysely";
import { afterAll, beforeAll, expect, test } from "vitest";
import {
  createReferralMigrations,
  REFERRAL_MIGRATION_TABLE,
  REFERRAL_OUTSIDE_REFERENCES,
  REFERRAL_TABLES,
} from "@sharadox/referral-web-library/referral-migration";
import { migrateReferral } from "@sharadox/referral-web-library/referral-migrate";
import { createTestReferralDatabase } from "@sharadox/referral-web-library/test-referral-database";
import type { ReferralDatabase } from "@sharadox/referral-web-library/referral-database/type";
import type { TestReferralDatabase } from "@sharadox/referral-web-library/test-referral-database/type";

let memory: TestReferralDatabase;
beforeAll(async () => {
  memory = await createTestReferralDatabase();
});
afterAll(() => memory.close());

const REFERRER = "0190f0b8-0000-7000-8000-000000000001";
const OTHER = "0190f0b8-0000-7000-8000-000000000002";
const FILE = "0190f0b8-0000-7000-8000-0000000000f1";
type Work<Result> = (transaction: Kysely<ReferralDatabase>) => Promise<Result>;
const inTransaction = <Result>(work: Work<Result>) => memory.database.transaction().execute(work);
let codes = 0;

/** A code of `referrer` allowing links, 5% off and 5% earned. */
const code = (referrer = REFERRER) =>
  inTransaction(async (transaction) => {
    codes += 1;
    const { id } = await transaction
      .insertInto("referral_code")
      .values({ referrer_party_id: referrer, code: `TEST${codes}` })
      .returning("id")
      .executeTakeFirstOrThrow();
    await transaction.insertInto("referral_code_link").values({ referral_code_id: id }).execute();
    await transaction
      .insertInto("referral_code_discount_percentage")
      .values({ referral_code_id: id, basis_points: 500 })
      .execute();
    await transaction
      .insertInto("referral_code_earning_percentage")
      .values({ referral_code_id: id, basis_points: 500 })
      .execute();
    return id;
  });

/** A commission of `amount` cents on a code, earned unless told. */
const commission = (codeId: string, amount: number, { earned = true }: { earned?: boolean } = {}) =>
  inTransaction(async (transaction) => {
    const { id } = await transaction
      .insertInto("commission")
      .values({ referral_code_id: codeId, amount, base_amount: amount * 20 })
      .returning("id")
      .executeTakeFirstOrThrow();
    await transaction
      .insertInto("commission_earning_percentage")
      .values({ commission_id: id, basis_points: 500 })
      .execute();
    if (earned) await transaction.insertInto("commission_earned").values({ commission_id: id }).execute();
    return id;
  });

/** A payout of the commissions (their amounts summed), in cash with no withholding unless told credit. */
const payout = (commissionIds: string[], amount: number, { credit = false, referrer = REFERRER } = {}) =>
  inTransaction(async (transaction) => {
    const { id } = await transaction
      .insertInto("commission_payout")
      .values({ referrer_party_id: referrer, amount })
      .returning("id")
      .executeTakeFirstOrThrow();
    if (credit) await transaction.insertInto("commission_payout_credit").values({ commission_payout_id: id }).execute();
    else
      await transaction
        .insertInto("commission_payout_cash")
        .values({ commission_payout_id: id, withholding_amount: 0 })
        .execute();
    for (const commissionId of commissionIds) {
      await transaction
        .insertInto("commission_payout_line")
        .values({ commission_payout_id: id, commission_id: commissionId })
        .execute();
    }
    return id;
  });

test("names its migrations and record table, and refuses names that aren't plain", () => {
  expect(REFERRAL_MIGRATION_TABLE).toBe("referral_migration");
  expect(createReferralMigrations().map(({ name }) => name)).toEqual(["0001-referral", "0002-commission-adjust"]);
  expect(() => createReferralMigrations({ actorTable: "account.application_account; drop" })).toThrow();
  expect(() => createReferralMigrations({ schema: "Platform" })).toThrow();
  expect(createReferralMigrations({ schema: "shop" })[0]!.sql).toContain("set search_path = shop");
  expect(REFERRAL_OUTSIDE_REFERENCES).toEqual([
    { table: "referral_code", column: "referrer_party_id", references: "party", onDelete: "restrict" },
    { table: "commission_payout", column: "referrer_party_id", references: "party", onDelete: "restrict" },
    { table: "commission_payout_document", column: "file_id", references: "file", onDelete: "restrict" },
  ]);
});

test("is applied once, and again it applies nothing", async () => {
  expect(await migrateReferral(memory.database)).toEqual([]);
  const { rows } = await sql<{ path: string }>`select current_setting('search_path') as path`.execute(memory.database);
  expect(rows[0]!.path).toBe("platform, public");
});

test("lists every table it makes, each with the audit columns and nothing else nullable", async () => {
  const { rows } = await sql<{ table_name: string }>`select table_name from information_schema.tables
    where table_schema = 'platform' and table_name <> ${REFERRAL_MIGRATION_TABLE}`.execute(memory.database);
  expect(rows.map(({ table_name }) => table_name).sort()).toEqual([...REFERRAL_TABLES].sort());
  const { rows: audited } = await sql<{ count: number }>`select count(distinct table_name)::int as count
    from information_schema.columns where table_schema = 'platform' and column_name = 'last_updated_by'
    and table_name <> ${REFERRAL_MIGRATION_TABLE}`.execute(memory.database);
  expect(audited[0]!.count).toBe(REFERRAL_TABLES.length);
  const { rows: nullable } = await sql<{ name: string }>`select table_name || '.' || column_name as name
    from information_schema.columns where table_schema = 'platform' and is_nullable = 'YES'
    and table_name <> ${REFERRAL_MIGRATION_TABLE}
    and column_name not in ('created_by', 'last_updated_at', 'last_updated_by')`.execute(memory.database);
  expect(nullable).toEqual([]);
});

test("a code is 4 to 20 capitals and digits, unique whatever the case", async () => {
  const insert = (text: string) =>
    memory.database.insertInto("referral_code").values({ referrer_party_id: REFERRER, code: text }).execute();
  await expect(insert("ana")).rejects.toThrow("referral_code_code_check");
  await expect(insert("ABC")).rejects.toThrow("referral_code_code_check");
  await expect(insert("A".repeat(21))).rejects.toThrow("referral_code_code_check");
  const id = await code();
  const { code: text } = await memory.database
    .selectFrom("referral_code")
    .select("code")
    .where("id", "=", id)
    .executeTakeFirstOrThrow();
  await expect(insert(text.toLowerCase())).rejects.toThrow("referral_code_code_check");
  await expect(insert(text)).rejects.toThrow("referral_code_code_key");
});

test("a code has at least one way, exactly one discount and exactly one earning, checked at commit", async () => {
  const bare = (work: (transaction: Kysely<ReferralDatabase>, id: string) => Promise<void>) =>
    inTransaction(async (transaction) => {
      const { id } = await transaction
        .insertInto("referral_code")
        .values({ referrer_party_id: REFERRER, code: `BARE${crypto.randomUUID().slice(0, 8).toUpperCase()}` })
        .returning("id")
        .executeTakeFirstOrThrow();
      await work(transaction, id);
    });
  const discount = (transaction: Kysely<ReferralDatabase>, id: string) =>
    transaction.insertInto("referral_code_discount_amount").values({ referral_code_id: id, amount: 0 }).execute();
  const earning = (transaction: Kysely<ReferralDatabase>, id: string) =>
    transaction.insertInto("referral_code_earning_amount").values({ referral_code_id: id, amount: 0 }).execute();
  const way = (transaction: Kysely<ReferralDatabase>, id: string) =>
    transaction.insertInto("referral_code_coupon").values({ referral_code_id: id }).execute();
  await expect(
    bare(async (transaction, id) => {
      await discount(transaction, id);
      await earning(transaction, id);
    }),
  ).rejects.toThrow("type rows");
  await expect(
    bare(async (transaction, id) => {
      await way(transaction, id);
      await earning(transaction, id);
    }),
  ).rejects.toThrow("type rows");
  await expect(
    bare(async (transaction, id) => {
      await way(transaction, id);
      await discount(transaction, id);
    }),
  ).rejects.toThrow("type rows");
  await expect(
    bare(async (transaction, id) => {
      await way(transaction, id);
      await discount(transaction, id);
      await earning(transaction, id);
      await transaction
        .insertInto("referral_code_discount_percentage")
        .values({ referral_code_id: id, basis_points: 0 })
        .execute();
    }),
  ).rejects.toThrow("type rows");
  // Zero is a value: a code giving and earning nothing is a whole code.
  await bare(async (transaction, id) => {
    await way(transaction, id);
    await discount(transaction, id);
    await earning(transaction, id);
  });
  // Switching a discount from a percentage to an amount in one transaction is fine.
  const id = await code();
  await inTransaction(async (transaction) => {
    await transaction.deleteFrom("referral_code_discount_percentage").where("referral_code_id", "=", id).execute();
    await discount(transaction, id);
  });
});

test("percentages are 0–10,000 basis points, amounts zero or more, limits above zero", async () => {
  const id = await code();
  const attempt = (work: Work<unknown>) => inTransaction(work);
  await expect(
    attempt((transaction) =>
      transaction
        .updateTable("referral_code_discount_percentage")
        .set({ basis_points: 10_001 })
        .where("referral_code_id", "=", id)
        .execute(),
    ),
  ).rejects.toThrow("referral_code_discount_percentage_basis_points_check");
  await expect(
    attempt((transaction) =>
      transaction
        .updateTable("referral_code_earning_percentage")
        .set({ basis_points: -1 })
        .where("referral_code_id", "=", id)
        .execute(),
    ),
  ).rejects.toThrow("referral_code_earning_percentage_basis_points_check");
  await expect(
    attempt(async (transaction) => {
      await transaction.deleteFrom("referral_code_earning_percentage").where("referral_code_id", "=", id).execute();
      await transaction
        .insertInto("referral_code_earning_amount")
        .values({ referral_code_id: id, amount: -1 })
        .execute();
    }),
  ).rejects.toThrow("referral_code_earning_amount_amount_check");
  await expect(
    attempt((transaction) =>
      transaction.insertInto("referral_code_use_limit").values({ referral_code_id: id, count: 0 }).execute(),
    ),
  ).rejects.toThrow("referral_code_use_limit_count_check");
});

test("a code with commissions can't go (RESTRICT)", async () => {
  const id = await code();
  await commission(id, 100);
  await expect(
    inTransaction((transaction) => transaction.deleteFrom("referral_code").where("id", "=", id).execute()),
  ).rejects.toThrow("commission_referral_code_id_fkey");
});

test("a commission is zero or more and never more than its base, with exactly one earning kept", async () => {
  const id = await code();
  await expect(
    inTransaction(async (transaction) => {
      const { id: commissionId } = await transaction
        .insertInto("commission")
        .values({ referral_code_id: id, amount: 101, base_amount: 100 })
        .returning("id")
        .executeTakeFirstOrThrow();
      await transaction
        .insertInto("commission_earning_percentage")
        .values({ commission_id: commissionId, basis_points: 500 })
        .execute();
    }),
  ).rejects.toThrow("commission_amount_base_check");
  await expect(
    inTransaction(async (transaction) => {
      await transaction
        .insertInto("commission")
        .values({ referral_code_id: id, amount: 1, base_amount: 100 })
        .execute();
    }),
  ).rejects.toThrow("type rows");
});

test("a canceled commission or one in a payout keeps its amount (an earned one is adjusted until then), and a canceled one is never earned", async () => {
  const id = await code();
  const earned = await commission(id, 100);
  await memory.database.updateTable("commission").set({ amount: 50 }).where("id", "=", earned).execute();
  await payout([earned], 50);
  await expect(
    inTransaction((transaction) =>
      transaction.updateTable("commission").set({ amount: 40 }).where("id", "=", earned).execute(),
    ),
  ).rejects.toThrow("a canceled commission, or one in a payout, keeps its amount");
  const pending = await commission(id, 100, { earned: false });
  await memory.database
    .insertInto("commission_canceled")
    .values({ commission_id: pending, reason_text: "Canceled." })
    .execute();
  await expect(
    inTransaction((transaction) =>
      transaction.updateTable("commission").set({ amount: 50 }).where("id", "=", pending).execute(),
    ),
  ).rejects.toThrow("a canceled commission, or one in a payout, keeps its amount");
  await expect(
    inTransaction((transaction) =>
      transaction.insertInto("commission_earned").values({ commission_id: pending }).execute(),
    ),
  ).rejects.toThrow("a canceled commission is never earned");
  await expect(
    inTransaction((transaction) =>
      transaction.insertInto("commission_canceled").values({ commission_id: pending, reason_text: " " }).execute(),
    ),
  ).rejects.toThrow("commission_canceled_reason_text_check");
});

test("a payout pays earned commissions of its referrer, each once, and adds up to them", async () => {
  const id = await code();
  const one = await commission(id, 100);
  const two = await commission(id, 250);
  const paid = await payout([one, two], 350);
  expect(paid).toBeTruthy();
  await expect(payout([one], 100)).rejects.toThrow("commission_payout_line_commission_id_key");
  await expect(payout([await commission(id, 100, { earned: false })], 100)).rejects.toThrow(
    "a payout pays earned commissions only",
  );
  const canceled = await commission(id, 100);
  await memory.database
    .insertInto("commission_canceled")
    .values({ commission_id: canceled, reason_text: "Refunded." })
    .execute();
  await expect(payout([canceled], 100)).rejects.toThrow("a payout pays earned commissions only");
  await expect(payout([await commission(id, 100)], 100, { referrer: OTHER })).rejects.toThrow(
    "a payout pays its own referrer's commissions",
  );
  await expect(payout([await commission(id, 100)], 99)).rejects.toThrow("a payout's amount is its commissions' total");
  await expect(
    inTransaction(async (transaction) => {
      const { id: payoutId } = await transaction
        .insertInto("commission_payout")
        .values({ referrer_party_id: REFERRER, amount: 100 })
        .returning("id")
        .executeTakeFirstOrThrow();
      await transaction.insertInto("commission_payout_credit").values({ commission_payout_id: payoutId }).execute();
    }),
  ).rejects.toThrow("a payout's amount is its commissions' total");
  const kindless = await commission(id, 100);
  await expect(
    inTransaction(async (transaction) => {
      const { id: payoutId } = await transaction
        .insertInto("commission_payout")
        .values({ referrer_party_id: REFERRER, amount: 100 })
        .returning("id")
        .executeTakeFirstOrThrow();
      await transaction
        .insertInto("commission_payout_line")
        .values({ commission_payout_id: payoutId, commission_id: kindless })
        .execute();
    }),
  ).rejects.toThrow("type rows");
});

test("a commission in a payout is never canceled; cash withholds no more than it pays", async () => {
  const id = await code();
  const held = await commission(id, 100);
  await payout([held], 100);
  await expect(
    inTransaction((transaction) =>
      transaction.insertInto("commission_canceled").values({ commission_id: held, reason_text: "Refunded." }).execute(),
    ),
  ).rejects.toThrow("a commission in a payout is never canceled");
  const other = await commission(id, 100);
  await expect(
    inTransaction(async (transaction) => {
      const { id: payoutId } = await transaction
        .insertInto("commission_payout")
        .values({ referrer_party_id: REFERRER, amount: 100 })
        .returning("id")
        .executeTakeFirstOrThrow();
      await transaction
        .insertInto("commission_payout_cash")
        .values({ commission_payout_id: payoutId, withholding_amount: 101 })
        .execute();
      await transaction
        .insertInto("commission_payout_line")
        .values({ commission_payout_id: payoutId, commission_id: other })
        .execute();
    }),
  ).rejects.toThrow("cash withholds no more than it pays");
});

test("cash is paid only with the referrer's document; a paid payout never changes", async () => {
  const id = await code();
  const cash = await payout([await commission(id, 100)], 100);
  const markPaid = (payoutId: string) =>
    inTransaction((transaction) =>
      transaction.insertInto("commission_payout_paid").values({ commission_payout_id: payoutId }).execute(),
    );
  await expect(markPaid(cash)).rejects.toThrow("cash is paid only with the referrer's document");
  await expect(
    inTransaction((transaction) =>
      transaction
        .insertInto("commission_payout_document")
        .values({ commission_payout_id: cash, document_number: " ", file_id: FILE })
        .execute(),
    ),
  ).rejects.toThrow("commission_payout_document_document_number_check");
  await memory.database
    .insertInto("commission_payout_document")
    .values({ commission_payout_id: cash, document_number: "FR ATSIRE01FR/12", file_id: FILE })
    .execute();
  await markPaid(cash);
  const refused = "a paid payout never changes";
  const attempts: Work<unknown>[] = [
    (transaction) =>
      transaction
        .updateTable("commission_payout_document")
        .set({ document_number: "Other" })
        .where("commission_payout_id", "=", cash)
        .execute(),
    (transaction) =>
      transaction.deleteFrom("commission_payout_document").where("commission_payout_id", "=", cash).execute(),
    (transaction) =>
      transaction.deleteFrom("commission_payout_line").where("commission_payout_id", "=", cash).execute(),
    (transaction) =>
      transaction.deleteFrom("commission_payout_paid").where("commission_payout_id", "=", cash).execute(),
    (transaction) => transaction.deleteFrom("commission_payout").where("id", "=", cash).execute(),
    (transaction) => transaction.updateTable("commission_payout").set({ amount: 1 }).where("id", "=", cash).execute(),
  ];
  for (const attempt of attempts) await expect(inTransaction(attempt)).rejects.toThrow(refused);
  // Credit needs no document, and an unpaid payout can be deleted, freeing its commissions.
  const freed = await commission(id, 40);
  const credit = await payout([freed], 40, { credit: true });
  await markPaid(credit);
  const unpaid = await payout([await commission(id, 70)], 70);
  await memory.database
    .insertInto("commission_payout_document")
    .values({ commission_payout_id: unpaid, document_number: "FR 2", file_id: FILE })
    .execute();
  await memory.database.deleteFrom("commission_payout").where("id", "=", unpaid).execute();
});

test("the audit columns name whoever acts", async () => {
  const actor = await memory.createActor();
  const id = await code();
  const row = await inTransaction(async (transaction) => {
    await sql`select set_config('platform.actor', ${actor}, true)`.execute(transaction);
    return transaction
      .insertInto("referral_code_disabled")
      .values({ referral_code_id: id })
      .returning(["created_by", "last_updated_at"])
      .executeTakeFirstOrThrow();
  });
  expect(row).toEqual({ created_by: actor, last_updated_at: null });
});
