import { sql, type Kysely } from "kysely";
import { createMoney } from "@sharadox/money-web-library/money";
import { ReferralRefusal } from "@sharadox/referral-web-library/referral-refusal";
import { companyToday } from "@sharadox/referral-web-library/referral-write";
import type { ReferralCodeRow } from "@sharadox/referral-web-library/referral-code-query/type";
import type { ReferralDatabase } from "@sharadox/referral-web-library/referral-database/type";
import type {
  ReferralCode,
  ReferralCodeState,
  ReferralOptions,
  ReferralValue,
  ReferralWay,
} from "@sharadox/referral-web-library/referral/type";

/** The code's state on a day (`yyyy-mm-dd`): disabled, expired (its last day before that day), or active. */
export const referralCodeState = (today: string) => sql<ReferralCodeState>`case
  when exists (select 1 from referral_code_disabled d where d.referral_code_id = referral_code.id) then 'disabled'
  when exists (select 1 from referral_code_expiry e where e.referral_code_id = referral_code.id
    and e.date < ${today}::date) then 'expired'
  else 'active' end`;

/** One column of a code's value table, by the code. */
const valueOf = <Value>(table: string, column: string) =>
  sql<Value | null>`(select v.${sql.ref(column)} from ${sql.table(table)} v where v.referral_code_id = referral_code.id)`;

/**
 * The query every code read starts from, as `ReferralCodeRow`s on a day (for the expired state), to filter and order
 * further.
 *
 * @example
 * const rows = await selectReferralCodes(database, "2027-01-05").where("referral_code.id", "=", id).execute();
 */
export function selectReferralCodes(database: Kysely<ReferralDatabase>, today: string) {
  return database.selectFrom("referral_code").select([
    "referral_code.id",
    "referral_code.referrer_party_id as referrerPartyId",
    "referral_code.code",
    sql<boolean>`exists (select 1 from referral_code_link w where w.referral_code_id = referral_code.id)`.as("link"),
    sql<boolean>`exists (select 1 from referral_code_coupon w where w.referral_code_id = referral_code.id)`.as(
      "coupon",
    ),
    valueOf<number>("referral_code_discount_percentage", "basis_points").as("discountBasisPoints"),
    valueOf<string>("referral_code_discount_amount", "amount").as("discountAmount"),
    valueOf<number>("referral_code_earning_percentage", "basis_points").as("earningBasisPoints"),
    valueOf<string>("referral_code_earning_amount", "amount").as("earningAmount"),
    sql<string | null>`(select to_char(e.date, 'YYYY-MM-DD') from referral_code_expiry e
      where e.referral_code_id = referral_code.id)`.as("expiryDate"),
    valueOf<number>("referral_code_use_limit", "count").as("useLimit"),
    referralCodeState(today).as("state"),
    "referral_code.created_at as createdAt",
    sql<Date | null>`(select d.created_at from referral_code_disabled d
      where d.referral_code_id = referral_code.id)`.as("disabledAt"),
  ]);
}

/**
 * A value read from its two columns: a percentage when it has basis points, else an amount.
 *
 * @example
 * readValue(500, null, "EUR"); // { basisPoints: 500 }
 */
export function readValue(
  basisPoints: number | null,
  amount: string | number | bigint | null,
  currency: string,
): ReferralValue {
  return basisPoints === null ? { amount: createMoney(Number(amount), currency) } : { basisPoints };
}

/**
 * A row of `selectReferralCodes` as a `ReferralCode` in the company's currency.
 *
 * @example
 * const code = toReferralCode(row, "EUR");
 */
export function toReferralCode(row: ReferralCodeRow, currency: string): ReferralCode {
  const ways: ReferralWay[] = [];
  if (row.link) ways.push("link");
  if (row.coupon) ways.push("coupon");
  return {
    id: row.id,
    referrerPartyId: row.referrerPartyId,
    code: row.code,
    ways,
    discount: readValue(row.discountBasisPoints, row.discountAmount, currency),
    earning: readValue(row.earningBasisPoints, row.earningAmount, currency),
    expiryDate: row.expiryDate,
    useLimit: row.useLimit,
    state: row.state,
    createdAt: row.createdAt,
    disabledAt: row.disabledAt,
  };
}

/**
 * Reads codes by id, in the order asked (missing ones left out).
 *
 * @example
 * const [code] = await readReferralCodesById(database, [id], options);
 */
export async function readReferralCodesById(
  database: Kysely<ReferralDatabase>,
  ids: readonly string[],
  options: ReferralOptions,
): Promise<ReferralCode[]> {
  if (ids.length === 0) return [];
  const rows = await selectReferralCodes(database, companyToday(options))
    .where("referral_code.id", "in", ids)
    .execute();
  const byId = new Map(rows.map((row) => [row.id, toReferralCode(row, options.currency)]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}

/**
 * Locks a code for the rest of the transaction (changes to it, and referrals counted against its use limit, wait in
 * line) and reads it. Refuses `referral-code-missing`.
 *
 * @example
 * const code = await lockReferralCode(transaction, id, options);
 */
export async function lockReferralCode(
  transaction: Kysely<ReferralDatabase>,
  id: string,
  options: ReferralOptions,
): Promise<ReferralCode> {
  const locked = await transaction
    .selectFrom("referral_code")
    .select("id")
    .where("id", "=", id)
    .forUpdate()
    .executeTakeFirst();
  if (!locked) throw new ReferralRefusal("referral-code-missing");
  return (await readReferralCodesById(transaction, [id], options))[0]!;
}
