import type { AdminOverview } from "../../api/admin";
import { formatWeekLabel } from "../../lib/format";
import styles from "./adminOverview.module.css";

export function OverviewChart({ data }: { data: AdminOverview }) {
  const days = data.views_over_time.map((day, index) => ({
    date: day.date,
    views: day.views ?? 0,
    downloads: data.downloads_over_time[index]?.downloads ?? 0,
  }));
  const max = Math.max(
    1,
    ...days.flatMap((day) => [day.views, day.downloads]),
  );
  const totalViews = days.reduce((sum, day) => sum + day.views, 0);
  const totalDownloads = days.reduce((sum, day) => sum + day.downloads, 0);
  const summary = days
    .map((day) => `${formatWeekLabel(day.date)}: ${day.views} views, ${day.downloads} downloads`)
    .join("; ");

  return (
    <section className={styles.chartCard} aria-labelledby="overview-chart-title">
      <div className={styles.cardHead}>
        <h2 id="overview-chart-title" className={styles.cardTitle}>
          Last 14 days
        </h2>
        <p className={styles.legend}>
          <span className={`${styles.swatch} ${styles.swatchViews}`} /> Views
          <span className={`${styles.swatch} ${styles.swatchDownloads}`} /> Downloads
        </p>
      </div>
      <p className={styles.chartTotals}>
        {totalViews} views and {totalDownloads} downloads in this window.
      </p>
      <div className={styles.bars} role="img" aria-label={`Views and downloads: ${summary}`}>
        {days.map((day) => (
          <div className={styles.barGroup} key={day.date}>
            <div className={styles.barPair}>
              <span
                className={`${styles.bar} ${styles.barViews}`}
                style={{ height: `${Math.max(3, (day.views / max) * 100)}%` }}
              />
              <span
                className={`${styles.bar} ${styles.barDownloads}`}
                style={{ height: `${Math.max(3, (day.downloads / max) * 100)}%` }}
              />
            </div>
            <span className={styles.barLabel} aria-hidden="true">
              {formatWeekLabel(day.date)}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
