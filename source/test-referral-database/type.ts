import type { MemoryDatabase } from "@sharadox/database-web-library/memory-database/type";
import type { ReferralDatabase } from "@sharadox/referral-web-library/referral-database/type";

/** A migrated referral database in memory, with a stand-in for the account system's actor table. */
export interface TestReferralDatabase extends MemoryDatabase<ReferralDatabase> {
  /** Adds a row to the stand-in `account.application_account` (whoever acts, for the audit columns), returning its id. */
  createActor: () => Promise<string>;
}
