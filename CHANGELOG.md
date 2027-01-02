# Changelog

What changed in each version of `@sharadox/referral-web-library`, newest first.

## 0.1.18

Documentation from its JSDoc: documentation.json, llms.txt and a short README, written by documentation-generate; a shorter agent guide.

## 0.1.17

interface-web-library 0.5.13: on a phone a card's buttons share the row even when drawn wide.

## 0.1.16

interface-web-library 0.5.12: a card's actions on one row, open lists never painted over.

## 0.1.15

One copy of each library: interface 0.5.11, money 0.1.10, qr-code 0.1.10, file 0.1.13.

## 0.1.14

Titled cards and sections say what they are, in plain words (English and Portuguese); a unit test checks none goes without. Interface 0.5.10, money 0.1.9.

## 0.1.13

interface-web-library 0.5.9 (notifications above dialogs) and the builds using it.

## 0.1.12

Built with interface-web-library 0.5.8-development.69 and the newest file and money builds.

## 0.1.11

Add Code, Edit and Set Document keep their forms open while the server answers (Save shows its loader): a refused one stays as typed, the refusal on its field, instead of closing and losing it.

## 0.1.10

Uses interface-web-library 0.5.7-development.66, file-web-library 0.1.9-development.32 and money-web-library 0.1.6-development.24, so every library of the platform installs one copy of them.

## 0.1.9

Uses the newest development builds (web-library 0.12.1-development.75, interface-web-library 0.5.5-development.59 and the libraries below them), so the Luis Pires Decor sites install one copy of each.

## 0.1.8

CommissionSection and CommissionPayoutSection take hideTitle (SectionFrame an optional title), for a page whose section heading already names them.

## 0.1.7

Uses interface-web-library 0.5.4-development.56 (and money-web-library 0.1.4-development.17, file-web-library 0.1.7-development.25 where it uses them), so the platform installs one copy of each.

## 0.1.6

The payout's document link is file-web-library's FileLink (its own copy removed).

## 0.1.5

The payout document's link never prefetches its file (the prefetch was refused by CORS).

## 0.1.4

interface-web-library 0.5.3: one copy.

## 0.1.3

Commissions adjusted after a refund: `adjustCommission` and the `commission-adjust` operation recompute a pending or earned commission on a lower base until it is in a payout (migration `0002-commission-adjust` lets an earned commission's amount change until then); `recomputeCommission` is the shared step `updateCommission` uses too.

## 0.1.2

Its sections are SectionFrames (a heading and its actions, wrapping on a phone, then the cards), never a card holding cards; label and value grids keep labels to 40% of the width and wrap a value's buttons; a code's link takes what its line leaves and its copy button keeps its size. New: section-frame (SectionFrame). Moves to interface-web-library 0.5.2-development.50 and money-web-library 0.1.2-development.11, the one interface build every site shares.

## 0.1.1

Pins the platform's shared development builds: interface-web-library 0.5.0-development.43 and money-web-library 0.1.1-development.7, so every platform library gets one copy of each.

## 0.1.0

Referrals: codes arriving by link or typed as a coupon, the client's discount and the referrer's earning (a percentage
or a fixed amount, zero allowed), last days and use limits; commissions (pending, earned, in a payout, paid, canceled)
keeping the earning they were made with; payouts in cash (withholding, the referrer's document) or credit; the
operations for agents; the remembered link code behind consent; and the screens (Referral Codes, Commissions,
Payouts, Your Referrals, the coupon field) in English and Portuguese. Started from the Sharadox library template.
