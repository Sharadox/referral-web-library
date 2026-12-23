"use client";
import { useId, useState } from "react";
import { Button } from "@sharadox/interface-web-library/button";
import { Checkbox } from "@sharadox/interface-web-library/checkbox";
import { DateField } from "@sharadox/interface-web-library/date-field";
import { NumberField } from "@sharadox/interface-web-library/number-field";
import { Select } from "@sharadox/interface-web-library/select";
import { TextField } from "@sharadox/interface-web-library/text-field";
import { createMoney } from "@sharadox/money-web-library/money";
import { MoneyField } from "@sharadox/money-web-library/money-field";
import {
  DEFAULT_REFERRAL_TERMS,
  REFERRAL_CODE_MAXIMUM_LENGTH,
  REFERRAL_WAYS,
} from "@sharadox/referral-web-library/referral";
import { isPercentage } from "@sharadox/referral-web-library/referral-value";
import {
  dateFieldWords,
  explainReferralRefusal,
  numberFieldWords,
  REFERRAL_LOCALE_TAGS,
  REFERRAL_WORDS,
  say,
  wayWords,
} from "@sharadox/referral-web-library/referral-words";
import styles from "./index.module.scss";
import type { ReferralCodeFormProperties } from "@sharadox/referral-web-library/referral-code-form/type";
import type { ReferralLocale } from "@sharadox/referral-web-library/referral-words/type";
import type { Money, ReferralValue, ReferralWay } from "@sharadox/referral-web-library/referral/type";

/** A value as the form keeps it while typed: its kind, the percentage typed (5 for 5%) and the amount typed. */
interface ValueDraft {
  kind: "percentage" | "amount";
  percent: number | null;
  amount: Money | null;
}

const draftOf = (value: ReferralValue, currency: string): ValueDraft =>
  isPercentage(value)
    ? { kind: "percentage", percent: value.basisPoints / 100, amount: null }
    : { kind: "amount", percent: null, amount: createMoney(value.amount.amount, currency) };

/** The value a draft sends: empty counts as zero (zero is a value). */
const valueOf = (draft: ValueDraft, currency: string): ReferralValue =>
  draft.kind === "percentage"
    ? { basisPoints: Math.round((draft.percent ?? 0) * 100) }
    : { amount: draft.amount ?? createMoney(0, currency) };

/** A discount's or an earning's fields: a percentage or a fixed amount, and how much. */
function ValueFields({
  label,
  draft,
  onChange,
  locale,
  currency,
}: {
  label: string;
  draft: ValueDraft;
  onChange: (draft: ValueDraft) => void;
  locale: ReferralLocale;
  currency: string;
}) {
  const tag = REFERRAL_LOCALE_TAGS[locale];
  return (
    <fieldset className={styles.group}>
      <legend>{label}</legend>
      <Select
        label={label}
        value={draft.kind}
        options={[
          { value: "percentage", label: say(REFERRAL_WORDS.code.percentage, locale) },
          { value: "amount", label: say(REFERRAL_WORDS.code.amount, locale) },
        ]}
        onChange={(kind) => onChange({ ...draft, kind: kind as ValueDraft["kind"] })}
      />
      {draft.kind === "percentage" ? (
        <NumberField
          label={say(REFERRAL_WORDS.code.percentage, locale)}
          words={numberFieldWords(locale)}
          locale={tag}
          value={draft.percent}
          onChange={(percent) => onChange({ ...draft, percent })}
          min={0}
          max={100}
          step={0.5}
          decimals={2}
          suffix="%"
        />
      ) : (
        <MoneyField
          label={say(REFERRAL_WORDS.code.amount, locale)}
          currency={currency}
          locale={tag}
          defaultValue={draft.amount ?? undefined}
          onValueChange={(amount) => onChange({ ...draft, amount })}
          invalidError={say(REFERRAL_WORDS.common.invalidAmount, locale)}
        />
      )}
    </fieldset>
  );
}

/** The field each refusal of a code's Save is about. */
const REFUSAL_FIELD: Record<string, string> = {
  "code-invalid": "code",
  "code-taken": "code",
  "date-invalid": "expiry-date",
  "use-limit-invalid": "use-limit",
};
/**
 * A code's form, for a new code or an edited one: its text (left empty, one is made), how it may arrive (by link, typed
 * as a coupon, or both), what the client gets and what the referrer earns (each a percentage or a fixed amount, zero
 * allowed), its last day and use limit (both optional), and the referrer when `referrers` are given. Save sends the
 * value; the server checks it again.
 *
 * @example
 * <ReferralCodeForm locale="pt" currency="EUR" today="2027-01-05" defaults={terms} onSubmit={save} onCancel={close} />
 */
export function ReferralCodeForm({
  locale,
  currency,
  today,
  code,
  defaults = DEFAULT_REFERRAL_TERMS,
  referrers,
  onSubmit,
  onCancel,
  pending = false,
  refusal = null,
}: ReferralCodeFormProperties) {
  /** The refusal's words on the field it is about. */
  const errorOn = (field: string) =>
    refusal && REFUSAL_FIELD[refusal.reason] === field ? explainReferralRefusal(refusal, locale) : null;
  const id = useId();
  const [ways, setWays] = useState<readonly ReferralWay[]>(code?.ways ?? defaults.ways);
  const [discount, setDiscount] = useState(() => draftOf(code?.discount ?? defaults.discount, currency));
  const [earning, setEarning] = useState(() => draftOf(code?.earning ?? defaults.earning, currency));
  const [useLimit, setUseLimit] = useState<number | null>(code?.useLimit ?? null);
  const [referrer, setReferrer] = useState(referrers?.[0]?.value);
  const [waysError, setWaysError] = useState<string | null>(null);
  const toggle = (way: ReferralWay, on: boolean) => {
    setWaysError(null);
    setWays((current) => REFERRAL_WAYS.filter((one) => (one === way ? on : current.includes(one))));
  };
  return (
    <form
      className={styles.form}
      aria-label={say(REFERRAL_WORDS.code.code, locale)}
      onSubmit={(event) => {
        event.preventDefault();
        if (ways.length === 0) {
          setWaysError(explainReferralRefusal({ reason: "ways-invalid" }, locale));
          return;
        }
        const data = new FormData(event.currentTarget);
        // Both fields are always in the form.
        const text = (data.get("code") as string).trim();
        const expiryDate = data.get("expiryDate") as string;
        onSubmit({
          ...(text ? { code: text } : {}),
          ways: [...ways],
          discount: valueOf(discount, currency),
          earning: valueOf(earning, currency),
          expiryDate: expiryDate || null,
          useLimit,
          ...(referrers && referrer ? { referrerPartyId: referrer } : {}),
        });
      }}
    >
      {referrers && (
        <Select
          label={say(REFERRAL_WORDS.code.referrer, locale)}
          options={referrers}
          value={referrer}
          onChange={setReferrer}
        />
      )}
      <TextField
        label={say(REFERRAL_WORDS.code.code, locale)}
        name="code"
        defaultValue={code?.code}
        maxLength={REFERRAL_CODE_MAXIMUM_LENGTH}
        autoCapitalize="characters"
        spellCheck={false}
        hint={say(REFERRAL_WORDS.code.codeHint, locale)}
        required={code !== undefined}
        error={errorOn("code")}
      />
      <fieldset className={styles.group} aria-describedby={waysError ? `${id}-ways` : undefined}>
        <legend>{say(REFERRAL_WORDS.code.ways, locale)}</legend>
        <div className={styles.row}>
          {REFERRAL_WAYS.map((way) => (
            <Checkbox
              key={way}
              label={wayWords(way, locale)}
              checked={ways.includes(way)}
              onChange={(event) => toggle(way, event.currentTarget.checked)}
            />
          ))}
        </div>
        {waysError && (
          <p id={`${id}-ways`} className={styles.error} role="alert">
            {waysError}
          </p>
        )}
      </fieldset>
      <ValueFields
        label={say(REFERRAL_WORDS.code.discount, locale)}
        draft={discount}
        onChange={setDiscount}
        locale={locale}
        currency={currency}
      />
      <ValueFields
        label={say(REFERRAL_WORDS.code.earning, locale)}
        draft={earning}
        onChange={setEarning}
        locale={locale}
        currency={currency}
      />
      <DateField
        label={say(REFERRAL_WORDS.code.expiryDate, locale)}
        name="expiryDate"
        words={dateFieldWords(locale)}
        locale={REFERRAL_LOCALE_TAGS[locale]}
        defaultValue={code?.expiryDate ?? ""}
        min={today}
        today={today}
        error={errorOn("expiry-date")}
      />
      <NumberField
        label={say(REFERRAL_WORDS.code.useLimit, locale)}
        words={numberFieldWords(locale)}
        locale={REFERRAL_LOCALE_TAGS[locale]}
        value={useLimit}
        onChange={setUseLimit}
        min={1}
        step={1}
        error={errorOn("use-limit")}
      />
      <div className={styles.buttons}>
        <Button type="button" look="plain" onClick={onCancel}>
          {say(REFERRAL_WORDS.common.cancel, locale)}
        </Button>
        <Button type="submit" look="primary" pending={pending} pendingLabel={say(REFERRAL_WORDS.common.saving, locale)}>
          {say(REFERRAL_WORDS.common.save, locale)}
        </Button>
      </div>
    </form>
  );
}
