"use client";
import { Suspense, use, useMemo, useState } from "react";
import { Button } from "@sharadox/interface-web-library/button";
import { EmptyState } from "@sharadox/interface-web-library/empty-state";
import { Select } from "@sharadox/interface-web-library/select";
import { SkeletonValue } from "@sharadox/interface-web-library/skeleton-value";
import { useScreenAction } from "@sharadox/interface-web-library/screen-action";
import { CommissionCard } from "@sharadox/referral-web-library/commission-card";
import { COMMISSION_PAYOUT_KINDS } from "@sharadox/referral-web-library/referral";
import { explainReferralRefusal, REFERRAL_WORDS, say } from "@sharadox/referral-web-library/referral-words";
import { SectionFrame } from "@sharadox/referral-web-library/section-frame";
import styles from "./index.module.scss";
import type { CommissionSectionProperties } from "@sharadox/referral-web-library/commission-section/type";
import type { Commission, CommissionPayoutKind } from "@sharadox/referral-web-library/referral/type";

type Shown = Omit<CommissionSectionProperties, "commissions"> & { commissions: readonly Commission[] | undefined };

/** The section: Pay Selected (staff), then one card per commission. */
function SectionView(properties: Shown) {
  const { locale, commissions, commissionTitle, referrerName, onPayoutCreate, onCancel } = properties;
  const kinds = properties.payoutKinds ?? COMMISSION_PAYOUT_KINDS;
  const words = useMemo(
    () => ({
      done: say(REFERRAL_WORDS.common.done, locale),
      failed: say(REFERRAL_WORDS.common.failed, locale),
      explain: (refusal: { reason: string }) => explainReferralRefusal(refusal, locale),
    }),
    [locale],
  );
  const run = useScreenAction(words);
  const [selected, setSelected] = useState<readonly string[]>([]);
  const [kind, setKind] = useState<CommissionPayoutKind>(kinds[0]!);
  // The commissions being paid out show so at once, while the server answers.
  const [paying, setPaying] = useState<readonly string[]>([]);
  const chosen = (commissions ?? []).filter((commission) => selected.includes(commission.id));
  const referrer = chosen[0]?.referrerPartyId;
  const pay = async () => {
    const ids = chosen.map(({ id }) => id);
    setPaying(ids);
    setSelected([]);
    if (!(await run(() => onPayoutCreate!(ids, kind), say(REFERRAL_WORDS.commission.payoutCreated, locale)))) {
      setPaying([]);
    }
  };
  const payout = onPayoutCreate && (
    <div className={styles.payout}>
      {kinds.length > 1 && (
        <Select
          label={say(REFERRAL_WORDS.commission.payoutKind, locale)}
          value={kind}
          options={kinds.map((one) => ({ value: one, label: say(REFERRAL_WORDS.payout[one], locale) }))}
          onChange={(value) => setKind(value as CommissionPayoutKind)}
        />
      )}
      <Button look="primary" icon="euro" disabled={chosen.length === 0} onClick={pay}>
        {say(REFERRAL_WORDS.commission.payoutCreate, locale)}
      </Button>
    </div>
  );
  return (
    <SectionFrame
      title={properties.hideTitle ? undefined : say(REFERRAL_WORDS.commission.commissions, locale)}
      description={properties.hideTitle ? undefined : say(REFERRAL_WORDS.commission.commissionsText, locale)}
      action={payout}
    >
      {commissions === undefined ? (
        <SkeletonValue width="24ch" label={say(REFERRAL_WORDS.common.loading, locale)} />
      ) : commissions.length === 0 ? (
        <EmptyState
          compact
          icon="euro"
          title={say(REFERRAL_WORDS.commission.noCommissions, locale)}
          description={say(REFERRAL_WORDS.commission.noCommissionsText, locale)}
        />
      ) : (
        <ul className={styles.list}>
          {commissions.map((commission) => (
            <li key={commission.id}>
              <CommissionCard
                locale={locale}
                commission={
                  paying.includes(commission.id) && commission.state === "earned"
                    ? { ...commission, state: "in-payout" }
                    : commission
                }
                title={commissionTitle?.(commission)}
                referrerName={referrerName?.(commission)}
                selected={selected.includes(commission.id)}
                selectable={referrer === undefined || referrer === commission.referrerPartyId}
                onSelect={
                  onPayoutCreate &&
                  ((on) =>
                    setSelected((current) =>
                      on ? [...current, commission.id] : current.filter((id) => id !== commission.id),
                    ))
                }
                onCancel={onCancel && ((reason) => onCancel(commission, reason))}
              />
            </li>
          ))}
        </ul>
      )}
    </SectionFrame>
  );
}

/** The section once its commissions are there. */
function LoadedSection({ commissions, ...properties }: CommissionSectionProperties) {
  return <SectionView {...properties} commissions={commissions instanceof Promise ? use(commissions) : commissions} />;
}

/**
 * The Commissions section (staff): one `CommissionCard` per commission, newest first as listed; earned ones can be
 * selected (one referrer's at a time) and paid together with Pay Selected, in cash or as credit as the company allows,
 * and pending or earned ones canceled with a reason. The commissions paid out show so at once, and go back if the
 * server refuses; every result shows a notification. While the commissions are on their way, a skeleton.
 *
 * @example
 * <CommissionSection locale="pt" commissions={list()} payoutKinds={["cash", "credit"]} onPayoutCreate={payout} onCancel={cancel} />
 */
export function CommissionSection(properties: CommissionSectionProperties) {
  return (
    <Suspense fallback={<SectionView {...properties} commissions={undefined} />}>
      <LoadedSection {...properties} />
    </Suspense>
  );
}
