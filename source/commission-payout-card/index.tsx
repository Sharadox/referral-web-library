"use client";
import { useMemo, useState } from "react";
import { Button } from "@sharadox/interface-web-library/button";
import { FileLink } from "@sharadox/file-web-library/file-link";
import { Card } from "@sharadox/interface-web-library/card";
import { Dialog } from "@sharadox/interface-web-library/dialog";
import { StatusBadge } from "@sharadox/interface-web-library/status-badge";
import { TextField } from "@sharadox/interface-web-library/text-field";
import { useScreenAction } from "@sharadox/interface-web-library/screen-action";
import { formatMoney } from "@sharadox/money-web-library/money-format";
import { DOCUMENT_NUMBER_MAXIMUM_LENGTH } from "@sharadox/referral-web-library/referral";
import { COMMISSION_PAYOUT_TONE } from "@sharadox/referral-web-library/referral-tone";
import {
  explainReferralRefusal,
  REFERRAL_LOCALE_TAGS,
  REFERRAL_WORDS,
  say,
  stateWords,
} from "@sharadox/referral-web-library/referral-words";
import styles from "./index.module.scss";
import type { CommissionPayoutCardProperties } from "@sharadox/referral-web-library/commission-payout-card/type";

import type { CommissionPayout } from "@sharadox/referral-web-library/referral/type";
import type { ScreenAnswer } from "@sharadox/interface-web-library/screen-action/type";

/**
 * One payout on a card: its state, total, how it pays (cash with what is withheld and paid out, or credit), the
 * referrer's document (its number, and Open Document when its address is given) and its referrer when named; for
 * staff, while unpaid, Set Document (the number, and the file through the application's upload), Mark Paid (cash only
 * once the document is set) and Delete Payout, shown when their handlers are given. A change shows at once with a
 * loader and goes back if the server refuses; every result shows a notification.
 *
 * @example
 * <CommissionPayoutCard locale="pt" payout={payout} renderDocumentUpload={(uploaded) => <FileDrop … onUploaded={(file) => uploaded(file.id)} />} onDocumentSet={set} onPay={pay} />
 */
export function CommissionPayoutCard(properties: CommissionPayoutCardProperties) {
  const { locale, payout, title, referrerName, documentAddress, renderDocumentUpload } = properties;
  const { onDocumentSet, onPay, onDelete } = properties;
  const words = useMemo(
    () => ({
      done: say(REFERRAL_WORDS.common.done, locale),
      failed: say(REFERRAL_WORDS.common.failed, locale),
      explain: (refusal: { reason: string }) => explainReferralRefusal(refusal, locale),
    }),
    [locale],
  );
  const run = useScreenAction(words);
  const [setting, setSetting] = useState(false);
  const [fileId, setFileId] = useState<string | null>(null);
  const [moving, setMoving] = useState<{ from: CommissionPayout; to: CommissionPayout } | null>(null);
  const shown = moving?.from === payout ? moving.to : payout;
  const pending = moving?.from === payout;
  const tag = REFERRAL_LOCALE_TAGS[locale];
  const move = async (to: CommissionPayout, action: () => Promise<ScreenAnswer>, done: string) => {
    setMoving({ from: payout, to });
    const kept = await run(action, done);
    if (!kept) setMoving(null);
    return kept;
  };
  // The document number's refusal, on its field while the form stays open as typed.
  const [numberError, setNumberError] = useState<string | null>(null);
  const close = () => {
    setSetting(false);
    setFileId(null);
    setNumberError(null);
  };
  const unpaid = shown.state === "unpaid";
  const payable = shown.kind.type === "credit" || shown.document !== null;
  const actions = unpaid && (onDocumentSet || onPay || onDelete) && (
    <div className={styles.actions}>
      {onDocumentSet && (
        <Button look="secondary" icon="upload" disabled={pending} onClick={() => setSetting(true)}>
          {say(REFERRAL_WORDS.payout.documentSet, locale)}
        </Button>
      )}
      {onPay && (
        <Button
          look="primary"
          icon="check"
          disabled={pending || !payable}
          onClick={() =>
            move({ ...payout, state: "paid", paidAt: new Date() }, onPay, say(REFERRAL_WORDS.payout.paidText, locale))
          }
        >
          {say(REFERRAL_WORDS.payout.pay, locale)}
        </Button>
      )}
      {onDelete && (
        <Button
          look="plain"
          disabled={pending}
          onClick={() => run(onDelete, say(REFERRAL_WORDS.payout.deleted, locale))}
        >
          {say(REFERRAL_WORDS.payout.delete, locale)}
        </Button>
      )}
    </div>
  );
  const document = fileId ?? shown.document?.fileId ?? null;
  return (
    <Card title={title ?? say(REFERRAL_WORDS.payout.payout, locale)} description={null}>
      <div className={styles.payout} aria-busy={pending || undefined}>
        <div className={styles.actions}>
          <StatusBadge tone={COMMISSION_PAYOUT_TONE[shown.state]}>
            {stateWords("payout", shown.state, locale)}
          </StatusBadge>
          <StatusBadge icon={shown.kind.type === "cash" ? "euro" : "gift"}>
            {say(REFERRAL_WORDS.payout[shown.kind.type], locale)}
          </StatusBadge>
          <strong className={styles.amount}>{formatMoney(shown.amount, tag)}</strong>
        </div>
        <dl className={styles.details}>
          {referrerName && (
            <div>
              <dt>{say(REFERRAL_WORDS.code.referrer, locale)}</dt>
              <dd>{referrerName}</dd>
            </div>
          )}
          {shown.kind.type === "cash" && (
            <>
              <div>
                <dt>{say(REFERRAL_WORDS.payout.withholding, locale)}</dt>
                <dd>{formatMoney(shown.kind.withholding, tag)}</dd>
              </div>
              <div>
                <dt>{say(REFERRAL_WORDS.payout.net, locale)}</dt>
                <dd>{formatMoney(shown.kind.net, tag)}</dd>
              </div>
            </>
          )}
          <div>
            <dt>{say(REFERRAL_WORDS.payout.document, locale)}</dt>
            <dd>
              {shown.document ? shown.document.documentNumber : say(REFERRAL_WORDS.payout.documentMissing, locale)}
              {shown.document && documentAddress && (
                <Button look="plain" href={documentAddress} link={FileLink} arrow={false}>
                  {say(REFERRAL_WORDS.payout.documentOpen, locale)}
                </Button>
              )}
            </dd>
          </div>
        </dl>
        {actions}
      </div>
      <Dialog
        open={setting}
        onClose={close}
        title={say(REFERRAL_WORDS.payout.documentSet, locale)}
        closeLabel={say(REFERRAL_WORDS.common.close, locale)}
      >
        <form
          className={styles.form}
          onSubmit={async (event) => {
            event.preventDefault();
            const documentNumber = String(new FormData(event.currentTarget).get("documentNumber")).trim();
            const chosen = document!;
            // Shown at once, the form open and waiting: done, it closes; refused, it stays as typed.
            let answer = null as ScreenAnswer;
            setNumberError(null);
            const done = await move(
              { ...payout, document: { documentNumber, fileId: chosen } },
              async () => (answer = await onDocumentSet!({ documentNumber, fileId: chosen })),
              say(REFERRAL_WORDS.payout.documentSaved, locale),
            );
            if (done) close();
            else
              setNumberError(
                answer?.reason === "document-number-invalid" ? explainReferralRefusal(answer, locale) : null,
              );
          }}
        >
          <TextField
            label={say(REFERRAL_WORDS.payout.documentNumber, locale)}
            name="documentNumber"
            defaultValue={shown.document?.documentNumber}
            hint={say(REFERRAL_WORDS.payout.documentHint, locale)}
            maxLength={DOCUMENT_NUMBER_MAXIMUM_LENGTH}
            required
            error={numberError}
          />
          <div className={styles.upload} aria-label={say(REFERRAL_WORDS.payout.documentFile, locale)} role="group">
            {renderDocumentUpload?.(setFileId)}
            {fileId && <p className={styles.note}>{say(REFERRAL_WORDS.payout.documentUploaded, locale)}</p>}
          </div>
          <div className={styles.buttons}>
            <Button type="button" look="plain" onClick={close}>
              {say(REFERRAL_WORDS.common.cancel, locale)}
            </Button>
            <Button
              type="submit"
              look="primary"
              disabled={document === null}
              pending={pending}
              pendingLabel={say(REFERRAL_WORDS.common.saving, locale)}
            >
              {say(REFERRAL_WORDS.common.save, locale)}
            </Button>
          </div>
        </form>
      </Dialog>
    </Card>
  );
}
