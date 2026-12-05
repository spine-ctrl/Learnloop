import { Link } from "react-router-dom";

import type { Dashboard } from "../../api/dashboard";
import { formatDate } from "../../lib/format";
import { Pill } from "../ui/Pill";
import styles from "./dashboard.module.css";
import panel from "./dashboardLists.module.css";

export function StudyPath({ items }: { items: Dashboard["continue_studying"] }) {
  return (
    <section className={styles.panel} aria-labelledby="continue-title">
      <div className={styles.panelHead}>
        <h2 className={styles.panelTitle} id="continue-title">
          Continue studying
        </h2>
        <Link to="/library" className={styles.textLink}>
          View all
        </Link>
      </div>
      {items.length === 0 ? (
        <p className={panel.empty}>
          Open a resource and it will appear here until you mark it studied.{" "}
          <Link to="/explore">Find something to study</Link>.
        </p>
      ) : (
        <div className={`${panel.studyPath} ${panel.pathGrid}`}>
          {items.map((item, index) => (
            <Link key={item.id} to={`/resources/${item.id}`} className={panel.pathCard}>
              <span className={panel.pathNumber}>{index + 1}</span>
              <span className={panel.pathTitle}>{item.title}</span>
              <span className={panel.pathMeta}>
                Opened {formatDate(item.last_opened_at)}
              </span>
              {item.saved ? <Pill tint="sky">Saved</Pill> : <Pill tint="aside">Viewed</Pill>}
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
