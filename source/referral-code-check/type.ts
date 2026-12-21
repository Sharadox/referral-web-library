import type { ReferralArrival } from "@sharadox/referral-web-library/referral/type";

/** A code to check before a referral is made with it. */
export interface ReferralCodeCheckInput {
  /** The code as it came (any case). */
  code: string;
  /** How it came: in a link, typed as a coupon, or set by staff. */
  arrival: ReferralArrival;
  /** The client it would refer (a Party may not refer itself). */
  clientPartyId?: string;
}
