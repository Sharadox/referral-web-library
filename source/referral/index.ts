import type {
  CommissionPayoutKind,
  CommissionPayoutState,
  CommissionState,
  ReferralArrival,
  ReferralCodeState,
  ReferralTerms,
  ReferralWay,
} from "@sharadox/referral-web-library/referral/type";

/** Every way a code may arrive, in their order. */
export const REFERRAL_WAYS = ["link", "coupon"] as const satisfies readonly ReferralWay[];

/** Every way a referral may have arrived. */
export const REFERRAL_ARRIVALS = ["link", "coupon", "manual"] as const satisfies readonly ReferralArrival[];

/** Every state of a code. */
export const REFERRAL_CODE_STATES = ["active", "disabled", "expired"] as const satisfies readonly ReferralCodeState[];

/** Every state of a commission, in the order of its life. */
export const COMMISSION_STATES = [
  "pending",
  "earned",
  "in-payout",
  "paid",
  "canceled",
] as const satisfies readonly CommissionState[];

/** Every way a payout may pay. */
export const COMMISSION_PAYOUT_KINDS = ["cash", "credit"] as const satisfies readonly CommissionPayoutKind[];

/** Every state of a payout. */
export const COMMISSION_PAYOUT_STATES = ["unpaid", "paid"] as const satisfies readonly CommissionPayoutState[];

/**
 * A new code's terms when the company says nothing: both ways, and nothing given or earned (zero is a value). A company
 * sets its own in `ReferralOptions.defaults`.
 */
export const DEFAULT_REFERRAL_TERMS: ReferralTerms = {
  ways: ["link", "coupon"],
  discount: { basisPoints: 0 },
  earning: { basisPoints: 0 },
};

/** The shortest and the longest code. */
export const REFERRAL_CODE_MINIMUM_LENGTH = 4;
export const REFERRAL_CODE_MAXIMUM_LENGTH = 20;

/** The longest reason (a commission canceled). */
export const REASON_MAXIMUM_LENGTH = 2000;

/** The longest number of a referrer's document. */
export const DOCUMENT_NUMBER_MAXIMUM_LENGTH = 100;

/** The address parameter carrying a code unless the company says otherwise (`?referral=ANA2027`). */
export const REFERRAL_LINK_PARAMETER = "referral";
