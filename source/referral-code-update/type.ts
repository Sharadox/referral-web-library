import type { ReferralValue, ReferralWay } from "@sharadox/referral-web-library/referral/type";

/** What changes on a code: only what is given (`null` removes a last day or a use limit). */
export interface ReferralCodeUpdateInput {
  referralCodeId: string;
  code?: string;
  ways?: readonly ReferralWay[];
  discount?: ReferralValue;
  earning?: ReferralValue;
  expiryDate?: string | null;
  useLimit?: number | null;
}
