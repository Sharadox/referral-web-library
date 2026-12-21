import type { CommissionPayoutState } from "@sharadox/referral-web-library/referral/type";

/** A payout as `selectCommissionPayouts` reads it, before `toCommissionPayout`. */
export interface CommissionPayoutRow {
  id: string;
  referrerPartyId: string;
  amount: string | number | bigint;
  withholdingAmount: string | number | bigint | null;
  documentNumber: string | null;
  fileId: string | null;
  state: CommissionPayoutState;
  commissionIds: string[];
  createdAt: Date;
  paidAt: Date | null;
}
