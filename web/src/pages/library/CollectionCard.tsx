import IconEdit from "@tabler/icons-react/icons/IconEdit";
import IconEye from "@tabler/icons-react/icons/IconEye";
import IconLock from "@tabler/icons-react/icons/IconLock";
import IconTrash from "@tabler/icons-react/icons/IconTrash";
import IconWorld from "@tabler/icons-react/icons/IconWorld";
import { Link } from "react-router-dom";

import type { CollectionSummary } from "../../api/library";
import { ButtonLink } from "../../components/ui/Button";
import { IconButton } from "../../components/ui/IconButton";
import { Pill } from "../../components/ui/Pill";
import styles from "./library.module.css";

export function CollectionCard({
  collection,
  onRename,
  onDelete,
}: {
  collection: CollectionSummary;
  onRename: (collection: CollectionSummary) => void;
  onDelete: (collection: CollectionSummary) => void;
}) {
  const percent =
    collection.item_count > 0
      ? Math.round((collection.studied_count / collection.item_count) * 100)
      : 0;
  return (
    <article className={styles.collectionCard}>
      <div className={styles.savedTop}>
        <Pill tint={collection.visibility === "public" ? "mint" : "aside"}>
          {collection.visibility === "public" ? (
            <IconWorld size={14} aria-hidden="true" />
          ) : (
            <IconLock size={14} aria-hidden="true" />
          )}
          {collection.visibility === "public" ? "Public link" : "Private"}
        </Pill>
        <span className={styles.savedDate}>
          {collection.item_count} {collection.item_count === 1 ? "resource" : "resources"}
        </span>
      </div>

      <h2 className={styles.collectionTitle}>
        <Link to={`/collections/${collection.id}`}>{collection.name}</Link>
      </h2>
      {collection.description ? (
        <p className={styles.collectionText}>{collection.description}</p>
      ) : null}

      <div className={styles.progressRow}>
        <div
          className={styles.progressTrack}
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          aria-label={`${collection.studied_count} of ${collection.item_count} studied`}
        >
          <span className={styles.progressFill} style={{ width: `${percent}%` }} />
        </div>
        <span className={styles.progressText}>
          {collection.studied_count} of {collection.item_count} studied
        </span>
      </div>

      <div className={styles.savedActions}>
        <ButtonLink
          to={`/collections/${collection.id}`}
          variant="secondary"
          aria-label={`Open ${collection.name}`}
        >
          <IconEye size={18} aria-hidden="true" />
          Open path
        </ButtonLink>
        <IconButton
          label={`Rename ${collection.name}`}
          plain
          onClick={() => onRename(collection)}
        >
          <IconEdit size={20} aria-hidden="true" />
        </IconButton>
        <IconButton
          label={`Delete ${collection.name}`}
          plain
          onClick={() => onDelete(collection)}
        >
          <IconTrash size={20} aria-hidden="true" />
        </IconButton>
      </div>
    </article>
  );
}
