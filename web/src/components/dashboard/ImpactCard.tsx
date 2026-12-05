import type { Dashboard } from "../../api/dashboard";
import { formatWeekLabel } from "../../lib/format";
import styles from "./dashboard.module.css";
import panel from "./dashboardInsights.module.css";

export function ImpactCard({
  impact,
  weeklyViews,
}: {
  impact: Dashboard["impact"];
  weeklyViews: Dashboard["weekly_views"];
}) {
  const max = Math.max(1, ...weeklyViews.map((item) => item.views));
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (impact.percent_to_next / 100) * circumference;
  const remaining = Math.max(0, impact.next_level_at - impact.approved_uploads);
  const summary = weeklyViews
    .map((item) => `${item.week}: ${item.views} views`)
    .join(", ");

  return (
    <section
      className={`${styles.panel} ${panel.impactPanel}`}
      aria-labelledby="impact-title"
    >
      <div className={styles.panelHead}>
        <h2 className={styles.panelTitle} id="impact-title">
          Your impact
        </h2>
        <span className={styles.muted}>{impact.approved_uploads} approved</span>
      </div>

      <div className={panel.impactBody}>
        <div
          className={panel.ring}
          role="img"
          aria-label={`${impact.level_label} contributor, ${impact.percent_to_next}% to the next level`}
        >
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <circle className={panel.ringTrack} cx="60" cy="60" r={radius} />
            <circle
              className={panel.ringFill}
              cx="60"
              cy="60"
              r={radius}
              strokeDasharray={circumference}
              strokeDashoffset={offset}
            />
          </svg>
          <strong className={panel.ringValue}>{impact.level_label}</strong>
        </div>
        <div className={panel.impactCopy}>
          <p className={panel.impactLevel}>{impact.level_label} contributor</p>
          <p className={panel.impactNote}>
            {impact.level >= 5
              ? "Top level reached. Keep sharing useful material."
              : `${remaining} more approved ${remaining === 1 ? "upload" : "uploads"} to reach the next level.`}
          </p>
        </div>
      </div>

      <div>
        <div className={panel.bars} role="img" aria-label={`Weekly views: ${summary}`}>
          {weeklyViews.map((item, index) => (
            <div className={panel.barGroup} key={item.week}>
              <span className={panel.barValue}>{item.views}</span>
              <span
                className={`${panel.bar} ${index === weeklyViews.length - 1 ? panel.barLast : ""}`}
                style={{ height: `${Math.max(8, (item.views / max) * 80)}px` }}
              />
              <span className={panel.barLabel}>{formatWeekLabel(item.week)}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
