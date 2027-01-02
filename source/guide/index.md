Referrals for web applications: referrers' codes, the discount a code gives the client it brings, the commission it
earns the referrer, and the commissions' payouts in cash or credit, with the referrer's document.

- **As generic as possible:** a code may arrive by link (`?referral=ANA2027`), typed as a coupon, or both; the client
  gets a percentage or a fixed amount off, and the referrer earns a percentage or a fixed amount, each zero allowed. A
  code may have a last day and a use limit. Nothing names a company: the company's rules are `ReferralOptions`
  (currency, time zone, default terms, payout kinds, withholding, how uses are counted).
- **Commissions** are made from a base (the work's total after every discount, without tax), stay pending until the
  application earns them (the work is paid) and may be canceled with a reason. Each keeps the earning it was made with,
  so changing a code later changes no commission already made.
- **Payouts** group one referrer's earned commissions, paid in cash (with the withholding taken off, and only once the
  referrer's document is set: a receipt, a green receipt, an invoice) or as credit. A paid payout never changes.
- **Money** is `@sharadox/money-web-library`'s `Money` (whole minor units and a currency); percentages are basis
  points (500 is 5%), rounded half up. Never a float.
- **The Database rules:** Postgres tables built with `@sharadox/database-web-library`'s helpers: UUIDv7 ids, the audit
  columns on every table, one table per type (a code's ways, a discount's and an earning's kind, a payout's kind),
  presence tables for facts (disabled, earned, canceled, paid…), and triggers that refuse at commit what may not be
  (a commission above its base, a payout that doesn't add up to its commissions, cash paid without a document).
- **No other domain library:** referrers are party-web-library's Parties and documents file-web-library's files, named
  by id only (`REFERRAL_OUTSIDE_REFERENCES`); the application composing them adds the foreign keys. Jobs, invoices,
  credits and emails are the application's: every change calls the injected `onEvent` in its own transaction. Only
  file-web-library's `FileLink` is imported (the document's link, which never prefetches the stored file).
- **Agent-first:** every action is a declared operation (`createReferralOperations`) with zod schemas.
- **Screens** in English and Portuguese, made of `@sharadox/interface-web-library`'s pieces: the staff's Referral
  Codes, Commissions and Payouts sections, the referrer's Your Referrals, and the coupon field of a quotation page or a
  contact form.
- **Consent:** the code that arrived by link is remembered in a cookie only once the visitor has consented to the
  category the site names, through `@sharadox/consent-web-library` (and forgotten when they withdraw it).

## Configuration

Where the tables go is given to `migrateReferral`:

| Option       | Default                       | Meaning                                                       |
| ------------ | ----------------------------- | ------------------------------------------------------------- |
| `schema`     | `platform`                    | The schema of the tables (made when missing)                  |
| `actorTable` | `account.application_account` | Whoever acts, which the audit columns `created_by`… reference |

Give the same options every time: the migrations are checksummed and recorded in `<schema>.referral_migration`. Who
acts is the transaction setting `<schema>.actor` (account-web-library's `asActor` sets it); unset means a system job.
The functions run with the schema first in the connection's search path (`createDatabase({ schema: "platform" })`).

The functions take `ReferralOptions`:

```ts
const options: ReferralOptions = {
  currency: "EUR",
  timeZone: "Europe/Lisbon",
  // A new code's terms, unless told: both ways, 5% off, 5% earned.
  defaults: { ways: ["link", "coupon"], discount: { basisPoints: 500 }, earning: { basisPoints: 500 } },
  payoutKinds: ["cash", "credit"],
  // Taken off cash payouts (a receipt's withholding); none unless told. Ask the accountant.
  withholdingBasisPoints: 2300,
  // How many referrals a code has made (the platform's job_referral rows): for use limits.
  countUses: (transaction, referralCodeId) => countJobReferrals(transaction, referralCodeId),
  onEvent: async (event, transaction) => {
    /* commission-earned: tell the referrer; commission-payout-paid with credit: add the credit… */
  },
};
```

| Option                   | Meaning                                                                                                     |
| ------------------------ | ----------------------------------------------------------------------------------------------------------- |
| `currency`               | The company's currency: every amount is in it                                                               |
| `timeZone`               | The company's time zone: "today" for last days and states                                                   |
| `now`                    | The clock (tests)                                                                                           |
| `defaults`               | A new code's ways, discount and earning (`DEFAULT_REFERRAL_TERMS` unless told: both ways, nothing, nothing) |
| `payoutKinds`            | How payouts may pay (both unless told)                                                                      |
| `withholdingBasisPoints` | What cash payouts withhold (0 unless told)                                                                  |
| `countUses`              | How many referrals a code made; without it, a code with a use limit counts as used up                       |
| `random`                 | The randomness of suggested codes (tests)                                                                   |
| `onEvent`                | Told of every change, in the change's transaction                                                           |

## The model

| Thing         | Tables                                                                                                                                                                                   | States                                        |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| Referral code | `referral_code` (+ `_link`, `_coupon`: at least one; `_discount_percentage`/`_discount_amount`, `_earning_percentage`/`_earning_amount`: one each; `_expiry`, `_use_limit`, `_disabled`) | active, disabled, expired (past its last day) |
| Commission    | `commission` (+ `_earning_percentage`/`_earning_amount`: the earning it was made with; `_earned`, `_canceled`)                                                                           | pending, earned, in-payout, paid, canceled    |
| Payout        | `commission_payout` (+ `_cash` with withholding and net, or `_credit`; `_document`, `_paid`), `commission_payout_line` (one per commission)                                              | unpaid, paid                                  |

A code is stored in capitals, unique whatever the case. `referral_code.referrer_party_id`,
`commission_payout.referrer_party_id` and `commission_payout_document.file_id` name other libraries' things by id
(`REFERRAL_OUTSIDE_REFERENCES`, each `restrict`).

The flow, as the application runs it:

1. **Arrive:** a visitor comes by link (`ReferralLinkRemember` remembers the code, with consent) or types the code
   (`ReferralCodeField`). The server checks it with `checkReferralCode` (`referral-code-check`): the way it arrived,
   disabled, expired, used up, the client's own. The discount is `calculateReferralDiscount(code.discount, total)`.
2. **Make the commission:** when the work is accepted, `createCommission(database, { referralCodeId, baseAmount })`
   (none when it comes to zero); `updateCommission` recomputes it while pending if the total changes, and `adjustCommission` (`commission-adjust`) after a refund, earned too, until it is in a payout.
3. **Earn it** when the work is paid: `earnCommission`; or cancel it (`cancelCommission`, with a reason).
4. **Pay out** one referrer's earned commissions: `createCommissionPayout` (cash or credit), the referrer's document
   (`setCommissionPayoutDocument`), then `payCommissionPayout`. An unpaid payout may be deleted, freeing its
   commissions.

## For the owner and the lawyer

- **The referral cookie** is treated as needing consent (the site names the category) until the lawyer says it is
  strictly necessary or not.
- **Credit payouts:** how a credit is taxed and invoiced (a discount on the next invoice or a separate document).
- **Cash payouts:** which document a referrer gives (receipt, green receipt, invoice) and the withholding rate, by
  the referrer's situation; the library takes one rate in options.
