import type { ConsentConfiguration } from "@sharadox/consent-web-library/consent/type";
import type { ReferralCookieOptions } from "@sharadox/referral-web-library/referral-cookie/type";

/** Which consent the remembered code needs: the site's consent configuration and the category the cookie is in. */
export interface ReferralConsent {
  configuration: ConsentConfiguration;
  /** The category key (`preferences`, `referral`…); a required one needs no answer. */
  category: string;
}

/** How a code that arrived by link is remembered in the browser. */
export interface ReferralRememberOptions extends ReferralCookieOptions {
  consent: ReferralConsent;
  /** How long it is remembered (the company's `linkRememberDays`, LPD 90). */
  days: number;
}
