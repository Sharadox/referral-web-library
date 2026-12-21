import type { StatusTone } from "@sharadox/interface-web-library/status-badge/type";
import type {
  CommissionPayoutState,
  CommissionState,
  ReferralCodeState,
} from "@sharadox/referral-web-library/referral/type";

/** Each code state's badge tone. */
export const REFERRAL_CODE_TONE: Record<ReferralCodeState, StatusTone> = {
  active: "success",
  disabled: "neutral",
  expired: "warning",
};

/** Each commission state's badge tone. */
export const COMMISSION_TONE: Record<CommissionState, StatusTone> = {
  pending: "neutral",
  earned: "accent",
  "in-payout": "warning",
  paid: "success",
  canceled: "danger",
};

/** Each payout state's badge tone. */
export const COMMISSION_PAYOUT_TONE: Record<CommissionPayoutState, StatusTone> = {
  unpaid: "warning",
  paid: "success",
};
