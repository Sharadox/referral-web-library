import { REFERRAL_CODE_MAXIMUM_LENGTH, REFERRAL_CODE_MINIMUM_LENGTH } from "@sharadox/referral-web-library/referral";

/** Crockford's base 32: capitals and digits without I, L, O and U, so a code read aloud or copied by hand stays right. */
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

const PATTERN = new RegExp(`^[A-Z0-9]{${REFERRAL_CODE_MINIMUM_LENGTH},${REFERRAL_CODE_MAXIMUM_LENGTH}}$`);

/** A random number in [0, 1) from the platform's cryptographic generator. */
function secureRandom(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32;
}

/**
 * A code as stored and shown: trimmed, in capitals (codes are matched whatever the case they are typed in).
 *
 * @example
 * normalizeReferralCode(" ana2027 "); // "ANA2027"
 */
export function normalizeReferralCode(text: string): string {
  return text.trim().toUpperCase();
}

/**
 * Whether a text, once normalized, is a code: 4 to 20 plain letters and digits.
 *
 * @example
 * isReferralCodeText("ana2027"); // true
 */
export function isReferralCodeText(text: string): boolean {
  return PATTERN.test(normalizeReferralCode(text));
}

/**
 * A code suggested from the referrer's name: its first word in plain capitals (accents dropped, up to 8 letters;
 * `REF` without any), then four random digits.
 *
 * @example
 * suggestReferralCode("Ana Sofia"); // "ANA2027" (the digits are random)
 */
export function suggestReferralCode(name: string, random: () => number = secureRandom): string {
  const word = name.trim().split(/\s+/)[0]!;
  const letters = word
    .normalize("NFD")
    .replace(/[^A-Za-z]/g, "")
    .toUpperCase()
    .slice(0, 8);
  const digits = Array.from({ length: 4 }, () => Math.floor(random() * 10)).join("");
  return `${letters || "REF"}${digits}`;
}

/**
 * A random code of 8 capitals and digits (Crockford's base 32: no I, L, O or U).
 *
 * @example
 * randomReferralCode(); // "7KQ2M9XD"
 */
export function randomReferralCode(random: () => number = secureRandom): string {
  return Array.from({ length: 8 }, () => ALPHABET[Math.floor(random() * ALPHABET.length)]).join("");
}
