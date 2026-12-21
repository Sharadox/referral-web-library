import type { Money } from "@sharadox/referral-web-library/referral/type";

/** A referral's commission to make: the code that referred, and the base its earning is taken from. */
export interface CommissionCreateInput {
  referralCodeId: string;
  /** The work's total after every discount (the referral's included), without tax. */
  baseAmount: Money;
}
