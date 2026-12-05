import type { ReactNode } from "react";

import styles from "./AuthLayout.module.css";

export function AuthLayout({
  eyebrow,
  title,
  subtitle,
  children,
  footer,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className={styles.wrap}>
      <section className={styles.intro} aria-hidden="true">
        <p className={styles.introEyebrow}>LearnLoop</p>
        <p className={styles.introTitle}>One useful resource can change a study session.</p>
        <ul className={styles.points}>
          <li>Browse without an account.</li>
          <li>Save a study path that fits your week.</li>
          <li>Share notes that helped you.</li>
        </ul>
        <div className={styles.art}>
          <span className={styles.dotOne} />
          <span className={styles.dotTwo} />
          <span className={styles.line} />
        </div>
      </section>

      <section className={styles.card}>
        <p className={styles.eyebrow}>{eyebrow}</p>
        <h1 className={styles.title}>{title}</h1>
        <p className={styles.subtitle}>{subtitle}</p>
        {children}
        {footer ? <div className={styles.footer}>{footer}</div> : null}
      </section>
    </div>
  );
}
