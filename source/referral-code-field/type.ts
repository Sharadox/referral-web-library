import type { ReferralCookieOptions } from "@sharadox/referral-web-library/referral-cookie/type";
import type { ReferralLocale } from "@sharadox/referral-web-library/referral-words/type";
import type { ReferralValue } from "@sharadox/referral-web-library/referral/type";

/** What the field shows of a code applied: only its text and what it gives (never whose it is). */
export interface ReferralCodeApplied {
  code: string;
  discount: ReferralValue;
}

export interface ReferralCodeFieldProperties {
  locale: ReferralLocale;
  /** The hidden input carrying the applied code with the form: `referralCode` unless told. */
  name?: string;
  /** Checks a typed code (the site's `referral-code-check` with arrival `coupon`): the code applied, or the refusal. */
  onApply: (code: string) => Promise<ReferralCodeApplied | { reason: string }>;
  /** Told when the applied code changes (none: removed), for a price shown beside it. */
  onChange?: (applied: ReferralCodeApplied | null) => void;
  /** A code to start from (a quotation's own); otherwise the one remembered in the browser, applied at once. */
  defaultCode?: string;
  /** Where the remembered code is (its cookie's name); `false`: never read it. */
  remembered?: Pick<ReferralCookieOptions, "name"> | false;
  disabled?: boolean;
}
