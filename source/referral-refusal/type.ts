/**
 * Why a referral function refused (a reason key; words for it come from `REFERRAL_WORDS` or the application):
 *
 * - `referral-code-missing`, `commission-missing`, `commission-payout-missing`: no such thing;
 * - `code-invalid`: not 4 to 20 letters and digits; `code-taken`: another code is the same (whatever the case);
 * - `ways-invalid`: no way, or one that isn't; `value-invalid`: a percentage outside 0–100%, an amount below zero or
 *   in another currency; `amount-invalid`: a base that isn't whole cents of zero or more in the company's currency;
 *   `date-invalid`, `use-limit-invalid` (a whole number above zero), `reason-invalid`, `document-number-invalid`;
 * - `referral-code-disabled`, `referral-code-expired`, `referral-code-used-up`: the code can't refer now;
 *   `referral-code-own`: the client is the code's referrer; `referral-code-way-refused`: the code doesn't allow the
 *   way it came (a code that can't be typed, or a link for a coupon-only code);
 * - `commission-earned`: earned already (no more recomputing); `commission-canceled`; `commission-in-payout`: in a
 *   payout (delete the payout first); `commission-not-earned`: not yet earned; `commission-other-referrer`: a
 *   commission of another referrer; `commissions-invalid`: none, too many, or one twice;
 * - `payout-kind-refused`: the company doesn't pay that way; `payout-paid`: paid already, so fixed;
 *   `payout-document-missing`: a cash payout needs the referrer's document before it is paid.
 */
export type ReferralRefusalReason =
  | "referral-code-missing"
  | "commission-missing"
  | "commission-payout-missing"
  | "code-invalid"
  | "code-taken"
  | "ways-invalid"
  | "value-invalid"
  | "amount-invalid"
  | "date-invalid"
  | "use-limit-invalid"
  | "reason-invalid"
  | "document-number-invalid"
  | "referral-code-disabled"
  | "referral-code-expired"
  | "referral-code-used-up"
  | "referral-code-own"
  | "referral-code-way-refused"
  | "commission-earned"
  | "commission-canceled"
  | "commission-in-payout"
  | "commission-not-earned"
  | "commission-other-referrer"
  | "commissions-invalid"
  | "payout-kind-refused"
  | "payout-paid"
  | "payout-document-missing";
