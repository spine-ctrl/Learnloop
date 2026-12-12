import IconBookmark from "@tabler/icons-react/icons/IconBookmark";
import IconEye from "@tabler/icons-react/icons/IconEye";
import IconLock from "@tabler/icons-react/icons/IconLock";
import IconPlus from "@tabler/icons-react/icons/IconPlus";
import IconTrash from "@tabler/icons-react/icons/IconTrash";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router-dom";

import { ApiError } from "../../api/client";
import { getSavedItems, unsaveResource, type SavedItem } from "../../api/library";
import { Button, ButtonLink } from "../../components/ui/Button";
import { Dialog } from "../../components/ui/Dialog";
import { Pill, StatusPill } from "../../components/ui/Pill";
import { SkeletonCard } from "../../components/ui/Skeleton";
import { EmptyState, ErrorState } from "../../components/ui/StatePanel";
import { useToast } from "../../components/ui/Toast";
import { formatDate, titleCase } from "../../lib/format";
import { AddToCollectionDialog } from "./AddToCollectionDialog";
import styles from "./library.module.css";
import { tintClass } from "./tint";

export function SavedPanel({ mode }: { mode: "saved" | "studied" }) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [page, setPage] = useState(1);
  const [pendingRemove, setPendingRemove] = useState<SavedItem | null>(null);
  const [addItem, setAddItem] = useState<SavedItem | null>(null);
  const [removing, setRemoving] = useState(false);

  const saved = useQuery({
    queryKey: ["saved", mode, page],
    queryFn: ({ signal }) =>
      getSavedItems(page, 20, mode === "studied" ? "studied" : undefined, signal),
  });

  async function remove() {
    if (!pendingRemove) {
      return;
    }
    setRemoving(true);
    try {
      await unsaveResource(pendingRemove.id);
      showToast("Removed from your library.");
      setPendingRemove(null);
      for (const key of [
        ["saved"],
        ["library-stats"],
        ["collections"],
        ["collection"],
        ["dashboard"],
        ["resource"],
      ]) {
        void queryClient.invalidateQueries({ queryKey: key });
      }
    } catch (caught) {
      showToast(
        caught instanceof ApiError ? caught.message : "Could not remove that item.",
      );
    } finally {
      setRemoving(false);
    }
  }

  const items = saved.data?.items ?? [];
  const meta = saved.data?.meta;

  return (
    <section className={styles.panel} aria-label={mode === "studied" ? "Studied resources" : "Saved resources"}>
      {saved.isPending ? (
        <div className={styles.cardGrid} aria-label="Loading saved resources">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : null}

      {saved.isError ? (
        <ErrorState
          title="Library unavailable"
          description="Could not load your saved resources."
          onRetry={() => void saved.refetch()}
        />
      ) : null}

      {!saved.isPending && !saved.isError && items.length === 0 ? (
        <EmptyState
          icon={<IconBookmark size={28} aria-hidden="true" />}
          title={mode === "studied" ? "Nothing studied yet" : "Your library is empty"}
          description={
            mode === "studied"
              ? "Mark a saved resource as studied and it will appear here with your progress."
              : "Save resources from Explore to build your library. Saved items also appear on your dashboard."
          }
          action={
            <ButtonLink to={mode === "studied" ? "/library" : "/explore"}>
              {mode === "studied" ? "See saved items" : "Explore resources"}
            </ButtonLink>
          }
        />
      ) : null}

      {!saved.isError && items.length > 0 ? (
        <ul className={styles.savedList}>
          {items.map((item) => (
            <li
              key={item.id}
              className={`${styles.savedCard} ${tintClass(item.tint)}`}
            >
              <div className={styles.savedTop}>
                <div className={styles.pillRow}>
                  <Pill tint={item.tint === "mint" ? "mint" : "sky"}>
                    {item.kind === "link"
                      ? "Video"
                      : (item.file_type ?? "File").toUpperCase()}
                  </Pill>
                  <StatusPill
                    status={item.study_status}
                    label={titleCase(item.study_status)}
                  />
                  {item.availability === "unavailable" ? (
                    <Pill tint="danger">
                      <IconLock size={14} aria-hidden="true" />
                      No longer available
                    </Pill>
                  ) : null}
                </div>
                <span className={styles.savedDate}>
                  Saved {formatDate(item.saved_at)}
                </span>
              </div>

              <h2 className={styles.savedTitle}>
                {item.availability === "available" ? (
                  <Link to={`/resources/${item.id}`}>{item.title}</Link>
                ) : (
                  item.title
                )}
              </h2>

              <div className={styles.savedActions}>
                {item.availability === "available" ? (
                  <>
                    <ButtonLink
                      to={`/resources/${item.id}`}
                      variant="secondary"
                      aria-label={`Open ${item.title}`}
                    >
                      <IconEye size={18} aria-hidden="true" />
                      Open
                    </ButtonLink>
                    <Button
                      variant="ghost"
                      aria-label={`Add ${item.title} to a collection`}
                      onClick={() => setAddItem(item)}
                    >
                      <IconPlus size={18} aria-hidden="true" />
                      Add to collection
                    </Button>
                  </>
                ) : null}
                <Button
                  variant="ghost"
                  aria-label={`Remove ${item.title} from saved`}
                  onClick={() => setPendingRemove(item)}
                >
                  <IconTrash size={18} aria-hidden="true" />
                  Remove
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      {meta && meta.total_pages > 1 ? (
        <nav className={styles.pager} aria-label="Saved item pages">
          <Button
            variant="secondary"
            onClick={() => setPage(page - 1)}
            disabled={page <= 1}
          >
            Previous
          </Button>
          <span>
            Page {meta.page} of {meta.total_pages} · {meta.total}{" "}
            {meta.total === 1 ? "resource" : "resources"}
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

      <Dialog
        open={pendingRemove !== null}
        title={pendingRemove?.availability === "available" ? "Remove from saved?" : "Remove unavailable item?"}
        onClose={() => (removing ? undefined : setPendingRemove(null))}
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => setPendingRemove(null)}
              disabled={removing}
            >
              Keep it
            </Button>
            <Button variant="danger" onClick={() => void remove()} loading={removing}>
              Remove
            </Button>
          </>
        }
      >
        <p>
          <strong>{pendingRemove?.title}</strong> will leave your saved items,
          collections and study progress.
        </p>
        <p>
          {pendingRemove?.availability === "available"
            ? "You can save it again from Explore."
            : "This resource is no longer public, so removing it is the only action."}
        </p>
      </Dialog>

      {addItem ? (
        <AddToCollectionDialog
          item={addItem}
          onClose={() => setAddItem(null)}
          onAdded={() => {
            showToast("Added to the collection.");
            setAddItem(null);
            void queryClient.invalidateQueries({ queryKey: ["collections"] });
            void queryClient.invalidateQueries({ queryKey: ["collection"] });
          }}
        />
      ) : null}
    </section>
  );
}
