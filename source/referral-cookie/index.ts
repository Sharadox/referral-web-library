import { isReferralCodeText, normalizeReferralCode } from "@sharadox/referral-web-library/referral-code-text";
import { ReferralRefusal } from "@sharadox/referral-web-library/referral-refusal";
import type { ReferralCookieOptions } from "@sharadox/referral-web-library/referral-cookie/type";

/** The cookie keeping a code that arrived by link, unless told otherwise. */
export const REFERRAL_COOKIE_NAME = "referral";

/** The cookie's attributes after its value. */
function attributes(domain: string | undefined, seconds: number): string {
  return `${domain ? `Domain=${domain}; ` : ""}Path=/; Max-Age=${seconds}; SameSite=Lax; Secure`;
}

/**
 * The `Set-Cookie` value (or `document.cookie` text) remembering a code that arrived by link, for `days`, on the
 * company's domain: a first-party cookie the visitor's later visits (the contact form, the quotation page) read. A
 * later link writes it again (the last referrer counts). It needs the visitor's consent until the lawyer says
 * otherwise: `rememberReferralCode` asks consent-web-library first. Throws `code-invalid` for a text that isn't a code.
 *
 * @example
 * writeReferralCookie("ANA2027", 90, { domain: "luispiresdecor.com" });
 * // "referral=ANA2027; Domain=luispiresdecor.com; Path=/; Max-Age=7776000; SameSite=Lax; Secure"
 */
export function writeReferralCookie(code: string, days: number, options: ReferralCookieOptions = {}): string {
  if (!isReferralCodeText(code)) throw new ReferralRefusal("code-invalid");
  if (!Number.isInteger(days) || days < 1) throw new RangeError("days must be a whole number above zero");
  return `${options.name ?? REFERRAL_COOKIE_NAME}=${normalizeReferralCode(code)}; ${attributes(options.domain, days * 86_400)}`;
}

/**
 * The `Set-Cookie` value (or `document.cookie` text) that forgets the remembered code.
 *
 * @example
 * deleteReferralCookie({ domain: "luispiresdecor.com" }); // "referral=; Domain=luispiresdecor.com; Path=/; Max-Age=0; …"
 */
export function deleteReferralCookie(options: ReferralCookieOptions = {}): string {
  return `${options.name ?? REFERRAL_COOKIE_NAME}=; ${attributes(options.domain, 0)}`;
}

/**
 * The remembered code from a `Cookie` header (or `document.cookie`), in capitals, or null when there is none or it
 * isn't a code.
 *
 * @example
 * readReferralCookie((await cookies()).toString()); // "ANA2027"
 */
export function readReferralCookie(
  header: string | null | undefined,
  options: Pick<ReferralCookieOptions, "name"> = {},
): string | null {
  const name = options.name ?? REFERRAL_COOKIE_NAME;
  for (const part of (header ?? "").split(";")) {
    const [key, ...value] = part.trim().split("=");
    if (key === name) {
      const text = value.join("=");
      return isReferralCodeText(text) ? normalizeReferralCode(text) : null;
    }
  }
  return null;
}
