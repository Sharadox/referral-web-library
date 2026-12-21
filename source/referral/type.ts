import type { Kysely } from "kysely";
import type { Money } from "@sharadox/money-web-library/money/type";
import type { ReferralDatabase } from "@sharadox/referral-web-library/referral-database/type";

export type { Money };

/**
 * How a code may reach the company: `link` (an address carrying it, remembered for the visitor) or `coupon` (typed by
 * the client). A code allows one or both.
 */
export type ReferralWay = "link" | "coupon";

/** How a code reached one referral: by a `link`, typed as a `coupon`, or set by staff (`manual`, any code's way). */
export type ReferralArrival = ReferralWay | "manual";

/**
 * What a code gives the arriving client, or earns its referrer: a percentage in basis points (0–10,000: 500 is 5%), or a
 * fixed amount (zero or more). Zero is a value, not an absence: a code always says what it gives and earns.
 */
export type ReferralValue = { basisPoints: number } | { amount: Money };

/** What a code gives, earns and allows, as a new code starts unless told otherwise. */
export interface ReferralTerms {
  /** At least one. */
  ways: readonly ReferralWay[];
  discount: ReferralValue;
  earning: ReferralValue;
}

/** Where a code stands: `active`, `disabled` by staff, or `expired` (its last day is before today). */
export type ReferralCodeState = "active" | "disabled" | "expired";

/** A referrer's code. */
export interface ReferralCode {
  id: string;
  /** The Party who refers (party-web-library's). */
  referrerPartyId: string;
  /** Capitals and digits, 4 to 20 (`ANA2027`); matched whatever the case it is typed in. */
  code: string;
  /** In the order `link`, `coupon`. */
  ways: ReferralWay[];
  discount: ReferralValue;
  earning: ReferralValue;
  /** The last day it may be used (`yyyy-mm-dd`, the company's time zone), or none. */
  expiryDate: string | null;
  /** How many referrals it may make (none: unlimited). */
  useLimit: number | null;
  state: ReferralCodeState;
  createdAt: Date;
  disabledAt: Date | null;
}

/**
 * Where a commission stands: `pending` (made at acceptance, recomputed while the work changes), `earned` (the work
 * reached the company's moment), `in-payout` (in a payout not yet paid), `paid`, or `canceled`.
 */
export type CommissionState = "pending" | "earned" | "in-payout" | "paid" | "canceled";

/** The referrer's earning on one referral (one job, for the platform). */
export interface Commission {
  id: string;
  referralCodeId: string;
  referrerPartyId: string;
  code: string;
  /** The code's earning when the commission was made: kept, so later changes to the code don't move it. */
  earning: ReferralValue;
  /** What the earning was taken from (the work's total after its discounts, without tax). */
  baseAmount: Money;
  amount: Money;
  state: CommissionState;
  /** The payout holding it, once in one. */
  commissionPayoutId: string | null;
  createdAt: Date;
  earnedAt: Date | null;
  canceledAt: Date | null;
  canceledReason: string | null;
}

/** How a payout pays: `cash` (money, against the referrer's document, with the tax withheld) or `credit` (spent on the referrer's own work). */
export type CommissionPayoutKind = "cash" | "credit";

/** How a payout pays, with what cash withholds. */
export type CommissionPayoutKindDetail = { type: "cash"; withholding: Money; net: Money } | { type: "credit" };

/** Where a payout stands: `unpaid` (made, waiting for its document or the money) or `paid`. */
export type CommissionPayoutState = "unpaid" | "paid";

/** The referrer's document for a payout: the number of their invoice-receipt (an ato isolado or a recibo verde) and its file. */
export interface CommissionPayoutDocument {
  documentNumber: string;
  /** file-web-library's file. */
  fileId: string;
}

/** Earned commissions gathered into one payment to their referrer. */
export interface CommissionPayout {
  id: string;
  referrerPartyId: string;
  /** The commissions' total, before any withholding. */
  amount: Money;
  kind: CommissionPayoutKindDetail;
  document: CommissionPayoutDocument | null;
  state: CommissionPayoutState;
  commissionIds: string[];
  createdAt: Date;
  paidAt: Date | null;
}

/** A referrer's totals, for "Your Referrals". */
export interface ReferrerSummary {
  referrerPartyId: string;
  /** Commissions made, not yet earned. */
  pending: Money;
  /** Earned, not yet in a payout. */
  earned: Money;
  /** In payouts not yet paid. */
  inPayout: Money;
  /** Paid, before withholding. */
  paid: Money;
  /** Paid in cash, before withholding. */
  paidInCash: Money;
  /** Paid as credit. */
  paidAsCredit: Money;
  /** Withheld from cash payouts paid. */
  withheld: Money;
}

/** What happened, told to the application in the change's own transaction. */
export type ReferralEvent =
  | {
      name: "referral-code-created" | "referral-code-updated" | "referral-code-disabled" | "referral-code-enabled";
      referralCodeId: string;
    }
  | {
      name: "commission-created" | "commission-updated" | "commission-earned" | "commission-canceled";
      commissionId: string;
    }
  | {
      name:
        | "commission-payout-created"
        | "commission-payout-document-set"
        | "commission-payout-paid"
        | "commission-payout-deleted";
      commissionPayoutId: string;
    };

/** The company's referral rules. */
export interface ReferralOptions {
  /** The company's currency (`EUR`): every amount is in it. */
  currency: string;
  /** The company's time zone (`Europe/Lisbon`): today, for codes' expiry. */
  timeZone: string;
  /** The clock (the real one unless told). */
  now?: () => Date;
  /** A new code's ways, discount and earning when not given (`DEFAULT_REFERRAL_TERMS` unless told). */
  defaults?: ReferralTerms;
  /** How payouts may pay (both unless told). */
  payoutKinds?: readonly CommissionPayoutKind[];
  /** The tax withheld from cash payouts, in basis points (0 unless told; 2300 is 23%). */
  withholdingBasisPoints?: number;
  /**
   * How many referrals a code has made (the application's: the platform counts the jobs it is set on), for its use
   * limit. Without it, a code with a use limit is refused as used up, never let through unchecked.
   */
  countUses?: (transaction: Kysely<ReferralDatabase>, referralCodeId: string) => Promise<number>;
  /** Makes the random part of a new code (`crypto.getRandomValues` unless told; tests give their own). */
  random?: () => number;
  /**
   * Called in the change's own transaction once it is written: where an application sends emails ("Your Referral
   * Code", "You Earned a Commission") and refreshes caches. A throw undoes the change.
   */
  onEvent?: (event: ReferralEvent, transaction: Kysely<ReferralDatabase>) => Promise<void>;
}
