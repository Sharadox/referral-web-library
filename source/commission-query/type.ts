import type { CommissionState } from "@sharadox/referral-web-library/referral/type";

/** A commission as `selectCommissions` reads it, before `toCommission`. */
export interface CommissionRow {
  id: string;
  referralCodeId: string;
  referrerPartyId: string;
  code: string;
  earningBasisPoints: number | null;
  earningAmount: string | number | bigint | null;
  baseAmount: string | number | bigint;
  amount: string | number | bigint;
  state: CommissionState;
  commissionPayoutId: string | null;
  createdAt: Date;
  earnedAt: Date | null;
  canceledAt: Date | null;
  canceledReason: string | null;
}
