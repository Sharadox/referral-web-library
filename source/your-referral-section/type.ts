import type { ScreenAnswer } from "@sharadox/interface-web-library/screen-action/type";
import type { ReferralLocale } from "@sharadox/referral-web-library/referral-words/type";
import type { ReferralCode, ReferrerSummary } from "@sharadox/referral-web-library/referral/type";

export interface YourReferralSectionProperties {
  locale: ReferralLocale;
  /** The referrer's own codes (`referral-code-list` with their party), or their promise. */
  codes: Promise<readonly ReferralCode[]> | readonly ReferralCode[];
  /** The referrer's totals (`referrer-summary-read`), or their promise. */
  summary: Promise<ReferrerSummary> | ReferrerSummary;
  /** Each code's link (`writeReferralAddress`). */
  linkAddress?: (code: ReferralCode) => string;
  /** Ask for a Code, shown when the referrer has no active code and this is given (a request to the company). */
  onAsk?: () => Promise<ScreenAnswer>;
}
