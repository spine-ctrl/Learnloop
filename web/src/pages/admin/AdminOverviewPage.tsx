import IconAlertTriangle from "@tabler/icons-react/icons/IconAlertTriangle";
import IconArrowUpRight from "@tabler/icons-react/icons/IconArrowUpRight";
import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";

import { getAdminOverview, type AdminOverview } from "../../api/admin";
import { AdminPage } from "../../components/admin/AdminPage";
import { Skeleton, SkeletonCard } from "../../components/ui/Skeleton";
import { ErrorState } from "../../components/ui/StatePanel";
import {
  formatCount,
  formatFullCount,
  pluralize,
} from "../../lib/format";
import { OverviewChart } from "./OverviewChart";
import styles from "./adminOverview.module.css";

interface Tile {
  value: number;
  label: string;
  to?: string;
  tone: string;
}

function overviewTiles(data: AdminOverview): Tile[] {
  const totals = data.totals;
  return [
    {
      value: totals.pending_reviews,
      label: `Pending ${pluralize(totals.pending_reviews, "review", "reviews")}`,
      to: "/admin/moderation",
      tone: styles.tileButter,
    },
    {
      value: totals.open_reports,
      label: `Open ${pluralize(totals.open_reports, "report", "reports")}`,
      to: "/admin/reports",
      tone: styles.tilePeach,
    },
    {
      value: totals.published_resources,
      label: `Published ${pluralize(totals.published_resources, "resource", "resources")}`,
      tone: styles.tileMint,
    },
    {
      value: totals.contributors,
      label: pluralize(totals.contributors, "Contributor", "Contributors"),
      tone: styles.tileSky,
    },
  ];
}

function TileCard({ tile }: { tile: Tile }) {
  const body = (
    <>
      <strong className={styles.tileValue} aria-label={`${formatFullCount(tile.value)}`}>
        {formatCount(tile.value)}
      </strong>
      <span className={styles.tileLabel}>{tile.label}</span>
      {tile.to ? (
        <IconArrowUpRight
          className={styles.tileArrow}
          size={18}
          aria-hidden="true"
        />
      ) : null}
    </>
  );

  if (tile.to) {
    return (
      <Link to={tile.to} className={`${styles.tile} ${tile.tone}`}>
        {body}
      </Link>
    );
  }
  return <div className={`${styles.tile} ${tile.tone}`}>{body}</div>;
}

function Panel({
  title,
  children,
  tone,
}: {
  title: string;
  children: ReactNode;
  tone?: string;
}) {
  return (
    <section className={`${styles.panel} ${tone ?? ""}`}>
      <h2 className={styles.panelTitle}>{title}</h2>
      {children}
    </section>
  );
}

function EmptyList({ children }: { children: ReactNode }) {
  return <p className={styles.empty}>{children}</p>;
}

function OverviewBody({ data }: { data: AdminOverview }) {
  return (
    <>
      <div className={styles.tiles}>
        {overviewTiles(data).map((tile) => (
          <TileCard key={tile.label} tile={tile} />
        ))}
      </div>

      <OverviewChart data={data} />

      <div className={styles.columns}>
        <Panel title="Most viewed resources">
          {data.top_resources.length === 0 ? (
            <EmptyList>No published resources yet.</EmptyList>
          ) : (
            <ol className={styles.rankList}>
              {data.top_resources.map((item) => (
                <li key={item.id}>
                  <Link to={`/resources/${item.id}`} className={styles.rankLink}>
                    <span className={styles.rankTitle}>{item.title}</span>
                    <span className={styles.rankMeta}>
                      {formatFullCount(item.views)} views ·{" "}
                      {formatFullCount(item.downloads)} downloads
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </Panel>

        <Panel title="Top searches">
          {data.top_searches.length === 0 ? (
            <EmptyList>No searches recorded yet.</EmptyList>
          ) : (
            <ol className={styles.rankList}>
              {data.top_searches.map((term) => (
                <li key={term.query} className={styles.termRow}>
                  <span className={styles.rankTitle}>{term.query}</span>
                  <span className={styles.termCount}>
                    {formatFullCount(term.searches)}{" "}
                    {pluralize(term.searches, "search", "searches")}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Panel>

        <Panel title="Content gaps" tone={styles.panelPeach}>
          <p className={styles.panelHint}>
            These searches found nothing. Share the list with contributors who
            can fill the gap.
          </p>
          {data.no_result_searches.length === 0 ? (
            <EmptyList>No empty searches in this window.</EmptyList>
          ) : (
            <ol className={styles.rankList}>
              {data.no_result_searches.map((term) => (
                <li key={term.query} className={styles.termRow}>
                  <span className={styles.rankTitle}>{term.query}</span>
                  <span className={styles.termCount}>
                    {formatFullCount(term.searches)}{" "}
                    {pluralize(term.searches, "search", "searches")}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Panel>

        <Panel title="Active contributors">
          {data.active_contributors.length === 0 ? (
            <EmptyList>No published contributors yet.</EmptyList>
          ) : (
            <ol className={styles.rankList}>
              {data.active_contributors.map((person) => (
                <li key={person.user_id}>
                  <Link
                    to={`/users/${person.user_id}`}
                    className={styles.rankLink}
                  >
                    <span className={styles.rankTitle}>{person.display_name}</span>
                    <span className={styles.rankMeta}>
                      {formatFullCount(person.shared)}{" "}
                      {pluralize(person.shared, "resource", "resources")} ·{" "}
                      {formatFullCount(person.views)} views
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      </div>
    </>
  );
}

export function AdminOverviewPage() {
  const overview = useQuery({
    queryKey: ["admin-overview"],
    queryFn: ({ signal }) => getAdminOverview(signal),
  });

  return (
    <AdminPage
      title="Admin overview"
      lede="How the library is growing, what learners search for and where the moderation queue needs attention."
    >
      {overview.isPending ? (
        <div className={styles.loading} aria-label="Loading admin overview">
          <div className={styles.tiles}>
            {Array.from({ length: 4 }, (_, index) => (
              <SkeletonCard key={index} />
            ))}
          </div>
          <Skeleton height="16rem" radius="var(--ll-radius-card)" />
          <div className={styles.columns}>
            <SkeletonCard />
            <SkeletonCard />
          </div>
        </div>
      ) : null}

      {overview.isError ? (
        <ErrorState
          title="Overview unavailable"
          description={
            overview.error instanceof Error
              ? overview.error.message
              : "Could not load the admin overview."
          }
          onRetry={() => void overview.refetch()}
        />
      ) : null}

      {overview.data ? <OverviewBody data={overview.data} /> : null}

      {overview.data && overview.data.totals.open_reports > 0 ? (
        <p className={styles.alert}>
          <IconAlertTriangle size={18} aria-hidden="true" />
          {overview.data.totals.open_reports}{" "}
          {pluralize(overview.data.totals.open_reports, "report needs", "reports need")}{" "}
          a decision.
        </p>
      ) : null}
    </AdminPage>
  );
}
