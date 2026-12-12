import IconFolderPlus from "@tabler/icons-react/icons/IconFolderPlus";
import IconRoute from "@tabler/icons-react/icons/IconRoute";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { ApiError } from "../../api/client";
import {
  createCollection,
  deleteCollection,
  getCollections,
  updateCollection,
  type CollectionInput,
  type CollectionSummary,
} from "../../api/library";
import { Button } from "../../components/ui/Button";
import { Dialog } from "../../components/ui/Dialog";
import { SkeletonCard } from "../../components/ui/Skeleton";
import { EmptyState, ErrorState } from "../../components/ui/StatePanel";
import { useToast } from "../../components/ui/Toast";
import { CollectionCard } from "./CollectionCard";
import { CollectionFormDialog } from "./CollectionFormDialog";
import styles from "./library.module.css";

type DialogState =
  | { mode: "create" }
  | { mode: "rename"; collection: CollectionSummary }
  | null;

export function CollectionsPanel() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [dialog, setDialog] = useState<DialogState>(null);
  const [pendingDelete, setPendingDelete] = useState<CollectionSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const collections = useQuery({
    queryKey: ["collections", "panel"],
    queryFn: ({ signal }) => getCollections(1, 50, signal),
  });

  function refresh() {
    void queryClient.invalidateQueries({ queryKey: ["collections"] });
    void queryClient.invalidateQueries({ queryKey: ["collection"] });
    void queryClient.invalidateQueries({ queryKey: ["library-stats"] });
  }

  async function save(input: CollectionInput) {
    if (dialog?.mode === "rename") {
      await updateCollection(dialog.collection.id, input);
      showToast("Collection updated.");
    } else {
      await createCollection(input);
      showToast("Collection created.");
    }
    setDialog(null);
    refresh();
  }

  async function remove() {
    if (!pendingDelete) {
      return;
    }
    setDeleting(true);
    try {
      await deleteCollection(pendingDelete.id);
      showToast("Collection deleted. Saved items were kept.");
      setPendingDelete(null);
      refresh();
    } catch (caught) {
      showToast(
        caught instanceof ApiError ? caught.message : "Could not delete the collection.",
      );
    } finally {
      setDeleting(false);
    }
  }

  const items = collections.data?.items ?? [];

  return (
    <section className={styles.panel} aria-label="Collections">
      <div className={styles.panelHead}>
        <div>
          <h2 className={styles.panelTitle}>Study paths</h2>
          <p className={styles.panelText}>
            Order saved resources into a path you can work through. Share a path
            with a read-only link.
          </p>
        </div>
        <Button onClick={() => setDialog({ mode: "create" })}>
          <IconFolderPlus size={18} aria-hidden="true" />
          New collection
        </Button>
      </div>

      {collections.isPending ? (
        <div className={styles.cardGrid} aria-label="Loading collections">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : null}

      {collections.isError ? (
        <ErrorState
          title="Collections unavailable"
          description="Could not load your collections."
          onRetry={() => void collections.refetch()}
        />
      ) : null}

      {!collections.isPending && !collections.isError && items.length === 0 ? (
        <EmptyState
          icon={<IconRoute size={28} aria-hidden="true" />}
          title="No collections yet"
          description="A collection is an ordered study path. Create one, then add saved resources from the Saved tab."
          action={
            <Button onClick={() => setDialog({ mode: "create" })}>
              Create your first collection
            </Button>
          }
        />
      ) : null}

      {items.length > 0 && !collections.isError ? (
        <div className={styles.collectionGrid}>
          {items.map((collection) => (
            <CollectionCard
              key={collection.id}
              collection={collection}
              onRename={(selected) => setDialog({ mode: "rename", collection: selected })}
              onDelete={setPendingDelete}
            />
          ))}
        </div>
      ) : null}

      {dialog ? (
        <CollectionFormDialog
          mode={dialog.mode}
          collection={dialog.mode === "rename" ? dialog.collection : undefined}
          onClose={() => setDialog(null)}
          onSubmit={save}
        />
      ) : null}

      <Dialog
        open={pendingDelete !== null}
        title="Delete this collection?"
        onClose={() => (deleting ? undefined : setPendingDelete(null))}
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => setPendingDelete(null)}
              disabled={deleting}
            >
              Keep it
            </Button>
            <Button variant="danger" onClick={() => void remove()} loading={deleting}>
              Delete collection
            </Button>
          </>
        }
      >
        <p>
          <strong>{pendingDelete?.name}</strong> will be deleted. The resources
          inside stay saved in your library.
        </p>
        <p>This cannot be undone.</p>
      </Dialog>
    </section>
  );
}
