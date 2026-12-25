"use client";
import { Suspense, use } from "react";
import { EmptyState } from "@sharadox/interface-web-library/empty-state";
import { SkeletonValue } from "@sharadox/interface-web-library/skeleton-value";
import { CommissionPayoutCard } from "@sharadox/referral-web-library/commission-payout-card";
import { REFERRAL_WORDS, say } from "@sharadox/referral-web-library/referral-words";
import { SectionFrame } from "@sharadox/referral-web-library/section-frame";
import styles from "./index.module.scss";
import type { CommissionPayoutSectionProperties } from "@sharadox/referral-web-library/commission-payout-section/type";
import type { CommissionPayout } from "@sharadox/referral-web-library/referral/type";

type Shown = Omit<CommissionPayoutSectionProperties, "payouts"> & { payouts: readonly CommissionPayout[] | undefined };

/** The section: one card per payout. */
function SectionView(properties: Shown) {
  const { locale, payouts, payoutTitle, referrerName, documentAddress, renderDocumentUpload } = properties;
  const { onDocumentSet, onPay, onDelete } = properties;
  return (
    <SectionFrame
      title={properties.hideTitle ? undefined : say(REFERRAL_WORDS.payout.payouts, locale)}
      description={properties.hideTitle ? undefined : say(REFERRAL_WORDS.payout.payoutsText, locale)}
    >
      {payouts === undefined ? (
        <SkeletonValue width="24ch" label={say(REFERRAL_WORDS.common.loading, locale)} />
      ) : payouts.length === 0 ? (
        <EmptyState
          compact
          icon="document-check"
          title={say(REFERRAL_WORDS.payout.noPayouts, locale)}
          description={say(REFERRAL_WORDS.payout.noPayoutsText, locale)}
        />
      ) : (
        <ul className={styles.list}>
          {payouts.map((payout) => (
            <li key={payout.id}>
              <CommissionPayoutCard
                locale={locale}
                payout={payout}
                title={payoutTitle?.(payout)}
                referrerName={referrerName?.(payout)}
                documentAddress={documentAddress?.(payout)}
                renderDocumentUpload={renderDocumentUpload && ((uploaded) => renderDocumentUpload(payout, uploaded))}
                onDocumentSet={onDocumentSet && ((document) => onDocumentSet(payout, document))}
                onPay={onPay && (() => onPay(payout))}
                onDelete={onDelete && (() => onDelete(payout))}
              />
            </li>
          ))}
        </ul>
      )}
    </SectionFrame>
  );
}

/** The section once its payouts are there. */
function LoadedSection({ payouts, ...properties }: CommissionPayoutSectionProperties) {
  return <SectionView {...properties} payouts={payouts instanceof Promise ? use(payouts) : payouts} />;
}

/**
 * The Payouts section: one `CommissionPayoutCard` per payout, with the staff actions given (Set Document, Mark Paid,
 * Delete Payout) or none for the referrer's own page. While the payouts are on their way, a skeleton.
 *
 * @example
 * <CommissionPayoutSection locale="pt" payouts={list()} renderDocumentUpload={upload} onDocumentSet={set} onPay={pay} onDelete={remove} />
 */
export function CommissionPayoutSection(properties: CommissionPayoutSectionProperties) {
  return (
    <Suspense fallback={<SectionView {...properties} payouts={undefined} />}>
      <LoadedSection {...properties} />
    </Suspense>
  );
}
