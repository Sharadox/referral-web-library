import type { Kysely } from "kysely";
import { inTransaction } from "@sharadox/database-web-library/transaction";
import { lockCommissions } from "@sharadox/referral-web-library/commission-query";
import { lockReferralCode } from "@sharadox/referral-web-library/referral-code-query";
import { calculateCommissionAmount, isPercentage } from "@sharadox/referral-web-library/referral-value";
import { announce, checkBase } from "@sharadox/referral-web-library/referral-write";
import type { CommissionCreateInput } from "@sharadox/referral-web-library/commission-create/type";
import type { ReferralDatabase } from "@sharadox/referral-web-library/referral-database/type";
import type { Commission, ReferralOptions } from "@sharadox/referral-web-library/referral/type";

/**
 * Makes a referral's commission, pending until earned: the code's earning now (kept on the commission, so later
 * changes to the code don't move it) applied to the base. An earning of zero makes none: answers null, and the
 * referral stays recorded by the application. Tells the application `commission-created`. Refusals:
 * `referral-code-missing`, `amount-invalid`.
 *
 * @example
 * const commission = await createCommission(database, { referralCodeId, baseAmount: createMoney(68_376, "EUR") }, options);
 * // 5%: 34,19 €; link it to the job (the platform's job_commission)
 */
export async function createCommission(
  database: Kysely<ReferralDatabase>,
  { referralCodeId, baseAmount }: CommissionCreateInput,
  options: ReferralOptions,
): Promise<Commission | null> {
  const base = checkBase(baseAmount, options);
  return inTransaction(database, async (transaction) => {
    const code = await lockReferralCode(transaction, referralCodeId, options);
    const amount = calculateCommissionAmount(code.earning, base);
    if (amount.amount === 0) return null;
    const { id } = await transaction
      .insertInto("commission")
      .values({ referral_code_id: referralCodeId, amount: amount.amount, base_amount: base.amount })
      .returning("id")
      .executeTakeFirstOrThrow();
    if (isPercentage(code.earning)) {
      await transaction
        .insertInto("commission_earning_percentage")
        .values({ commission_id: id, basis_points: code.earning.basisPoints })
        .execute();
    } else {
      await transaction
        .insertInto("commission_earning_amount")
        .values({ commission_id: id, amount: code.earning.amount.amount })
        .execute();
    }
    await announce(transaction, options, { name: "commission-created", commissionId: id });
    return (await lockCommissions(transaction, [id], options))[0]!;
  });
}
