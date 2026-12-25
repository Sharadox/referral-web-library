import styles from "./index.module.scss";
import type { SectionFrameProperties } from "@sharadox/referral-web-library/section-frame/type";

/**
 * A section of cards: its heading and its actions on one line (wrapping on a narrow screen), then its cards, never
 * inside a card of its own (a card holding cards squeezes them on a phone).
 *
 * @example
 * <SectionFrame title="Referral Codes" description="Codes people share with friends." action={<Button>Add Code</Button>}><ul>…</ul></SectionFrame>
 */
export function SectionFrame({ title, description, action, children }: SectionFrameProperties) {
  return (
    <div className={styles.section}>
      <div className={styles.header}>
        {title && (
          <div className={styles.heading}>
            <h3 className={styles.title}>{title}</h3>
            {description && <p className={styles.description}>{description}</p>}
          </div>
        )}
        {action}
      </div>
      {children}
    </div>
  );
}
