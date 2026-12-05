import { Link } from "react-router-dom";

import type { SubjectProgress } from "../../api/dashboard";
import { Card, type CardTint } from "../ui/Card";
import { CategoryIcon, iconForCategoryName } from "../../lib/categoryIcons";
import styles from "./dashboard.module.css";
import panel from "./dashboardInsights.module.css";

export function SubjectProgressCards({ items }: { items: SubjectProgress[] }) {
  return (
    <section className={styles.panel} aria-labelledby="progress-title">
      <div className={styles.panelHead}>
        <h2 className={styles.panelTitle} id="progress-title">
          Subject progress
        </h2>
        <Link to="/library" className={styles.textLink}>
          My library
        </Link>
      </div>
      {items.length === 0 ? (
        <p className={panel.subjectMeta}>
          Save a resource to start tracking studied items by subject.
        </p>
      ) : (
        <div className={panel.subjectGrid}>
          {items.map((item) => {
            const percent = item.saved > 0 ? Math.round((item.studied / item.saved) * 100) : 0;
            return (
              <Card key={item.category} tint={item.tint as CardTint} className={panel.subjectCard}>
                <span className={panel.subjectIcon}>
                  <CategoryIcon name={iconForCategoryName(item.category)} />
                </span>
                <h3 className={panel.subjectName}>{item.category}</h3>
                <p className={panel.subjectMeta}>
                  {item.studied} of {item.saved} studied
                </p>
                <div
                  className={panel.progressTrack}
                  role="progressbar"
                  aria-label={`${item.category} progress`}
                  aria-valuemin={0}
                  aria-valuemax={item.saved}
                  aria-valuenow={item.studied}
                >
                  <div className={panel.progressFill} style={{ width: `${percent}%` }} />
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}
