import type { ReferralRememberOptions } from "@sharadox/referral-web-library/referral-remember/type";

export interface ReferralLinkRememberProperties extends ReferralRememberOptions {
  /** The address parameter carrying a code (`referral` unless told). */
  parameter?: string;
}
