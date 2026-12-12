import IconFolderPlus from "@tabler/icons-react/icons/IconFolderPlus";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { ApiError } from "../../api/client";
import {
  addCollectionItem,
  getCollections,
  type SavedItem,
} from "../../api/library";
import { Button } from "../../components/ui/Button";
import { Dialog } from "../../components/ui/Dialog";
import { Skeleton } from "../../components/ui/Skeleton";
import styles from "./library.module.css";

export function AddToCollectionDialog({
  item,
  onClose,
  onAdded,
}: {
  item: SavedItem;
  onClose: () => void;
  onAdded: () => void;
}) {
  const [savingId, setSavingId] = useState("");
  const [error, setError] = useState("");
  const collections = useQuery({
    queryKey: ["collections", "all"],
    queryFn: ({ signal }) => getCollections(1, 50, signal),
  });

  async function add(collectionId: string) {
    setSavingId(collectionId);
    setError("");
    try {
      await addCollectionItem(collectionId, item.id);
      onAdded();
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Could not add the resource to that collection.",
      );
    } finally {
      setSavingId("");
    }
  }

  return (
    <Dialog
      open
      title="Add to a collection"
      onClose={savingId ? () => undefined : onClose}
      actions={
        <Button variant="secondary" onClick={onClose} disabled={Boolean(savingId)}>
          Close
        </Button>
      }
    >
      <p className={styles.dialogLead}>
        <strong>{item.title}</strong> is already saved. Choose a study path:
      </p>
      {collections.isPending ? (
        <div className={styles.dialogList} aria-label="Loading collections">
          <Skeleton height="3rem" radius="18px" />
          <Skeleton height="3rem" radius="18px" />
        </div>
      ) : null}
      {collections.isError ? (
        <div className={styles.inlineError} role="alert">
          <p>Could not load your collections.</p>
          <Button variant="secondary" onClick={() => void collections.refetch()}>
            Try again
          </Button>
        </div>
      ) : null}
      {collections.data && collections.data.items.length === 0 ? (
        <p className={styles.dialogLead}>
          You have no collections yet. Create one from the Collections tab in My
          Library, then come back.
        </p>
      ) : null}
      {collections.data && collections.data.items.length > 0 ? (
        <ul className={styles.dialogList}>
          {collections.data.items.map((collection) => (
            <li key={collection.id}>
              <button
                type="button"
                className={styles.pickRow}
                disabled={Boolean(savingId)}
                aria-busy={savingId === collection.id || undefined}
                onClick={() => void add(collection.id)}
              >
                <IconFolderPlus size={20} aria-hidden="true" />
                <span>
                  <strong>{collection.name}</strong>
                  <small>
                    {collection.item_count}{" "}
                    {collection.item_count === 1 ? "resource" : "resources"}
                  </small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
    </Dialog>
  );
}
