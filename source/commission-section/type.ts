import type { ScreenAnswer } from "@sharadox/interface-web-library/screen-action/type";
import type { ReferralLocale } from "@sharadox/referral-web-library/referral-words/type";
import type { Commission, CommissionPayoutKind } from "@sharadox/referral-web-library/referral/type";

export interface CommissionSectionProperties {
  locale: ReferralLocale;
  /** The commissions, or their promise (the section shows at once, its values streaming in). */
  commissions: Promise<readonly Commission[]> | readonly Commission[];
  /** Each commission's title ("Job 1024"). */
  commissionTitle?: (commission: Commission) => string;
  /** Each commission's referrer's name, when several referrers' are listed. */
  referrerName?: (commission: Commission) => string;
  /** How payouts may pay (the company's; both unless told). */
  payoutKinds?: readonly CommissionPayoutKind[];
  /** Staff actions, each shown when given. */
  onPayoutCreate?: (commissionIds: string[], kind: CommissionPayoutKind) => Promise<ScreenAnswer>;
  onCancel?: (commission: Commission, reason: string) => Promise<ScreenAnswer>;
  /** Draws the section without its own heading, for a page whose section heading already says it. */
  hideTitle?: boolean;
}
