import styles from "./library.module.css";

export function ProgressRing({
  studied,
  total,
  size = 84,
}: {
  studied: number;
  total: number;
  size?: number;
}) {
  const percent = total > 0 ? Math.round((studied / total) * 100) : 0;
  return (
    <div className={styles.ring} style={{ width: size, height: size }}>
      <svg
        viewBox="0 0 100 100"
        role="img"
        aria-label={`${studied} of ${total} studied, ${percent} percent`}
      >
        <circle className={styles.ringTrack} cx="50" cy="50" r="42" pathLength="100" />
        <circle
          className={styles.ringValue}
          cx="50"
          cy="50"
          r="42"
          pathLength="100"
          strokeDasharray={`${percent} 100`}
          transform="rotate(-90 50 50)"
        />
      </svg>
      <span className={styles.ringLabel}>{percent}%</span>
    </div>
  );
}
