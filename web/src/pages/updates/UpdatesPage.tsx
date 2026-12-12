import IconBell from "@tabler/icons-react/icons/IconBell";
import IconChevronRight from "@tabler/icons-react/icons/IconChevronRight";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import {
  getUpdates,
  markUpdatesSeen,
  UPDATE_FILTERS,
  type Update,
  type UpdateFilter,
} from "../../api/updates";
import { RequireAuth } from "../../auth/RequireAuth";
import { Button } from "../../components/ui/Button";
import { SkeletonCard } from "../../components/ui/Skeleton";
import { EmptyState, ErrorState } from "../../components/ui/StatePanel";
import { Tabs } from "../../components/ui/Tabs";
import { formatDate, titleCase } from "../../lib/format";
import styles from "./UpdatesPage.module.css";

const TINTS: Record<string, string> = {
  announcement: styles.tintSky,
  review: styles.tintMint,
  moderation: styles.tintPeach,
  milestone: styles.tintButter,
};

const EMPTY_COPY: Record<UpdateFilter, { title: string; description: string }> = {
  all: {
    title: "Nothing new yet",
    description:
      "Announcements, review outcomes and milestones will appear here as they happen.",
  },
  announcement: {
    title: "No announcements",
    description: "Team announcements will appear here when they are published.",
  },
  review: {
    title: "No review outcomes",
    description: "When a moderator reviews one of your uploads, the result lands here.",
  },
  moderation: {
    title: "No moderation updates",
    description: "Hides, removals and restorations of your uploads will appear here.",
  },
  milestone: {
    title: "No milestones yet",
    description: "Publish more resources to reach your first contributor level.",
  },
};

export function UpdatesPage() {
  return (
    <RequireAuth>
      <UpdatesView />
    </RequireAuth>
  );
}

function UpdatesView() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<UpdateFilter>("all");
  const [page, setPage] = useState(1);

  const updates = useQuery({
    queryKey: ["updates", filter, page],
    queryFn: ({ signal }) => getUpdates(filter, page, 8, signal),
  });

  useEffect(() => {
    let active = true;
    void markUpdatesSeen()
      .then(() => {
        if (active) {
          queryClient.setQueryData(["updates-count"], 0);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [queryClient]);

  function chooseFilter(next: UpdateFilter) {
    setFilter(next);
    setPage(1);
  }

  const items = updates.data?.data ?? [];
  const meta = updates.data?.meta;

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <div>
          <p className={styles.eyebrow}>Your activity</p>
          <h1 className={styles.title}>Updates</h1>
          <p className={styles.lede}>
            Review outcomes, moderator notes, announcements and milestones, all in
            one timeline.
          </p>
        </div>
        <span className={styles.bellMark} aria-hidden="true">
          <IconBell size={24} />
        </span>
      </header>

      <Tabs
        label="Filter updates"
        items={UPDATE_FILTERS}
        value={filter}
        onChange={chooseFilter}
      />

      {updates.isPending ? (
        <div className={styles.skeletons} aria-label="Loading updates">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : null}

      {updates.isError ? (
        <ErrorState
          title="Updates unavailable"
          description={
            updates.error instanceof Error
              ? updates.error.message
              : "Could not load your updates."
          }
          onRetry={() => void updates.refetch()}
        />
      ) : null}

      {!updates.isPending && !updates.isError && items.length === 0 ? (
        <EmptyState
          icon={<IconBell size={28} aria-hidden="true" />}
          title={EMPTY_COPY[filter].title}
          description={EMPTY_COPY[filter].description}
          action={
            filter === "all" ? undefined : (
              <Button variant="secondary" onClick={() => chooseFilter("all")}>
                See all updates
              </Button>
            )
          }
        />
      ) : null}

      {items.length > 0 && !updates.isError ? (
        <div className={styles.list}>
          {items.map((update, index) => (
            <UpdateCard key={`${update.type}-${update.title}-${index}`} update={update} />
          ))}
        </div>
      ) : null}

      {meta && meta.total_pages > 1 ? (
        <nav className={styles.pager} aria-label="Update pages">
          <Button
            variant="secondary"
            onClick={() => setPage(page - 1)}
            disabled={page <= 1}
          >
            Previous
          </Button>
          <span>
            Page {meta.page} of {meta.total_pages} · {meta.total}{" "}
            {meta.total === 1 ? "update" : "updates"}
          </span>
          <Button
            variant="secondary"
            onClick={() => setPage(page + 1)}
            disabled={page >= meta.total_pages}
          >
            Next
          </Button>
        </nav>
      ) : null}
    </div>
  );
}

function UpdateCard({ update }: { update: Update }) {
  const body = update.body ?? update.note ?? update.resource_title ?? "";
  return (
    <article className={`${styles.card} ${TINTS[update.type] ?? styles.tintAside}`}>
      <header className={styles.cardHead}>
        <span className={styles.type}>{titleCase(update.type)}</span>
        <time className={styles.date} dateTime={update.date}>
          {formatDate(update.date)}
        </time>
      </header>
      <div className={styles.inner}>
        <h2 className={styles.cardTitle}>{update.title}</h2>
        {update.resource_title ? (
          <p className={styles.resourceName}>{update.resource_title}</p>
        ) : null}
        {body ? <p className={styles.body}>{body}</p> : null}
      </div>
      {update.resource_id ? (
        <Link className={styles.action} to={`/resources/${update.resource_id}`}>
          Open resource
          <IconChevronRight size={18} aria-hidden="true" />
        </Link>
      ) : null}
    </article>
  );
}
