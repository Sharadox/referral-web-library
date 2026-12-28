import type { CommissionPayoutKind } from "@sharadox/referral-web-library/referral/type";

/** A payout to make: whose, which earned commissions, and how it pays. */
export interface CommissionPayoutCreateInput {
  referrerPartyId: string;
  /** 1 to 100 earned commissions of the referrer, each once. */
  commissionIds: readonly string[];
  kind: CommissionPayoutKind;
}
