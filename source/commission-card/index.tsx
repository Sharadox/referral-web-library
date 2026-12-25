"use client";
import { useMemo, useState } from "react";
import { Button } from "@sharadox/interface-web-library/button";
import { Card } from "@sharadox/interface-web-library/card";
import { Checkbox } from "@sharadox/interface-web-library/checkbox";
import { Dialog } from "@sharadox/interface-web-library/dialog";
import { StatusBadge } from "@sharadox/interface-web-library/status-badge";
import { TextArea } from "@sharadox/interface-web-library/text-area";
import { useScreenAction } from "@sharadox/interface-web-library/screen-action";
import { formatMoney } from "@sharadox/money-web-library/money-format";
import { REASON_MAXIMUM_LENGTH } from "@sharadox/referral-web-library/referral";
import { COMMISSION_TONE } from "@sharadox/referral-web-library/referral-tone";
import {
  earningWords,
  explainReferralRefusal,
  REFERRAL_LOCALE_TAGS,
  REFERRAL_WORDS,
  say,
  stateWords,
} from "@sharadox/referral-web-library/referral-words";
import styles from "./index.module.scss";
import type { CommissionCardProperties } from "@sharadox/referral-web-library/commission-card/type";
import type { CommissionState } from "@sharadox/referral-web-library/referral/type";

/**
 * One commission on a card: its state, amount, the base it was taken from and the earning it was made with, its
 * referrer when named; for staff, a Select checkbox while earned (for a payout) and Cancel Commission (with a reason,
 * while pending or earned), shown when their handlers are given. Canceling shows at once with a loader and goes back if
 * the server refuses; every result shows a notification.
 *
 * @example
 * <CommissionCard locale="pt" commission={commission} title="Trabalho 1024" onCancel={(reason) => cancel(commission.id, reason)} />
 */
export function CommissionCard(properties: CommissionCardProperties) {
  const { locale, commission, title, referrerName, selected, selectable = true, onSelect, onCancel } = properties;
  const words = useMemo(
    () => ({
      done: say(REFERRAL_WORDS.common.done, locale),
      failed: say(REFERRAL_WORDS.common.failed, locale),
      explain: (refusal: { reason: string }) => explainReferralRefusal(refusal, locale),
    }),
    [locale],
  );
  const run = useScreenAction(words);
  const [canceling, setCanceling] = useState(false);
  const [moving, setMoving] = useState<{ from: CommissionState; to: CommissionState } | null>(null);
  const state = moving?.from === commission.state ? moving.to : commission.state;
  const pending = moving?.from === commission.state;
  const tag = REFERRAL_LOCALE_TAGS[locale];
  const close = () => setCanceling(false);
  const open = state === "pending" || state === "earned";
  return (
    <Card
      title={title ?? `${say(REFERRAL_WORDS.commission.commission, locale)} · ${commission.code}`}
      description={null}
    >
      <div className={styles.commission} aria-busy={pending || undefined}>
        <div className={styles.actions}>
          <StatusBadge tone={COMMISSION_TONE[state]}>{stateWords("commission", state, locale)}</StatusBadge>
          <strong className={styles.amount}>{formatMoney(commission.amount, tag)}</strong>
        </div>
        <p className={styles.note}>
          {`${earningWords(commission.earning, locale)} · ${say(REFERRAL_WORDS.commission.base, locale, {
            value: formatMoney(commission.baseAmount, tag),
          })}`}
          {referrerName && ` · ${referrerName}`}
        </p>
        {commission.canceledReason && <p className={styles.note}>{commission.canceledReason}</p>}
        {(onSelect || onCancel) && open && (
          <div className={styles.actions}>
            {onSelect && state === "earned" && (
              <Checkbox
                label={say(REFERRAL_WORDS.commission.select, locale)}
                checked={selected ?? false}
                disabled={!selectable || pending}
                onChange={(event) => onSelect(event.currentTarget.checked)}
              />
            )}
            {onCancel && (
              <Button look="plain" disabled={pending} onClick={() => setCanceling(true)}>
                {say(REFERRAL_WORDS.commission.cancel, locale)}
              </Button>
            )}
          </div>
        )}
      </div>
      <Dialog
        open={canceling}
        onClose={close}
        title={say(REFERRAL_WORDS.commission.cancel, locale)}
        closeLabel={say(REFERRAL_WORDS.common.close, locale)}
      >
        <form
          className={styles.form}
          onSubmit={async (event) => {
            event.preventDefault();
            const reason = String(new FormData(event.currentTarget).get("reason")).trim();
            close();
            setMoving({ from: commission.state, to: "canceled" });
            if (!(await run(() => onCancel!(reason), say(REFERRAL_WORDS.commission.canceled, locale)))) setMoving(null);
          }}
        >
          <TextArea
            label={say(REFERRAL_WORDS.commission.reason, locale)}
            name="reason"
            rows={3}
            required
            maxLength={REASON_MAXIMUM_LENGTH}
          />
          <div className={styles.buttons}>
            <Button type="button" look="plain" onClick={close}>
              {say(REFERRAL_WORDS.commission.keep, locale)}
            </Button>
            <Button type="submit" look="danger">
              {say(REFERRAL_WORDS.commission.cancel, locale)}
            </Button>
          </div>
        </form>
      </Dialog>
    </Card>
  );
}
