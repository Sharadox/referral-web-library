import type { PageInput } from "@sharadox/interface-web-library/page/type";
import type { CommissionState } from "@sharadox/referral-web-library/referral/type";

/** Which commissions to list: a referrer's, a code's, a payout's, some by id, in a state; a page at a time. */
export interface CommissionListInput extends PageInput {
  referrerPartyId?: string;
  referralCodeId?: string;
  commissionPayoutId?: string;
  commissionIds?: readonly string[];
  state?: CommissionState;
}
