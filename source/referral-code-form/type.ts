import type { ScreenRefusal } from "@sharadox/interface-web-library/screen-action/type";
import type { SelectOption } from "@sharadox/interface-web-library/select/type";
import type { ReferralLocale } from "@sharadox/referral-web-library/referral-words/type";
import type {
  ReferralCode,
  ReferralTerms,
  ReferralValue,
  ReferralWay,
} from "@sharadox/referral-web-library/referral/type";

/** What the form sends: a code's text (none: one is made), ways, values and limits, and whose it is when asked. */
export interface ReferralCodeFormValue {
  code?: string;
  ways: ReferralWay[];
  discount: ReferralValue;
  earning: ReferralValue;
  expiryDate: string | null;
  useLimit: number | null;
  /** The referrer chosen, when the form asks (`referrers` given). */
  referrerPartyId?: string;
}

export interface ReferralCodeFormProperties {
  locale: ReferralLocale;
  /** The company's currency. */
  currency: string;
  /** Today in the company's time zone (`yyyy-mm-dd`): the earliest last day. */
  today: string;
  /** The code being edited; none: a new one. */
  code?: ReferralCode;
  /** A new code's starting values (the company's defaults). */
  defaults?: ReferralTerms;
  /** The referrers to choose from, for a new code made outside a referrer's page. */
  referrers?: readonly SelectOption[];
  onSubmit: (value: ReferralCodeFormValue) => void;
  onCancel: () => void;
  /** The server is answering Save: Save shows its loader. */
  pending?: boolean;
  /** The server's refusal of the last Save: shown on the field it is about, everything typed kept. */
  refusal?: ScreenRefusal | null;
}
