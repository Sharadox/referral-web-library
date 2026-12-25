"use client";
import { Suspense, use, useMemo, useState } from "react";
import { Button } from "@sharadox/interface-web-library/button";
import { Card } from "@sharadox/interface-web-library/card";
import { CopyButton } from "@sharadox/interface-web-library/copy-button";
import { EmptyState } from "@sharadox/interface-web-library/empty-state";
import { SkeletonValue } from "@sharadox/interface-web-library/skeleton-value";
import { useScreenAction } from "@sharadox/interface-web-library/screen-action";
import { formatMoney } from "@sharadox/money-web-library/money-format";
import {
  discountWords,
  earningWords,
  explainReferralRefusal,
  formatDay,
  REFERRAL_LOCALE_TAGS,
  REFERRAL_WORDS,
  say,
} from "@sharadox/referral-web-library/referral-words";
import styles from "./index.module.scss";
import type { YourReferralSectionProperties } from "@sharadox/referral-web-library/your-referral-section/type";
import type { ReferralCode, ReferrerSummary } from "@sharadox/referral-web-library/referral/type";
import type { ReferralLocale } from "@sharadox/referral-web-library/referral-words/type";

const SUMMARY_ROWS = [
  ["pending", "pending"],
  ["earned", "earned"],
  ["inPayout", "inPayout"],
  ["paid", "paid"],
  ["withheld", "withheld"],
] as const satisfies readonly (readonly [keyof ReferrerSummary, keyof typeof REFERRAL_WORDS.own])[];

/** One copyable value: the value, then its copy button. */
function Copyable({ value, locale, monospace }: { value: string; locale: ReferralLocale; monospace?: boolean }) {
  return (
    <>
      <span className={monospace ? styles.link : styles.code}>{value}</span>
      <CopyButton
        value={value}
        label={say(REFERRAL_WORDS.common.copy, locale)}
        copiedLabel={say(REFERRAL_WORDS.common.copied, locale)}
      />
    </>
  );
}

/** The referrer's codes: each with its copy button, its link when it allows links, and what it gives and earns. */
function Codes({
  locale,
  codes,
  linkAddress,
  onAsk,
}: Omit<YourReferralSectionProperties, "codes" | "summary"> & { codes: readonly ReferralCode[] }) {
  const words = useMemo(
    () => ({
      done: say(REFERRAL_WORDS.common.done, locale),
      failed: say(REFERRAL_WORDS.common.failed, locale),
      explain: (refusal: { reason: string }) => explainReferralRefusal(refusal, locale),
    }),
    [locale],
  );
  const run = useScreenAction(words);
  const [asked, setAsked] = useState<"no" | "asking" | "yes">("no");
  const active = codes.filter((code) => code.state === "active");
  if (active.length === 0) {
    const ask = async () => {
      setAsked("asking");
      setAsked((await run(onAsk!, say(REFERRAL_WORDS.own.asked, locale))) ? "yes" : "no");
    };
    return (
      <EmptyState
        compact
        icon="gift"
        title={say(REFERRAL_WORDS.own.noCode, locale)}
        description={say(REFERRAL_WORDS.own.noCodeText, locale)}
        action={
          onAsk && (
            <Button
              look="primary"
              icon="gift"
              disabled={asked !== "no"}
              pending={asked === "asking"}
              pendingLabel={say(REFERRAL_WORDS.common.loading, locale)}
              onClick={ask}
            >
              {say(REFERRAL_WORDS.own.ask, locale)}
            </Button>
          )
        }
      />
    );
  }
  return (
    <ul className={styles.list}>
      {active.map((code) => {
        const link = code.ways.includes("link") ? linkAddress?.(code) : undefined;
        return (
          <li key={code.id}>
            <dl className={styles.details}>
              <div>
                <dt>{say(REFERRAL_WORDS.own.code, locale)}</dt>
                <dd>
                  {code.ways.includes("coupon") ? (
                    <Copyable value={code.code} locale={locale} />
                  ) : (
                    <span className={styles.code}>{code.code}</span>
                  )}
                </dd>
              </div>
              {link && (
                <div>
                  <dt>{say(REFERRAL_WORDS.own.link, locale)}</dt>
                  <dd>
                    <Copyable value={link} locale={locale} monospace />
                  </dd>
                </div>
              )}
              <div>
                <dt>{say(REFERRAL_WORDS.own.gives, locale)}</dt>
                <dd>{discountWords(code.discount, locale)}</dd>
              </div>
              <div>
                <dt>{say(REFERRAL_WORDS.own.earns, locale)}</dt>
                <dd>{earningWords(code.earning, locale)}</dd>
              </div>
              {code.expiryDate && (
                <div>
                  <dt>{say(REFERRAL_WORDS.code.expiryDate, locale)}</dt>
                  <dd>{formatDay(code.expiryDate, locale)}</dd>
                </div>
              )}
            </dl>
          </li>
        );
      })}
    </ul>
  );
}

/** The referrer's totals; skeletons the size of each value while they are on their way. */
function Summary({ locale, summary }: { locale: ReferralLocale; summary: ReferrerSummary | undefined }) {
  const tag = REFERRAL_LOCALE_TAGS[locale];
  return (
    <dl className={styles.details}>
      {SUMMARY_ROWS.map(([key, label]) => (
        <div key={key}>
          <dt>{say(REFERRAL_WORDS.own[label], locale)}</dt>
          <dd className={styles.amount}>
            {summary ? (
              formatMoney(summary[key] as ReferrerSummary["paid"], tag)
            ) : (
              <SkeletonValue width="8ch" label={say(REFERRAL_WORDS.common.loading, locale)} />
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function LoadedCodes({ codes, ...properties }: Omit<YourReferralSectionProperties, "summary">) {
  return <Codes {...properties} codes={codes instanceof Promise ? use(codes) : codes} />;
}

function LoadedSummary({ locale, summary }: Pick<YourReferralSectionProperties, "locale" | "summary">) {
  return <Summary locale={locale} summary={summary instanceof Promise ? use(summary) : summary} />;
}

/**
 * Your Referrals, the referrer's own section: their active codes (each with a copy button when it may be typed, its
 * link with a copy button when it may arrive by link, what it gives and what they earn, its last day), or Ask for a Code
 * when they have none (shown when `onAsk` is given); then their totals: not yet earned, earned, being paid, paid and
 * tax withheld. Each part shows at once and streams its values in. Their commissions and payouts are
 * `CommissionSection` and `CommissionPayoutSection` without actions, beside it.
 *
 * @example
 * <YourReferralSection locale="pt" codes={codes()} summary={summary()} linkAddress={(code) => writeReferralAddress(home, code.code)} onAsk={ask} />
 */
export function YourReferralSection({ summary, ...properties }: YourReferralSectionProperties) {
  const { locale } = properties;
  return (
    <Card title={say(REFERRAL_WORDS.own.title, locale)} description={say(REFERRAL_WORDS.own.text, locale)}>
      <div className={styles.section}>
        <Suspense fallback={<SkeletonValue width="24ch" label={say(REFERRAL_WORDS.common.loading, locale)} />}>
          <LoadedCodes {...properties} />
        </Suspense>
        <Suspense fallback={<Summary locale={locale} summary={undefined} />}>
          <LoadedSummary locale={locale} summary={summary} />
        </Suspense>
      </div>
    </Card>
  );
}
