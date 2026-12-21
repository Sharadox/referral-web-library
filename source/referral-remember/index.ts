import { hasConsent } from "@sharadox/consent-web-library/consent";
import {
  deleteReferralCookie,
  readReferralCookie,
  writeReferralCookie,
} from "@sharadox/referral-web-library/referral-cookie";
import type { ReferralCookieOptions } from "@sharadox/referral-web-library/referral-cookie/type";
import type { ReferralRememberOptions } from "@sharadox/referral-web-library/referral-remember/type";

/**
 * Remembers, in the browser, a code that arrived by link, when the visitor allowed the cookie's consent category
 * (consent-web-library's `hasConsent`): answers whether it did. Without consent nothing is kept, and the code still
 * travels in the address to the form or quotation it leads to.
 *
 * @example
 * rememberReferralCode("ANA2027", { consent: { configuration: CONSENT, category: "preferences" }, days: 90, domain: "luispiresdecor.com" });
 */
export function rememberReferralCode(code: string, options: ReferralRememberOptions): boolean {
  if (!hasConsent(options.consent.configuration, options.consent.category)) return false;
  document.cookie = writeReferralCookie(code, options.days, options);
  return true;
}

/**
 * The code remembered in the browser, or null.
 *
 * @example
 * const code = readRememberedReferralCode(); // fills the contact form's code
 */
export function readRememberedReferralCode(options: Pick<ReferralCookieOptions, "name"> = {}): string | null {
  return readReferralCookie(document.cookie, options);
}

/**
 * Forgets the code remembered in the browser (the visitor withdrew consent, or cleared the code).
 *
 * @example
 * forgetReferralCode({ domain: "luispiresdecor.com" });
 */
export function forgetReferralCode(options: ReferralCookieOptions = {}): void {
  document.cookie = deleteReferralCookie(options);
}
