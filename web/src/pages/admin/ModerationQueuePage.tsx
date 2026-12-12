import IconCheck from "@tabler/icons-react/icons/IconCheck";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import {
  getModerationQueue,
  QUEUE_STATUSES,
  type QueueItem,
  type QueueStatusTab,
} from "../../api/admin";
import { AdminPage } from "../../components/admin/AdminPage";
import { Button } from "../../components/ui/Button";
import { SkeletonCard } from "../../components/ui/Skeleton";
import { EmptyState, ErrorState } from "../../components/ui/StatePanel";
import { StatusPill } from "../../components/ui/Pill";
import { Tabs } from "../../components/ui/Tabs";
import { useToast } from "../../components/ui/Toast";
import { formatDate } from "../../lib/format";
import { ModerationReviewDialog } from "./ModerationReviewDialog";
import styles from "./moderation.module.css";

const EMPTY_COPY: Record<QueueStatusTab, { title: string; description: string }> = {
  all: {
    title: "Queue is clear",
    description: "There are no uploads waiting, rejected or needing changes.",
  },
  pending: {
    title: "No uploads waiting",
    description:
      "New and resubmitted uploads appear here. A clear queue means contributors get a fast answer.",
  },
  needs_changes: {
    title: "Nothing needs changes",
    description: "Uploads you ask contributors to improve will appear here.",
  },
  rejected: {
    title: "No rejected uploads",
    description: "Rejected uploads stay here so decisions can be checked later.",
  },
  hidden: {
    title: "No hidden uploads",
    description: "Hidden or removed resources will appear here.",
  },
};

export function ModerationQueuePage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [status, setStatus] = useState<QueueStatusTab>("pending");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<QueueItem | null>(null);

  const queue = useQuery({
    queryKey: ["admin-moderation", status, page],
    queryFn: ({ signal }) => getModerationQueue(status, page, 8, signal),
  });

  function chooseStatus(next: QueueStatusTab) {
    setStatus(next);
    setPage(1);
  }

  function finish(message: string) {
    setSelected(null);
    showToast(message);
    void queryClient.invalidateQueries({ queryKey: ["admin-moderation"] });
    void queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
  }

  const items = queue.data?.items ?? [];
  const meta = queue.data?.meta;

  return (
    <AdminPage
      title="Moderation queue"
      lede="Review uploads against the checklist, publish what is ready and send the rest back with a clear note."
    >
      <Tabs
        label="Filter the moderation queue"
        items={QUEUE_STATUSES.map(([id, label]) => ({ id, label }))}
        value={status}
        onChange={chooseStatus}
      />

      {queue.isPending ? (
        <div className={styles.list} aria-label="Loading moderation queue">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : null}

      {queue.isError ? (
        <ErrorState
          title="Queue unavailable"
          description={
            queue.error instanceof Error
              ? queue.error.message
              : "Could not load the moderation queue."
          }
          onRetry={() => void queue.refetch()}
        />
      ) : null}

      {!queue.isPending && !queue.isError && items.length === 0 ? (
        <EmptyState
          icon={<IconCheck size={28} aria-hidden="true" />}
          title={EMPTY_COPY[status].title}
          description={EMPTY_COPY[status].description}
          action={
            status === "all" ? undefined : (
              <Button variant="secondary" onClick={() => chooseStatus("all")}>
                See the whole queue
              </Button>
            )
          }
        />
      ) : null}

      {items.length > 0 && !queue.isError ? (
        <div className={styles.list}>
          {items.map((item) => (
            <article className={styles.card} key={item.id}>
              <div className={styles.cardHead}>
                <div className={styles.cardCopy}>
                  <h2 className={styles.cardTitle}>{item.title}</h2>
                  <p className={styles.cardMeta}>
                    By {item.owner_display_name} · submitted{" "}
                    {formatDate(item.created_at)}
                  </p>
                </div>
                <StatusPill status={item.status} />
              </div>
              {item.review_note ? (
                <p className={styles.note}>
                  <strong>Last note:</strong> {item.review_note}
                </p>
              ) : null}
              <div className={styles.cardActions}>
                <Button onClick={() => setSelected(item)}>
                  Review {item.title}
                </Button>
              </div>
            </article>
          ))}
        </div>
      ) : null}

      {meta && meta.total_pages > 1 ? (
        <nav className={styles.pager} aria-label="Moderation queue pages">
          <Button
            variant="secondary"
            onClick={() => setPage(page - 1)}
            disabled={page <= 1}
          >
            Previous
          </Button>
          <span>
            Page {meta.page} of {meta.total_pages} · {meta.total}{" "}
            {meta.total === 1 ? "upload" : "uploads"}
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

      <ModerationReviewDialog
        item={selected}
        onClose={() => setSelected(null)}
        onDone={finish}
      />
    </AdminPage>
  );
}
