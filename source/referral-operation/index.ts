import { z } from "zod";
import { isCursor } from "@sharadox/interface-web-library/page";
import { adjustCommission } from "@sharadox/referral-web-library/commission-adjust";
import { cancelCommission } from "@sharadox/referral-web-library/commission-cancel";
import { listCommissions } from "@sharadox/referral-web-library/commission-list";
import { createCommissionPayout } from "@sharadox/referral-web-library/commission-payout-create";
import { deleteCommissionPayout } from "@sharadox/referral-web-library/commission-payout-delete";
import { setCommissionPayoutDocument } from "@sharadox/referral-web-library/commission-payout-document-set";
import { listCommissionPayouts } from "@sharadox/referral-web-library/commission-payout-list";
import { payCommissionPayout } from "@sharadox/referral-web-library/commission-payout-pay";
import { readCommissionPayout } from "@sharadox/referral-web-library/commission-payout-read";
import { readCommission } from "@sharadox/referral-web-library/commission-read";
import {
  COMMISSION_PAYOUT_KINDS,
  COMMISSION_PAYOUT_STATES,
  COMMISSION_STATES,
  DOCUMENT_NUMBER_MAXIMUM_LENGTH,
  REASON_MAXIMUM_LENGTH,
  REFERRAL_ARRIVALS,
  REFERRAL_CODE_STATES,
  REFERRAL_WAYS,
} from "@sharadox/referral-web-library/referral";
import { checkReferralCode } from "@sharadox/referral-web-library/referral-code-check";
import { createReferralCode } from "@sharadox/referral-web-library/referral-code-create";
import { disableReferralCode } from "@sharadox/referral-web-library/referral-code-disable";
import { enableReferralCode } from "@sharadox/referral-web-library/referral-code-enable";
import { listReferralCodes } from "@sharadox/referral-web-library/referral-code-list";
import { readReferralCode } from "@sharadox/referral-web-library/referral-code-read";
import { updateReferralCode } from "@sharadox/referral-web-library/referral-code-update";
import { readReferrerSummary } from "@sharadox/referral-web-library/referrer-summary-read";
import type { ReferralOperation } from "@sharadox/referral-web-library/referral-operation/type";
import type { ReferralOptions } from "@sharadox/referral-web-library/referral/type";

const id = z.uuid();
const day = z.iso.date();
/** Whole minor units (cents) and the currency's code. */
const money = z.object({ amount: z.number().int().safe(), currency: z.string().regex(/^[A-Z]{3}$/) });
/** A percentage in basis points (500 is 5%), or a fixed amount; zero is a value. */
const value = z.union([z.object({ basisPoints: z.number().int() }), z.object({ amount: money })]);
const page = { cursor: z.string().refine(isCursor).nullish(), limit: z.number().int().min(1).max(100).optional() };
const ways = z.array(z.enum(REFERRAL_WAYS)).min(1).max(2);
const code = z.string().min(1).max(40);

const referralCode = z.object({
  id,
  referrerPartyId: id,
  code: z.string(),
  ways: z.array(z.enum(REFERRAL_WAYS)),
  discount: value,
  earning: value,
  expiryDate: day.nullable(),
  useLimit: z.number().int().nullable(),
  state: z.enum(REFERRAL_CODE_STATES),
  createdAt: z.date(),
  disabledAt: z.date().nullable(),
});
const commission = z.object({
  id,
  referralCodeId: id,
  referrerPartyId: id,
  code: z.string(),
  earning: value,
  baseAmount: money,
  amount: money,
  state: z.enum(COMMISSION_STATES),
  commissionPayoutId: id.nullable(),
  createdAt: z.date(),
  earnedAt: z.date().nullable(),
  canceledAt: z.date().nullable(),
  canceledReason: z.string().nullable(),
});
const commissionPayout = z.object({
  id,
  referrerPartyId: id,
  amount: money,
  kind: z.discriminatedUnion("type", [
    z.object({ type: z.literal("cash"), withholding: money, net: money }),
    z.object({ type: z.literal("credit") }),
  ]),
  document: z.object({ documentNumber: z.string(), fileId: id }).nullable(),
  state: z.enum(COMMISSION_PAYOUT_STATES),
  commissionIds: z.array(id),
  createdAt: z.date(),
  paidAt: z.date().nullable(),
});
const list = <Item extends z.ZodType>(item: Item) =>
  z.object({ items: z.array(item), nextCursor: z.string().nullable() });

/** Declares one operation, keeping its input and output types. */
const operation = <Input extends z.ZodType, Output extends z.ZodType>(declared: ReferralOperation<Input, Output>) =>
  declared;

/**
 * The referral operations, each declared once for an application's operation registry (its API routes, server
 * actions, OpenAPI and `llms.txt`): `referral-code-*` (list, read, create, update, disable, enable, check),
 * `commission-*` (list, read, cancel), `commission-payout-*` (list, read, create, document-set, pay, delete) and
 * `referrer-summary-read`. Each names the way of the Action it needs; the application decides which Action
 * (`referral` for staff; a referrer's own code and commissions: `own-referral`, scoped to their Parties), asks for a
 * fresh Authentication where the configuration says (`referral:write`, the payouts), parses the input with `input`,
 * and answers a `ReferralRefusal` as a refusal (`{ "refused": reason }`). Making, recomputing and earning commissions
 * are not operations: the application's state machines call `createCommission`, `updateCommission` and
 * `earnCommission` as the work moves. `options` are the company's currency, time zone, defaults, payouts and events.
 *
 * @example
 * const operations = createReferralOperations(options);
 * const check = operations["referral-code-check"];
 * const answer = await check.run(database, check.input.parse(body));
 */
export function createReferralOperations(options: ReferralOptions) {
  return {
    "referral-code-list": operation({
      name: "referral-code-list",
      way: "read",
      description:
        "Lists referral codes newest first, optionally of one referrer, some ids or one state (active, disabled, expired), a page at a time.",
      input: z.object({
        referrerPartyId: id.optional(),
        referralCodeIds: z.array(id).max(100).optional(),
        state: z.enum(REFERRAL_CODE_STATES).optional(),
        ...page,
      }),
      output: list(referralCode),
      run: (database, input) => listReferralCodes(database, input, options),
    }),
    "referral-code-read": operation({
      name: "referral-code-read",
      way: "read",
      description:
        "Reads one referral code, by its id or by its text in any case: its ways (link, coupon), what it gives the client and earns the referrer (basis points or an amount in cents), its last day, use limit and state.",
      input: z.union([z.object({ referralCodeId: id }), z.object({ code })]),
      output: referralCode,
      run: (database, input) => readReferralCode(database, input, options),
    }),
    "referral-code-create": operation({
      name: "referral-code-create",
      way: "create",
      description:
        "Creates a referrer's code: the text given (4 to 20 letters and digits), or one suggested from a name, or a random one; its ways, discount and earning (the company's defaults when left out; zero allowed), last day and use limit.",
      input: z.object({
        referrerPartyId: id,
        code: code.optional(),
        name: z.string().max(200).optional(),
        ways: ways.optional(),
        discount: value.optional(),
        earning: value.optional(),
        expiryDate: day.nullish(),
        useLimit: z.number().int().nullish(),
      }),
      output: referralCode,
      run: (database, input) => createReferralCode(database, input, options),
    }),
    "referral-code-update": operation({
      name: "referral-code-update",
      way: "write",
      description:
        "Changes a referral code's text, ways, discount, earning, last day or use limit (null removes the last two), for referrals made afterwards.",
      input: z.object({
        referralCodeId: id,
        code: code.optional(),
        ways: ways.optional(),
        discount: value.optional(),
        earning: value.optional(),
        expiryDate: day.nullish(),
        useLimit: z.number().int().nullish(),
      }),
      output: referralCode,
      run: (database, input) => updateReferralCode(database, input, options),
    }),
    "referral-code-disable": operation({
      name: "referral-code-disable",
      way: "write",
      description:
        "Disables a referral code: it refers nothing new; what it referred keeps its discount and commission.",
      input: z.object({ referralCodeId: id }),
      output: referralCode,
      run: (database, input) => disableReferralCode(database, input, options),
    }),
    "referral-code-enable": operation({
      name: "referral-code-enable",
      way: "write",
      description: "Enables a disabled referral code again.",
      input: z.object({ referralCodeId: id }),
      output: referralCode,
      run: (database, input) => enableReferralCode(database, input, options),
    }),
    "referral-code-check": operation({
      name: "referral-code-check",
      way: "read",
      description:
        "Checks whether a code may refer now as it came (link, coupon, or manual by staff) for a client: refused when missing, not allowed that way, disabled, expired, used up, or the client's own.",
      input: z.object({ code, arrival: z.enum(REFERRAL_ARRIVALS), clientPartyId: id.optional() }),
      output: referralCode,
      run: (database, input) => checkReferralCode(database, input, options),
    }),
    "commission-list": operation({
      name: "commission-list",
      way: "read",
      description:
        "Lists commissions newest first, optionally of one referrer, code or payout, some ids or one state (pending, earned, in-payout, paid, canceled), a page at a time.",
      input: z.object({
        referrerPartyId: id.optional(),
        referralCodeId: id.optional(),
        commissionPayoutId: id.optional(),
        commissionIds: z.array(id).max(100).optional(),
        state: z.enum(COMMISSION_STATES).optional(),
        ...page,
      }),
      output: list(commission),
      run: (database, input) => listCommissions(database, input, options),
    }),
    "commission-read": operation({
      name: "commission-read",
      way: "read",
      description: "Reads one commission: its code, the earning it was made with, its base, amount and state.",
      input: z.object({ commissionId: id }),
      output: commission,
      run: (database, input) => readCommission(database, input, options),
    }),
    "commission-adjust": operation({
      name: "commission-adjust",
      way: "write",
      description:
        "Recomputes a pending or earned commission on a new base (in cents, without tax) after the work's money moved back, such as a refund, with the earning it was made with; refused once in a payout, paid or canceled.",
      input: z.object({ commissionId: id, baseAmount: money }),
      output: commission,
      run: (database, input) => adjustCommission(database, input, options),
    }),
    "commission-cancel": operation({
      name: "commission-cancel",
      way: "write",
      description:
        "Cancels a pending or earned commission, with a reason: it will never be paid. Refused while in a payout.",
      input: z.object({ commissionId: id, reason: z.string().max(REASON_MAXIMUM_LENGTH * 2) }),
      output: commission,
      run: (database, input) => cancelCommission(database, input, options),
    }),
    "commission-payout-list": operation({
      name: "commission-payout-list",
      way: "read",
      description:
        "Lists commission payouts newest first, optionally of one referrer, kind (cash, credit) or state (unpaid, paid), a page at a time.",
      input: z.object({
        referrerPartyId: id.optional(),
        kind: z.enum(COMMISSION_PAYOUT_KINDS).optional(),
        state: z.enum(COMMISSION_PAYOUT_STATES).optional(),
        ...page,
      }),
      output: list(commissionPayout),
      run: (database, input) => listCommissionPayouts(database, input, options),
    }),
    "commission-payout-read": operation({
      name: "commission-payout-read",
      way: "read",
      description:
        "Reads one commission payout: its amount, kind (cash with its withholding, or credit), document and state.",
      input: z.object({ commissionPayoutId: id }),
      output: commissionPayout,
      run: (database, input) => readCommissionPayout(database, input, options),
    }),
    "commission-payout-create": operation({
      name: "commission-payout-create",
      way: "create",
      description:
        "Gathers a referrer's earned commissions (1 to 100) into one unpaid payout, in cash (the company's withholding recorded) or as credit.",
      input: z.object({
        referrerPartyId: id,
        commissionIds: z.array(id).max(101),
        kind: z.enum(COMMISSION_PAYOUT_KINDS),
      }),
      output: commissionPayout,
      run: (database, input) => createCommissionPayout(database, input, options),
    }),
    "commission-payout-document-set": operation({
      name: "commission-payout-document-set",
      way: "write",
      description:
        "Sets the referrer's document on an unpaid payout: the number of their invoice-receipt (ato isolado or recibo verde) and its uploaded file.",
      input: z.object({
        commissionPayoutId: id,
        documentNumber: z.string().max(DOCUMENT_NUMBER_MAXIMUM_LENGTH * 2),
        fileId: id,
      }),
      output: commissionPayout,
      run: (database, input) => setCommissionPayoutDocument(database, input, options),
    }),
    "commission-payout-pay": operation({
      name: "commission-payout-pay",
      way: "write",
      description: "Marks a payout paid (cash needs the referrer's document first); from then on it never changes.",
      input: z.object({ commissionPayoutId: id }),
      output: commissionPayout,
      run: (database, input) => payCommissionPayout(database, input, options),
    }),
    "commission-payout-delete": operation({
      name: "commission-payout-delete",
      way: "delete",
      description: "Deletes an unpaid payout made by mistake: its commissions are earned and free again.",
      input: z.object({ commissionPayoutId: id }),
      output: commissionPayout,
      run: (database, input) => deleteCommissionPayout(database, input, options),
    }),
    "referrer-summary-read": operation({
      name: "referrer-summary-read",
      way: "read",
      description:
        "Reads a referrer's totals in cents: pending, earned (not yet in a payout), in unpaid payouts, paid (in cash, as credit) and withheld.",
      input: z.object({ referrerPartyId: id }),
      output: z.object({
        referrerPartyId: id,
        pending: money,
        earned: money,
        inPayout: money,
        paid: money,
        paidInCash: money,
        paidAsCredit: money,
        withheld: money,
      }),
      run: (database, input) => readReferrerSummary(database, input, options),
    }),
  };
}
