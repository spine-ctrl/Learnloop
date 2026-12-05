import { Link } from "react-router-dom";

import type { Dashboard } from "../../api/dashboard";
import { initialsFor } from "../../lib/format";
import styles from "./dashboard.module.css";
import panel from "./dashboardLists.module.css";

const tints = [panel.tintSky, panel.tintMint, panel.tintLilac, panel.tintButter, panel.tintPeach];

export function ContributorsPanel({
  contributors,
}: {
  contributors: Dashboard["top_contributors"];
}) {
  return (
    <section className={styles.panel} aria-labelledby="contributors-title">
      <div className={styles.panelHead}>
        <h2 className={styles.panelTitle} id="contributors-title">
          Top contributors
        </h2>
        <Link to="/explore" className={styles.textLink}>
          Explore
        </Link>
      </div>
      {contributors.length === 0 ? (
        <p className={panel.empty}>Contributors appear once resources are published.</p>
      ) : (
        <div className={panel.contributors}>
          {contributors.map((person, index) => (
            <Link key={person.user_id} to={`/users/${person.user_id}`} className={panel.contributor}>
              <span className={`${panel.avatar} ${tints[index % tints.length]}`}>
                {initialsFor(person.display_name)}
              </span>
              <span className={panel.contributorText}>
                <strong>{person.display_name}</strong>
                <small>
                  {person.main_subject ?? "Contributor"}
                  {person.grade ? ` · Grade ${person.grade}` : ""} · {person.shared} shared
                </small>
              </span>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
