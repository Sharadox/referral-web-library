import type { SelectOption } from "@sharadox/interface-web-library/select/type";
import type { ScreenAnswer } from "@sharadox/interface-web-library/screen-action/type";
import type { ReferralCodeFormValue } from "@sharadox/referral-web-library/referral-code-form/type";
import type { ReferralLocale } from "@sharadox/referral-web-library/referral-words/type";
import type { ReferralCode, ReferralTerms } from "@sharadox/referral-web-library/referral/type";

export interface ReferralCodeSectionProperties {
  locale: ReferralLocale;
  /** The company's currency. */
  currency: string;
  /** Today in the company's time zone (`yyyy-mm-dd`). */
  today: string;
  /** The codes, or their promise (the section shows at once, its values streaming in). */
  codes: Promise<readonly ReferralCode[]> | readonly ReferralCode[];
  /** A new code's starting values (the company's defaults). */
  defaults?: ReferralTerms;
  /** The referrers to choose from when adding outside a referrer's page. */
  referrers?: readonly SelectOption[];
  /** Each code's referrer's name, when codes of several referrers are listed. */
  referrerName?: (code: ReferralCode) => string;
  /** Each code's link (`writeReferralAddress`). */
  linkAddress?: (code: ReferralCode) => string;
  /** Staff actions, each shown when given. */
  onCreate?: (value: ReferralCodeFormValue) => Promise<ScreenAnswer>;
  onSave?: (code: ReferralCode, value: ReferralCodeFormValue) => Promise<ScreenAnswer>;
  onDisable?: (code: ReferralCode) => Promise<ScreenAnswer>;
  onEnable?: (code: ReferralCode) => Promise<ScreenAnswer>;
}
