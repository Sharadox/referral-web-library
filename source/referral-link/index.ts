import { REFERRAL_LINK_PARAMETER } from "@sharadox/referral-web-library/referral";
import { isReferralCodeText, normalizeReferralCode } from "@sharadox/referral-web-library/referral-code-text";

/**
 * The code an address carries in its parameter (`?referral=ANA2027`), in capitals, or null when it carries none, or
 * something that isn't a code (the address is never trusted further than that: whether the code exists and allows
 * links is `checkReferralCode`'s).
 *
 * @example
 * readReferralCodeFromAddress("https://luispiresdecor.com/pt?referral=ana2027"); // "ANA2027"
 */
export function readReferralCodeFromAddress(
  address: string | URL,
  parameter: string = REFERRAL_LINK_PARAMETER,
): string | null {
  let value: string | null;
  try {
    value = new URL(address).searchParams.get(parameter);
  } catch {
    return null;
  }
  return value !== null && isReferralCodeText(value) ? normalizeReferralCode(value) : null;
}

/**
 * An address carrying a code in its parameter, in place of any it carried: a referrer's link.
 *
 * @example
 * writeReferralAddress("https://luispiresdecor.com/pt", "ana2027"); // "https://luispiresdecor.com/pt?referral=ANA2027"
 */
export function writeReferralAddress(
  address: string | URL,
  code: string,
  parameter: string = REFERRAL_LINK_PARAMETER,
): string {
  const url = new URL(address);
  url.searchParams.set(parameter, normalizeReferralCode(code));
  return url.toString();
}
