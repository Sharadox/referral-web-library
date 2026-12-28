import type { ReactNode } from "react";
import type { ScreenAnswer } from "@sharadox/interface-web-library/screen-action/type";
import type { ReferralLocale } from "@sharadox/referral-web-library/referral-words/type";
import type { CommissionPayout } from "@sharadox/referral-web-library/referral/type";

export interface CommissionPayoutCardProperties {
  locale: ReferralLocale;
  payout: CommissionPayout;
  /** A title; "Payout" unless told. */
  title?: string;
  /** The referrer's name, when several referrers' payouts are listed. */
  referrerName?: string;
  /** Where the document's file opens (the application's `/file/<id>.pdf`), when there is one; its link never prefetches. */
  documentAddress?: string;
  /**
   * The document file's upload (the application's file-web-library `FileDrop`), inside Set Document: call `uploaded`
   * with the stored file's id.
   */
  renderDocumentUpload?: (uploaded: (fileId: string) => void) => ReactNode;
  /** Staff actions, each shown when given (and while the payout is unpaid). */
  onDocumentSet?: (document: { documentNumber: string; fileId: string }) => Promise<ScreenAnswer>;
  onPay?: () => Promise<ScreenAnswer>;
  onDelete?: () => Promise<ScreenAnswer>;
}
