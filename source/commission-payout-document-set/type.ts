/** The referrer's document for a payout. */
export interface CommissionPayoutDocumentSetInput {
  commissionPayoutId: string;
  /** The number of their invoice-receipt (an ato isolado or a recibo verde), 1 to 100 characters. */
  documentNumber: string;
  /** Its file (file-web-library's, uploaded first). */
  fileId: string;
}
