import type { ScreenAnswer } from "@sharadox/interface-web-library/screen-action/type";
import type { ReferralCodeFormValue } from "@sharadox/referral-web-library/referral-code-form/type";
import type { ReferralLocale } from "@sharadox/referral-web-library/referral-words/type";
import type { ReferralCode } from "@sharadox/referral-web-library/referral/type";

export interface ReferralCodeCardProperties {
  locale: ReferralLocale;
  /** The company's currency (for editing). */
  currency: string;
  /** Today in the company's time zone (`yyyy-mm-dd`), for editing. */
  today: string;
  code: ReferralCode;
  /** The referrer's name, when the card is shown among other referrers' codes. */
  referrerName?: string;
  /** The referrer's link (`writeReferralAddress`), shown with a copy button when the code allows links. */
  linkAddress?: string;
  /** Staff actions, each shown when given. */
  onSave?: (value: ReferralCodeFormValue) => Promise<ScreenAnswer>;
  onDisable?: () => Promise<ScreenAnswer>;
  onEnable?: () => Promise<ScreenAnswer>;
}
