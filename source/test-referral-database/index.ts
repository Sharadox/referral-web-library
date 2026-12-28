import { sql } from "kysely";
import { createMemoryDatabase } from "@sharadox/database-web-library/memory-database";
import { migrateReferral } from "@sharadox/referral-web-library/referral-migrate";
import type { ReferralDatabase } from "@sharadox/referral-web-library/referral-database/type";
import type { TestReferralDatabase } from "@sharadox/referral-web-library/test-referral-database/type";

/**
 * A Postgres in memory (PGlite) with the referral tables migrated into `platform`, the connection looking there first,
 * and a stand-in for the account system's `account.application_account` (an id): for this library's tests, and for
 * any application's tests of referrals without the account system. Needs `@electric-sql/pglite`.
 *
 * @example
 * const memory = await createTestReferralDatabase();
 * const code = await createReferralCode(memory.database, input, options);
 * await memory.close();
 */
export async function createTestReferralDatabase(): Promise<TestReferralDatabase> {
  const memory = await createMemoryDatabase<ReferralDatabase>();
  const { database } = memory;
  await sql`create schema account;
    create table account.application_account (id uuid primary key default uuidv7())`.execute(database);
  await migrateReferral(database);
  await sql`select set_config('search_path', 'platform, public', false)`.execute(database);
  return {
    ...memory,
    createActor: async () => {
      const { rows } = await sql<{
        id: string;
      }>`insert into account.application_account default values returning id`.execute(database);
      return rows[0]!.id;
    },
  };
}
