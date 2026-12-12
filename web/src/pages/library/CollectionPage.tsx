import IconLock from "@tabler/icons-react/icons/IconLock";
import IconWorld from "@tabler/icons-react/icons/IconWorld";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { ApiError } from "../../api/client";
import {
  deleteCollection,
  getCollection,
  reorderCollection,
  removeCollectionItem,
  shareCollection,
  unshareCollection,
  updateCollection,
  type CollectionInput,
  type CollectionItem,
} from "../../api/library";
import { setStudyStatus } from "../../api/resource";
import { RequireAuth } from "../../auth/RequireAuth";
import { ButtonLink } from "../../components/ui/Button";
import { SkeletonCard } from "../../components/ui/Skeleton";
import { EmptyState, ErrorState } from "../../components/ui/StatePanel";
import { useToast } from "../../components/ui/Toast";
import { CollectionHeader } from "./CollectionHeader";
import styles from "./library.module.css";
import { StudyPath } from "./StudyPath";

export function CollectionPage() {
  return (
    <RequireAuth>
      <CollectionView />
    </RequireAuth>
  );
}

function CollectionView() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [items, setItems] = useState<CollectionItem[]>([]);
  const [busyId, setBusyId] = useState("");
  const [sharing, setSharing] = useState(false);

  const collection = useQuery({
    queryKey: ["collection", id],
    queryFn: ({ signal }) => getCollection(id, signal),
    enabled: Boolean(id),
  });

  useEffect(() => {
    if (collection.data) {
      setItems(collection.data.items);
    }
  }, [collection.data]);

  function refresh() {
    void queryClient.invalidateQueries({ queryKey: ["collection", id] });
    void queryClient.invalidateQueries({ queryKey: ["collections"] });
    void queryClient.invalidateQueries({ queryKey: ["saved"] });
    void queryClient.invalidateQueries({ queryKey: ["library-stats"] });
  }

  function move(from: number, to: number) {
    const previous = items;
    const next = [...items];
    const [moved] = next.splice(from, 1);
    if (!moved) {
      return;
    }
    next.splice(to, 0, moved);
    setItems(next);
    reorderCollection(
      id,
      next.map((item) => item.resource_id),
    )
      .then(() => {
        showToast("Study path reordered.");
        refresh();
      })
      .catch(() => {
        setItems(previous);
        showToast("Could not save the new order. Try again.");
      });
  }

  async function toggleStudied(item: CollectionItem) {
    setBusyId(item.resource_id);
    const nextStatus = item.study_status === "studied" ? "not_studied" : "studied";
    try {
      await setStudyStatus(item.resource_id, nextStatus);
      setItems((current) =>
        current.map((entry) =>
          entry.resource_id === item.resource_id
            ? { ...entry, study_status: nextStatus }
            : entry,
        ),
      );
      refresh();
    } catch (caught) {
      showToast(
        caught instanceof ApiError
          ? caught.message
          : "Could not change study status.",
      );
    } finally {
      setBusyId("");
    }
  }

  async function removeItem(item: CollectionItem) {
    setBusyId(item.resource_id);
    try {
      await removeCollectionItem(id, item.resource_id);
      setItems((current) =>
        current.filter((entry) => entry.resource_id !== item.resource_id),
      );
      showToast("Removed from the study path.");
      refresh();
    } catch (caught) {
      showToast(
        caught instanceof ApiError ? caught.message : "Could not remove that item.",
      );
    } finally {
      setBusyId("");
    }
  }

  async function rename(input: CollectionInput) {
    await updateCollection(id, input);
    showToast("Collection updated.");
    refresh();
  }

  async function removeCollection(): Promise<boolean> {
    try {
      await deleteCollection(id);
      refresh();
      showToast("Collection deleted.");
      navigate("/library", { replace: true });
      return true;
    } catch (caught) {
      showToast(
        caught instanceof ApiError
          ? caught.message
          : "Could not delete the collection.",
      );
      return false;
    }
  }

  async function toggleShare() {
    if (!collection.data) {
      return;
    }
    setSharing(true);
    try {
      if (collection.data.visibility === "public") {
        await unshareCollection(id);
        showToast("Sharing turned off. The old link no longer works.");
      } else {
        await shareCollection(id);
        showToast("Collection is public. Copy the link to share it.");
      }
      refresh();
    } catch (caught) {
      showToast(
        caught instanceof ApiError ? caught.message : "Could not change sharing.",
      );
    } finally {
      setSharing(false);
    }
  }

  async function copyLink() {
    if (!collection.data?.share_url) {
      return;
    }
    const token = collection.data.share_url.split("/").pop();
    const url = `${window.location.origin}/collections/share/${token}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast("Link copied.");
    } catch {
      showToast("Could not copy the link. Select it from the address bar.");
    }
  }

  if (collection.isPending) {
    return (
      <div className={styles.page} aria-label="Loading collection">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  if (collection.isError) {
    const locked =
      collection.error instanceof ApiError && collection.error.status === 404;
    return locked ? (
      <EmptyState
        icon={<IconLock size={28} aria-hidden="true" />}
        title="Collection not available"
        description="This study path may have been deleted, or it does not belong to your account."
        action={<ButtonLink to="/library">Back to My Library</ButtonLink>}
      />
    ) : (
      <ErrorState
        title="Collection unavailable"
        description="Could not load this study path."
        onRetry={() => void collection.refetch()}
      />
    );
  }

  const data = collection.data;

  return (
    <div className={styles.page}>
      <CollectionHeader
        data={data}
        sharing={sharing}
        onToggleShare={() => void toggleShare()}
        onCopyLink={() => void copyLink()}
        onRename={rename}
        onDelete={removeCollection}
      />

      {items.length === 0 ? (
        <EmptyState
          icon={<IconWorld size={28} aria-hidden="true" />}
          title="This path is empty"
          description="Save resources from Explore, then add them to this collection from the Saved tab in My Library."
          action={<ButtonLink to="/explore">Find resources</ButtonLink>}
        />
      ) : (
        <StudyPath
          items={items}
          editable
          onMove={move}
          onToggleStudied={(item) => void toggleStudied(item as CollectionItem)}
          onRemove={(item) => void removeItem(item as CollectionItem)}
          busyId={busyId}
        />
      )}
    </div>
  );
}
