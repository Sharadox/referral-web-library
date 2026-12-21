import type { ReferralRefusalReason } from "@sharadox/referral-web-library/referral-refusal/type";

/**
 * What a referral function throws when it refuses: an expected answer for the caller (an API's 400 or 409, a screen's
 * notification), never a crash.
 *
 * @example
 * throw new ReferralRefusal("referral-code-expired");
 */
export class ReferralRefusal extends Error {
  readonly reason: ReferralRefusalReason;
  constructor(reason: ReferralRefusalReason) {
    super(reason);
    this.name = "ReferralRefusal";
    this.reason = reason;
  }
}

/**
 * Whether something thrown is a `ReferralRefusal`.
 *
 * @example
 * if (isReferralRefusal(error)) return { refused: error.reason };
 */
export function isReferralRefusal(error: unknown): error is ReferralRefusal {
  return error instanceof ReferralRefusal;
}
