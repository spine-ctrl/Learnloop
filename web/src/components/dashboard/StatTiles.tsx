import { formatCount, formatFullCount } from "../../lib/format";
import styles from "./dashboard.module.css";

function StatTile({
  value,
  label,
  className,
}: {
  value: number;
  label: string;
  className: string;
}) {
  const full = formatFullCount(value);
  return (
    <div className={`${styles.statTile} ${className}`}>
      <strong className={styles.statValue} aria-label={`${full} ${label.toLowerCase()}`}>
        {formatCount(value)}
      </strong>
      <span className={styles.statLabel}>{label}</span>
    </div>
  );
}

export function StatTiles({
  stats,
}: {
  stats: { saved: number; studied: number; to_study: number };
}) {
  return (
    <section className={styles.stats} aria-label="Your study numbers">
      <StatTile value={stats.saved} label="Saved" className={styles.statSky} />
      <StatTile value={stats.studied} label="Studied" className={styles.statMint} />
      <StatTile value={stats.to_study} label="To study" className={styles.statDashed} />
    </section>
  );
}
