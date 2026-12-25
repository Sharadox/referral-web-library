"use client";
import { useMemo, useState } from "react";
import { Button } from "@sharadox/interface-web-library/button";
import { Card } from "@sharadox/interface-web-library/card";
import { CopyButton } from "@sharadox/interface-web-library/copy-button";
import { StatusBadge } from "@sharadox/interface-web-library/status-badge";
import { useScreenAction } from "@sharadox/interface-web-library/screen-action";
import { ReferralCodeForm } from "@sharadox/referral-web-library/referral-code-form";
import { REFERRAL_CODE_TONE } from "@sharadox/referral-web-library/referral-tone";
import {
  discountWords,
  earningWords,
  explainReferralRefusal,
  formatDay,
  REFERRAL_WORDS,
  say,
  stateWords,
  wayWords,
} from "@sharadox/referral-web-library/referral-words";
import styles from "./index.module.scss";
import type { ReferralCodeCardProperties } from "@sharadox/referral-web-library/referral-code-card/type";
import type { ReferralCode } from "@sharadox/referral-web-library/referral/type";
import type { ScreenAnswer } from "@sharadox/interface-web-library/screen-action/type";

/**
 * One referral code on a card: the code (with a copy button), its state, its referrer when named, how it may arrive,
 * what it gives and earns ("5% Off", "Earns 5%"), its last day and use limit, and the referrer's link (with a copy
 * button) when the code allows links; for staff, Edit (the form in place, then Save and Cancel), Disable and Enable,
 * shown when their handlers are given. A change shows at once with a loader and goes back if the server refuses;
 * every result shows a notification.
 *
 * @example
 * <ReferralCodeCard locale="pt" currency="EUR" today={today} code={code} linkAddress={link} onSave={save} onDisable={disable} />
 */
export function ReferralCodeCard(properties: ReferralCodeCardProperties) {
  const { locale, currency, today, code, referrerName, linkAddress, onSave, onDisable, onEnable } = properties;
  const words = useMemo(
    () => ({
      done: say(REFERRAL_WORDS.common.done, locale),
      failed: say(REFERRAL_WORDS.common.failed, locale),
      explain: (refusal: { reason: string }) => explainReferralRefusal(refusal, locale),
    }),
    [locale],
  );
  const run = useScreenAction(words);
  const [editing, setEditing] = useState(false);
  // What shows at once while the server answers, for as long as the code is still the one it was.
  const [moving, setMoving] = useState<{ from: ReferralCode; to: ReferralCode } | null>(null);
  const shown = moving?.from === code ? moving.to : code;
  const pending = moving?.from === code;
  // The server's refusal of the last Save, shown on its field while the form stays open as typed.
  const [refusal, setRefusal] = useState<ScreenAnswer>(null);
  const move = async (to: ReferralCode, action: () => Promise<ScreenAnswer>, done: string) => {
    setMoving({ from: code, to });
    const kept = await run(action, done);
    if (!kept) setMoving(null);
    return kept;
  };
  const copy = (value: string) => (
    <CopyButton
      value={value}
      label={say(REFERRAL_WORDS.common.copy, locale)}
      copiedLabel={say(REFERRAL_WORDS.common.copied, locale)}
    />
  );
  const actions = !editing && (onSave || onDisable || onEnable) && (
    <div className={styles.actions}>
      {onSave && (
        <Button
          look="secondary"
          icon="pencil"
          disabled={pending}
          onClick={() => {
            setRefusal(null);
            setEditing(true);
          }}
        >
          {say(REFERRAL_WORDS.common.edit, locale)}
        </Button>
      )}
      {onDisable && !shown.disabledAt && (
        <Button
          look="plain"
          disabled={pending}
          onClick={() =>
            move(
              { ...code, state: "disabled", disabledAt: new Date() },
              onDisable,
              say(REFERRAL_WORDS.code.disabledText, locale),
            )
          }
        >
          {say(REFERRAL_WORDS.code.disable, locale)}
        </Button>
      )}
      {onEnable && shown.disabledAt && (
        <Button
          look="plain"
          disabled={pending}
          onClick={() =>
            move({ ...code, state: "active", disabledAt: null }, onEnable, say(REFERRAL_WORDS.code.enabledText, locale))
          }
        >
          {say(REFERRAL_WORDS.code.enable, locale)}
        </Button>
      )}
    </div>
  );

  return (
    <Card title={shown.code} description={null} action={actions}>
      {editing ? (
        <ReferralCodeForm
          locale={locale}
          currency={currency}
          today={today}
          code={shown}
          onCancel={() => setEditing(false)}
          pending={pending}
          refusal={refusal}
          onSubmit={async (value) => {
            // Shown at once, the form open and waiting: done, it closes; refused, it stays as typed.
            let answer = null as ScreenAnswer;
            setRefusal(null);
            const done = await move(
              { ...code, ...value, code: value.code?.trim().toUpperCase() ?? code.code },
              async () => (answer = await onSave!(value)),
              say(REFERRAL_WORDS.code.saved, locale),
            );
            setRefusal(answer);
            setEditing(!done);
          }}
        />
      ) : (
        <div className={styles.code} aria-busy={pending || undefined}>
          <div className={styles.actions}>
            <StatusBadge tone={REFERRAL_CODE_TONE[shown.state]}>{stateWords("code", shown.state, locale)}</StatusBadge>
            {copy(shown.code)}
          </div>
          <dl className={styles.details}>
            {referrerName && (
              <div>
                <dt>{say(REFERRAL_WORDS.code.referrer, locale)}</dt>
                <dd>{referrerName}</dd>
              </div>
            )}
            <div>
              <dt>{say(REFERRAL_WORDS.code.ways, locale)}</dt>
              <dd>{shown.ways.map((way) => wayWords(way, locale)).join(" · ")}</dd>
            </div>
            <div>
              <dt>{say(REFERRAL_WORDS.code.discount, locale)}</dt>
              <dd>{discountWords(shown.discount, locale)}</dd>
            </div>
            <div>
              <dt>{say(REFERRAL_WORDS.code.earning, locale)}</dt>
              <dd>{earningWords(shown.earning, locale)}</dd>
            </div>
            {shown.expiryDate && (
              <div>
                <dt>{say(REFERRAL_WORDS.code.expiryDate, locale)}</dt>
                <dd>{formatDay(shown.expiryDate, locale)}</dd>
              </div>
            )}
            {shown.useLimit !== null && (
              <div>
                <dt>{say(REFERRAL_WORDS.code.useLimit, locale)}</dt>
                <dd>{say(REFERRAL_WORDS.code.uses, locale, { count: String(shown.useLimit) })}</dd>
              </div>
            )}
            {linkAddress && shown.ways.includes("link") && (
              <div>
                <dt>{say(REFERRAL_WORDS.code.link, locale)}</dt>
                <dd>
                  <span className={styles.link}>{linkAddress}</span>
                  {copy(linkAddress)}
                </dd>
              </div>
            )}
          </dl>
        </div>
      )}
    </Card>
  );
}
