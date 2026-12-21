import type { ReferralOptions } from "@sharadox/referral-web-library/referral/type";

/**
 * Referral options for tests: euros, Lisbon, a clock fixed at 5 January 2027 at 10:00 UTC, new codes allowing both ways
 * with 5% off and 5% earned, both payout kinds, 23% withheld from cash, and no referral counted yet. Spread it and
 * change what a test needs.
 *
 * @example
 * await createReferralCode(database, { referrerPartyId }, { ...TEST_REFERRAL_OPTIONS, onEvent });
 */
export const TEST_REFERRAL_OPTIONS: ReferralOptions = {
  currency: "EUR",
  timeZone: "Europe/Lisbon",
  now: () => new Date("2027-01-05T10:00:00Z"),
  defaults: { ways: ["link", "coupon"], discount: { basisPoints: 500 }, earning: { basisPoints: 500 } },
  payoutKinds: ["cash", "credit"],
  withholdingBasisPoints: 2300,
  countUses: async () => 0,
};
