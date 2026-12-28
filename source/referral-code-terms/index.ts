import type { Kysely } from "kysely";
import { REFERRAL_WAYS } from "@sharadox/referral-web-library/referral";
import { ReferralRefusal } from "@sharadox/referral-web-library/referral-refusal";
import { checkReferralValue, isPercentage } from "@sharadox/referral-web-library/referral-value";
import type { ReferralDatabase } from "@sharadox/referral-web-library/referral-database/type";
import type { ReferralValue, ReferralWay } from "@sharadox/referral-web-library/referral/type";

/**
 * A code's ways checked: at least one, each `link` or `coupon`, given once, in their order. Refuses `ways-invalid`.
 *
 * @example
 * checkWays(["coupon", "link"]); // ["link", "coupon"]
 */
export function checkWays(ways: readonly string[]): ReferralWay[] {
  if (ways.length === 0 || ways.some((way) => !(REFERRAL_WAYS as readonly string[]).includes(way))) {
    throw new ReferralRefusal("ways-invalid");
  }
  return REFERRAL_WAYS.filter((way) => ways.includes(way));
}

/**
 * Writes a code's ways in place of the ones it had (in the caller's transaction: the counts are checked at commit).
 *
 * @example
 * await writeWays(transaction, referralCodeId, ["coupon"]);
 */
export async function writeWays(
  transaction: Kysely<ReferralDatabase>,
  referralCodeId: string,
  ways: readonly ReferralWay[],
): Promise<void> {
  await transaction.deleteFrom("referral_code_link").where("referral_code_id", "=", referralCodeId).execute();
  await transaction.deleteFrom("referral_code_coupon").where("referral_code_id", "=", referralCodeId).execute();
  for (const way of ways) {
    await transaction
      .insertInto(way === "link" ? "referral_code_link" : "referral_code_coupon")
      .values({ referral_code_id: referralCodeId })
      .execute();
  }
}

/**
 * Writes a code's discount or earning in place of the one it had: a percentage row or an amount row (in the caller's
 * transaction: exactly one is checked at commit). Refuses `value-invalid`.
 *
 * @example
 * await writeValue(transaction, referralCodeId, "discount", { amount: createMoney(2500, "EUR") }, "EUR");
 */
export async function writeValue(
  transaction: Kysely<ReferralDatabase>,
  referralCodeId: string,
  part: "discount" | "earning",
  value: ReferralValue,
  currency: string,
): Promise<void> {
  const checked = checkReferralValue(value, currency);
  const percentage = `referral_code_${part}_percentage` as const;
  const amount = `referral_code_${part}_amount` as const;
  await transaction.deleteFrom(percentage).where("referral_code_id", "=", referralCodeId).execute();
  await transaction.deleteFrom(amount).where("referral_code_id", "=", referralCodeId).execute();
  if (isPercentage(checked)) {
    await transaction
      .insertInto(percentage)
      .values({ referral_code_id: referralCodeId, basis_points: checked.basisPoints })
      .execute();
  } else {
    await transaction
      .insertInto(amount)
      .values({ referral_code_id: referralCodeId, amount: checked.amount.amount })
      .execute();
  }
}

/**
 * Writes a code's last day (or none) and its use limit (or none) in place of what it had. Refuses `date-invalid` and
 * `use-limit-invalid`.
 *
 * @example
 * await writeLimits(transaction, referralCodeId, { expiryDate: "2027-12-31", useLimit: 10 });
 */
export async function writeLimits(
  transaction: Kysely<ReferralDatabase>,
  referralCodeId: string,
  limits: { expiryDate?: string | null; useLimit?: number | null },
): Promise<void> {
  if (limits.expiryDate !== undefined) {
    await transaction.deleteFrom("referral_code_expiry").where("referral_code_id", "=", referralCodeId).execute();
    if (limits.expiryDate !== null) {
      await transaction
        .insertInto("referral_code_expiry")
        .values({ referral_code_id: referralCodeId, date: limits.expiryDate })
        .execute();
    }
  }
  if (limits.useLimit !== undefined) {
    if (limits.useLimit !== null && (!Number.isSafeInteger(limits.useLimit) || limits.useLimit < 1)) {
      throw new ReferralRefusal("use-limit-invalid");
    }
    await transaction.deleteFrom("referral_code_use_limit").where("referral_code_id", "=", referralCodeId).execute();
    if (limits.useLimit !== null) {
      await transaction
        .insertInto("referral_code_use_limit")
        .values({ referral_code_id: referralCodeId, count: limits.useLimit })
        .execute();
    }
  }
}
