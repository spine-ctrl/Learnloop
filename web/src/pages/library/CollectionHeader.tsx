import IconArrowLeft from "@tabler/icons-react/icons/IconArrowLeft";
import IconEdit from "@tabler/icons-react/icons/IconEdit";
import IconLink from "@tabler/icons-react/icons/IconLink";
import IconLock from "@tabler/icons-react/icons/IconLock";
import IconTrash from "@tabler/icons-react/icons/IconTrash";
import IconWorld from "@tabler/icons-react/icons/IconWorld";
import { useState } from "react";

import type { CollectionDetail, CollectionInput } from "../../api/library";
import { Button, ButtonLink } from "../../components/ui/Button";
import { Dialog } from "../../components/ui/Dialog";
import { IconButton } from "../../components/ui/IconButton";
import { Pill } from "../../components/ui/Pill";
import { CollectionFormDialog } from "./CollectionFormDialog";
import styles from "./library.module.css";
import { ProgressRing } from "./ProgressRing";

export function CollectionHeader({
  data,
  sharing,
  onToggleShare,
  onCopyLink,
  onRename,
  onDelete,
}: {
  data: CollectionDetail;
  sharing: boolean;
  onToggleShare: () => void;
  onCopyLink: () => void;
  onRename: (input: CollectionInput) => Promise<void>;
  onDelete: () => Promise<boolean>;
}) {
  const [renameOpen, setRenameOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const total = data.progress.total;
  const studied = data.progress.studied;

  async function deleteCollection() {
    setDeleting(true);
    const removed = await onDelete();
    setDeleting(false);
    if (removed) {
      setDeleteOpen(false);
    }
  }

  return (
    <>
      <div className={styles.pageTop}>
        <ButtonLink to="/library" variant="ghost">
          <IconArrowLeft size={18} aria-hidden="true" />
          My Library
        </ButtonLink>
        <div className={styles.headActions}>
          <Button variant="secondary" onClick={() => setRenameOpen(true)}>
            <IconEdit size={18} aria-hidden="true" />
            Rename
          </Button>
          <IconButton
            label="Delete collection"
            plain
            onClick={() => setDeleteOpen(true)}
          >
            <IconTrash size={20} aria-hidden="true" />
          </IconButton>
        </div>
      </div>

      <header className={styles.collectionHead}>
        <div className={styles.collectionHeadMain}>
          <p className={styles.eyebrow}>Study path</p>
          <h1 className={styles.title}>{data.name}</h1>
          {data.description ? <p className={styles.lede}>{data.description}</p> : null}
          <div className={styles.pillRow}>
            <Pill tint={data.visibility === "public" ? "mint" : "aside"}>
              {data.visibility === "public" ? (
                <IconWorld size={14} aria-hidden="true" />
              ) : (
                <IconLock size={14} aria-hidden="true" />
              )}
              {data.visibility === "public" ? "Public link" : "Private"}
            </Pill>
            <Pill tint="aside">
              {total} {total === 1 ? "resource" : "resources"}
            </Pill>
          </div>
          <div className={styles.headActions}>
            <Button variant="secondary" onClick={onToggleShare} loading={sharing}>
              {data.visibility === "public" ? "Make private" : "Make public"}
            </Button>
            {data.visibility === "public" ? (
              <Button onClick={onCopyLink}>
                <IconLink size={18} aria-hidden="true" />
                Copy link
              </Button>
            ) : null}
          </div>
        </div>
        <div className={styles.ringBox}>
          <ProgressRing studied={studied} total={total} />
          <p className={styles.ringText}>
            {studied} of {total} studied
          </p>
        </div>
      </header>

      {renameOpen ? (
        <CollectionFormDialog
          mode="rename"
          collection={data}
          onClose={() => setRenameOpen(false)}
          onSubmit={async (input) => {
            await onRename(input);
            setRenameOpen(false);
          }}
        />
      ) : null}

      <Dialog
        open={deleteOpen}
        title="Delete this collection?"
        onClose={() => (deleting ? undefined : setDeleteOpen(false))}
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => setDeleteOpen(false)}
              disabled={deleting}
            >
              Keep it
            </Button>
            <Button
              variant="danger"
              onClick={() => void deleteCollection()}
              loading={deleting}
            >
              Delete collection
            </Button>
          </>
        }
      >
        <p>
          <strong>{data.name}</strong> will be deleted. The resources inside stay
          saved in your library.
        </p>
        <p>This cannot be undone.</p>
      </Dialog>
    </>
  );
}
