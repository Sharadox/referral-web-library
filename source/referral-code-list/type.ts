import type { PageInput } from "@sharadox/interface-web-library/page/type";
import type { ReferralCodeState } from "@sharadox/referral-web-library/referral/type";

/** Which codes to list: a referrer's, some by id, in a state; a page at a time. */
export interface ReferralCodeListInput extends PageInput {
  referrerPartyId?: string;
  referralCodeIds?: readonly string[];
  state?: ReferralCodeState;
}
