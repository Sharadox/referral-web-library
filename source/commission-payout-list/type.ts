import type { PageInput } from "@sharadox/interface-web-library/page/type";
import type { CommissionPayoutKind, CommissionPayoutState } from "@sharadox/referral-web-library/referral/type";

/** Which payouts to list: a referrer's, of a kind, in a state; a page at a time. */
export interface CommissionPayoutListInput extends PageInput {
  referrerPartyId?: string;
  kind?: CommissionPayoutKind;
  state?: CommissionPayoutState;
}
