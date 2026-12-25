"use client";
import { Suspense, use, useMemo, useState } from "react";
import { Button } from "@sharadox/interface-web-library/button";
import { EmptyState } from "@sharadox/interface-web-library/empty-state";
import { SkeletonValue } from "@sharadox/interface-web-library/skeleton-value";
import { useScreenAction } from "@sharadox/interface-web-library/screen-action";
import { ReferralCodeCard } from "@sharadox/referral-web-library/referral-code-card";
import { ReferralCodeForm } from "@sharadox/referral-web-library/referral-code-form";
import { explainReferralRefusal, REFERRAL_WORDS, say } from "@sharadox/referral-web-library/referral-words";
import { SectionFrame } from "@sharadox/referral-web-library/section-frame";
import styles from "./index.module.scss";
import type { ReferralCodeSectionProperties } from "@sharadox/referral-web-library/referral-code-section/type";
import type { ReferralCode } from "@sharadox/referral-web-library/referral/type";
import type { ScreenAnswer } from "@sharadox/interface-web-library/screen-action/type";

type Shown = Omit<ReferralCodeSectionProperties, "codes"> & { codes: readonly ReferralCode[] | undefined };

/** The section: Add Code first (staff), then one card per code. */
function SectionView(properties: Shown) {
  const { locale, currency, today, codes, defaults, referrers, referrerName, linkAddress } = properties;
  const { onCreate, onSave, onDisable, onEnable } = properties;
  const words = useMemo(
    () => ({
      done: say(REFERRAL_WORDS.common.done, locale),
      failed: say(REFERRAL_WORDS.common.failed, locale),
      explain: (refusal: { reason: string }) => explainReferralRefusal(refusal, locale),
    }),
    [locale],
  );
  const run = useScreenAction(words);
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  // The server's refusal of the last Save, shown on its field with everything typed kept.
  const [refusal, setRefusal] = useState<ScreenAnswer>(null);
  const add = onCreate && (
    <Button
      look="secondary"
      icon="plus"
      disabled={codes === undefined || adding}
      onClick={() => {
        setRefusal(null);
        setAdding(true);
      }}
    >
      {say(REFERRAL_WORDS.code.add, locale)}
    </Button>
  );
  return (
    <SectionFrame
      title={say(REFERRAL_WORDS.code.codes, locale)}
      description={say(REFERRAL_WORDS.code.codesText, locale)}
      action={add}
    >
      <div className={styles.section}>
        {adding && (
          <ReferralCodeForm
            locale={locale}
            currency={currency}
            today={today}
            defaults={defaults}
            referrers={referrers}
            onCancel={() => setAdding(false)}
            pending={saving}
            refusal={refusal}
            onSubmit={async (value) => {
              // The form stays open, waiting: done, it closes; refused, it stays as typed.
              let answer = null as ScreenAnswer;
              setRefusal(null);
              setSaving(true);
              const done = await run(
                async () => (answer = await onCreate!(value)),
                say(REFERRAL_WORDS.code.added, locale),
              );
              setSaving(false);
              setRefusal(answer);
              setAdding(!done);
            }}
          />
        )}
        {codes === undefined ? (
          <SkeletonValue width="24ch" label={say(REFERRAL_WORDS.common.loading, locale)} />
        ) : codes.length === 0 ? (
          <EmptyState
            compact
            icon="gift"
            title={say(REFERRAL_WORDS.code.noCodes, locale)}
            description={say(REFERRAL_WORDS.code.noCodesText, locale)}
          />
        ) : (
          <ul className={styles.list}>
            {codes.map((code) => (
              <li key={code.id}>
                <ReferralCodeCard
                  locale={locale}
                  currency={currency}
                  today={today}
                  code={code}
                  referrerName={referrerName?.(code)}
                  linkAddress={linkAddress?.(code)}
                  onSave={onSave && ((value) => onSave(code, value))}
                  onDisable={onDisable && (() => onDisable(code))}
                  onEnable={onEnable && (() => onEnable(code))}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </SectionFrame>
  );
}

/** The section once its codes are there. */
function LoadedSection({ codes, ...properties }: ReferralCodeSectionProperties) {
  return <SectionView {...properties} codes={codes instanceof Promise ? use(codes) : codes} />;
}

/**
 * The Referral Codes section (staff): Add Code first (the code's form, with the referrer to choose when `referrers`
 * are given), then one `ReferralCodeCard` per code, each with the actions given (Edit, Disable, Enable). A code added
 * shows once the server has made it, with a loader on Add Code until then; every result shows a notification. While
 * the codes are on their way, a skeleton and Add disabled.
 *
 * @example
 * <ReferralCodeSection locale="pt" currency="EUR" today={today} codes={list()} defaults={terms} referrers={referrers} onCreate={create} />
 */
export function ReferralCodeSection(properties: ReferralCodeSectionProperties) {
  return (
    <Suspense fallback={<SectionView {...properties} codes={undefined} />}>
      <LoadedSection {...properties} />
    </Suspense>
  );
}
