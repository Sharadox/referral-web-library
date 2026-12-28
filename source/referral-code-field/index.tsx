"use client";
import { useEffect, useRef, useState } from "react";
import { Button } from "@sharadox/interface-web-library/button";
import { TextField } from "@sharadox/interface-web-library/text-field";
import { REFERRAL_CODE_MAXIMUM_LENGTH } from "@sharadox/referral-web-library/referral";
import { normalizeReferralCode } from "@sharadox/referral-web-library/referral-code-text";
import { readRememberedReferralCode } from "@sharadox/referral-web-library/referral-remember";
import {
  discountWords,
  explainReferralRefusal,
  REFERRAL_WORDS,
  say,
} from "@sharadox/referral-web-library/referral-words";
import styles from "./index.module.scss";
import type {
  ReferralCodeApplied,
  ReferralCodeFieldProperties,
} from "@sharadox/referral-web-library/referral-code-field/type";

/**
 * The coupon field of a quotation page or a contact form: the visitor types a code (or finds the one remembered from a
 * referral link already applied) and presses Apply; the site checks it (`onApply`), and the field shows what it gives
 * ("5% Off") with Remove Code, or why it can't be used. The applied code goes with the form in a hidden input; the
 * server checks it again when the form arrives.
 *
 * @example
 * <ReferralCodeField locale="pt" onApply={(code) => checkCode(code)} onChange={setDiscount} />
 */
export function ReferralCodeField({
  locale,
  name = "referralCode",
  onApply,
  onChange,
  defaultCode,
  remembered = {},
  disabled,
}: ReferralCodeFieldProperties) {
  const [text, setText] = useState(defaultCode ?? "");
  const [applied, setApplied] = useState<ReferralCodeApplied | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const started = useRef(false);
  const apply = async (code: string) => {
    const typed = normalizeReferralCode(code);
    if (!typed) return;
    setText(typed);
    setPending(true);
    setError(null);
    const answer = await onApply(typed).catch(() => ({ reason: "failed" }));
    setPending(false);
    if ("reason" in answer) {
      setError(
        answer.reason === "failed" ? say(REFERRAL_WORDS.common.failed, locale) : explainReferralRefusal(answer, locale),
      );
      return;
    }
    setApplied(answer);
    setText(answer.code);
    onChange?.(answer);
  };
  const remove = () => {
    setApplied(null);
    setText("");
    onChange?.(null);
  };
  // The code to start from is applied once, when the field first shows (the remembered one only in the browser).
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const code = defaultCode ?? (remembered === false ? null : readRememberedReferralCode(remembered));
    if (code) void Promise.resolve(code).then(apply);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- applied once, on the first render
  }, []);
  return (
    <div className={styles.field}>
      <input type="hidden" name={name} value={applied?.code ?? ""} />
      <div className={styles.row}>
        <TextField
          label={say(REFERRAL_WORDS.code.code, locale)}
          value={text}
          onChange={(event) => {
            setText(event.currentTarget.value);
            setError(null);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              void apply(text);
            }
          }}
          maxLength={REFERRAL_CODE_MAXIMUM_LENGTH}
          autoCapitalize="characters"
          spellCheck={false}
          readOnly={applied !== null}
          disabled={disabled}
          hint={applied ? discountWords(applied.discount, locale) : say(REFERRAL_WORDS.code.fieldHint, locale)}
          error={error ?? undefined}
        />
        {applied ? (
          <Button type="button" look="plain" icon="trash" disabled={disabled} onClick={remove}>
            {say(REFERRAL_WORDS.code.clear, locale)}
          </Button>
        ) : (
          <Button
            type="button"
            look="secondary"
            icon="tag"
            disabled={disabled || normalizeReferralCode(text) === ""}
            pending={pending}
            pendingLabel={say(REFERRAL_WORDS.common.loading, locale)}
            onClick={() => apply(text)}
          >
            {say(REFERRAL_WORDS.code.apply, locale)}
          </Button>
        )}
      </div>
    </div>
  );
}
