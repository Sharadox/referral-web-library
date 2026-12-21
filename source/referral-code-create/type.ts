import type { ReferralValue, ReferralWay } from "@sharadox/referral-web-library/referral/type";

/** A new code: whose it is, and anything that differs from the company's defaults. */
export interface ReferralCodeCreateInput {
  /** The Party who refers (party-web-library's). */
  referrerPartyId: string;
  /** The code (4 to 20 letters and digits, written in capitals); a suggestion from `name`, or random, when none. */
  code?: string;
  /** The referrer's name, for a suggested code (`ANA2027`) when none is given. */
  name?: string;
  ways?: readonly ReferralWay[];
  discount?: ReferralValue;
  earning?: ReferralValue;
  /** The last day it may be used (`yyyy-mm-dd`). */
  expiryDate?: string | null;
  /** How many referrals it may make. */
  useLimit?: number | null;
}
