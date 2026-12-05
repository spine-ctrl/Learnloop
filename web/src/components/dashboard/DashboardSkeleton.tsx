import type { ReactNode } from "react";

import { Skeleton } from "../ui/Skeleton";
import styles from "./dashboard.module.css";
import panel from "./dashboardInsights.module.css";

function PanelSkeleton({ children }: { children: ReactNode }) {
  return (
    <section className={styles.panel}>
      <div className={styles.panelHead}>
        <Skeleton width="9rem" height="1.5rem" />
        <Skeleton width="4rem" height="1rem" />
      </div>
      {children}
    </section>
  );
}

export function DashboardSkeleton() {
  return (
    <div className={styles.page} role="status" aria-label="Loading dashboard">
      <div className={styles.skeletonPage} aria-hidden="true">
        <header className={styles.hero}>
          <div className={styles.skeletonStack}>
            <Skeleton width="18rem" height="2.5rem" />
            <Skeleton width="12rem" height="1rem" />
          </div>
          <Skeleton width="min(22rem, 100%)" height="3.5rem" radius="var(--ll-radius-pill)" />
        </header>

        <div className={styles.layout}>
          <div className={styles.main}>
            <div className={styles.stats}>
              {[0, 1, 2].map((tile) => (
                <div className={`${styles.statTile} ${styles.statSkeleton}`} key={tile}>
                  <Skeleton width="42%" height="2.75rem" />
                  <Skeleton width="32%" height="1rem" />
                </div>
              ))}
            </div>

            <PanelSkeleton>
              <div className={panel.subjectGrid}>
                {[0, 1].map((card) => (
                  <div className={styles.skeletonCard} key={card}>
                    <Skeleton width="55%" height="1.1rem" />
                    <Skeleton width="45%" height="0.8rem" />
                    <Skeleton width="100%" height="0.6rem" />
                  </div>
                ))}
              </div>
            </PanelSkeleton>

            <PanelSkeleton>
              <div className={styles.skeletonPath}>
                {[0, 1, 2, 3].map((card) => (
                  <div className={styles.skeletonPathCard} key={card}>
                    <Skeleton width="70%" height="1rem" />
                    <Skeleton width="42%" height="0.75rem" />
                  </div>
                ))}
              </div>
            </PanelSkeleton>

            <PanelSkeleton>
              <div className={styles.skeletonRows}>
                {[0, 1, 2].map((row) => (
                  <Skeleton width="100%" height="2.5rem" key={row} />
                ))}
              </div>
            </PanelSkeleton>
          </div>

          <aside className={styles.aside}>
            <PanelSkeleton>
              <div className={styles.skeletonImpact}>
                <Skeleton width="7.5rem" height="7.5rem" radius="50%" />
                <div className={styles.skeletonStack}>
                  <Skeleton width="6rem" height="1rem" />
                  <Skeleton width="9rem" height="0.8rem" />
                </div>
              </div>
              <Skeleton width="100%" height="5rem" />
            </PanelSkeleton>

            <PanelSkeleton>
              <div className={styles.skeletonRows}>
                {[0, 1, 2].map((row) => (
                  <Skeleton width="100%" height="2.75rem" key={row} />
                ))}
              </div>
            </PanelSkeleton>

            <PanelSkeleton>
              <div className={styles.skeletonRows}>
                {[0, 1, 2].map((row) => (
                  <Skeleton width="100%" height="2.5rem" key={row} />
                ))}
              </div>
            </PanelSkeleton>
          </aside>
        </div>
      </div>
    </div>
  );
}
