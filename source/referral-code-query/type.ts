import type { ReferralCodeState } from "@sharadox/referral-web-library/referral/type";

/** A code as `selectReferralCodes` reads it, before `toReferralCode`. */
export interface ReferralCodeRow {
  id: string;
  referrerPartyId: string;
  code: string;
  link: boolean;
  coupon: boolean;
  discountBasisPoints: number | null;
  discountAmount: string | number | bigint | null;
  earningBasisPoints: number | null;
  earningAmount: string | number | bigint | null;
  expiryDate: string | null;
  useLimit: number | null;
  state: ReferralCodeState;
  createdAt: Date;
  disabledAt: Date | null;
}
