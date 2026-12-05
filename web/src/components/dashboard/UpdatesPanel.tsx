import { Link } from "react-router-dom";

import type { DashboardUpdate } from "../../api/dashboard";
import { formatDate, titleCase } from "../../lib/format";
import styles from "./dashboard.module.css";
import panel from "./dashboardLists.module.css";

export function UpdatesPanel({ updates }: { updates: DashboardUpdate[] }) {
  return (
    <section className={styles.panel} aria-labelledby="updates-title">
      <div className={styles.panelHead}>
        <h2 className={styles.panelTitle} id="updates-title">
          Updates
        </h2>
        <Link to="/updates" className={styles.textLink}>
          See all
        </Link>
      </div>
      {updates.length === 0 ? (
        <p className={panel.empty}>Review outcomes and announcements will appear here.</p>
      ) : (
        <div className={panel.updateList}>
          {updates.slice(0, 4).map((update, index) => (
            <article className={panel.updateCard} key={`${update.type}-${index}`}>
              <span className={panel.updateType}>
                {titleCase(update.type)} · {formatDate(update.date)}
              </span>
              <h3 className={panel.updateTitle}>{update.title}</h3>
              <p className={panel.updateBody}>
                {update.body ?? update.note ?? update.resource_title ?? ""}
              </p>
              {update.resource_id ? (
                <Link to={`/resources/${update.resource_id}`} className={styles.textLink}>
                  Open resource
                </Link>
              ) : null}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
