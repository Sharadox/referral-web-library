import type { ReactNode } from "react";

export interface SectionFrameProperties {
  /** The section's heading ("Referral Codes"), a level 3 heading under the page's section; none (undefined) when
   * the page's section heading already says it. */
  title: string | undefined;
  /** Buttons for the whole section (Add Code, Pay Selected), beside the heading, under it when both don't fit. */
  action?: ReactNode;
  /** The section's cards (or its skeleton or empty state). */
  children: ReactNode;
}
