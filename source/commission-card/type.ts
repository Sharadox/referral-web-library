import type { ScreenAnswer } from "@sharadox/interface-web-library/screen-action/type";
import type { ReferralLocale } from "@sharadox/referral-web-library/referral-words/type";
import type { Commission } from "@sharadox/referral-web-library/referral/type";

export interface CommissionCardProperties {
  locale: ReferralLocale;
  commission: Commission;
  /** A title ("Job 1024"); "Commission · <code>" unless told. */
  title?: string;
  /** The referrer's name, when commissions of several referrers are listed. */
  referrerName?: string;
  /** Selection for a payout (staff): shown for earned commissions when `onSelect` is given. */
  selected?: boolean;
  selectable?: boolean;
  onSelect?: (selected: boolean) => void;
  /** Cancel Commission (staff), with a reason: shown for pending and earned ones when given. */
  onCancel?: (reason: string) => Promise<ScreenAnswer>;
}
