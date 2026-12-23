import type { ReactNode } from "react";
import type { ScreenAnswer } from "@sharadox/interface-web-library/screen-action/type";
import type { ReferralLocale } from "@sharadox/referral-web-library/referral-words/type";
import type { CommissionPayout } from "@sharadox/referral-web-library/referral/type";

export interface CommissionPayoutSectionProperties {
  locale: ReferralLocale;
  /** The payouts, or their promise (the section shows at once, its values streaming in). */
  payouts: Promise<readonly CommissionPayout[]> | readonly CommissionPayout[];
  /** Each payout's title; "Payout" unless told. */
  payoutTitle?: (payout: CommissionPayout) => string;
  /** Each payout's referrer's name, when several referrers' are listed. */
  referrerName?: (payout: CommissionPayout) => string;
  /** Where each payout's document opens. */
  documentAddress?: (payout: CommissionPayout) => string | undefined;
  /** Each payout's document upload (see `CommissionPayoutCard`). */
  renderDocumentUpload?: (payout: CommissionPayout, uploaded: (fileId: string) => void) => ReactNode;
  /** Staff actions, each shown when given. */
  onDocumentSet?: (
    payout: CommissionPayout,
    document: { documentNumber: string; fileId: string },
  ) => Promise<ScreenAnswer>;
  onPay?: (payout: CommissionPayout) => Promise<ScreenAnswer>;
  onDelete?: (payout: CommissionPayout) => Promise<ScreenAnswer>;
  /** Draws the section without its own heading, for a page whose section heading already says it. */
  hideTitle?: boolean;
}
