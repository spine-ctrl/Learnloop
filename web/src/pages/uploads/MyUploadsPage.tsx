import IconUpload from "@tabler/icons-react/icons/IconUpload";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router-dom";

import {
  deleteUpload,
  getUploadsPage,
  UPLOAD_STATUSES,
  type UploadStatusTab,
} from "../../api/uploads";
import type { Resource } from "../../api/resources";
import { ApiError } from "../../api/client";
import { RequireAuth } from "../../auth/RequireAuth";
import { Button, ButtonLink } from "../../components/ui/Button";
import { Dialog } from "../../components/ui/Dialog";
import { SkeletonCard } from "../../components/ui/Skeleton";
import { EmptyState, ErrorState } from "../../components/ui/StatePanel";
import { Tabs } from "../../components/ui/Tabs";
import { useToast } from "../../components/ui/Toast";
import { UploadCard } from "./UploadCard";
import styles from "./upload.module.css";

export function MyUploadsPage() {
  return (
    <RequireAuth>
      <UploadsView />
    </RequireAuth>
  );
}

function UploadsView() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [tab, setTab] = useState<UploadStatusTab>("all");
  const [page, setPage] = useState(1);
  const [pendingDelete, setPendingDelete] = useState<Resource | null>(null);
  const [deleting, setDeleting] = useState(false);

  const uploads = useQuery({
    queryKey: ["my-uploads-page", tab, page],
    queryFn: ({ signal }) => getUploadsPage(tab, page, 12, signal),
  });

  function chooseTab(next: UploadStatusTab) {
    setTab(next);
    setPage(1);
  }

  async function remove() {
    if (!pendingDelete) {
      return;
    }
    setDeleting(true);
    try {
      await deleteUpload(pendingDelete.id);
      showToast("Upload deleted.");
      setPendingDelete(null);
      void queryClient.invalidateQueries({ queryKey: ["my-uploads-page"] });
      void queryClient.invalidateQueries({ queryKey: ["my-uploads"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      if (uploads.data && uploads.data.items.length === 1 && page > 1) {
        setPage(page - 1);
      }
    } catch (caught) {
      showToast(
        caught instanceof ApiError ? caught.message : "Could not delete the upload.",
      );
    } finally {
      setDeleting(false);
    }
  }

  const items = uploads.data?.items ?? [];
  const meta = uploads.data?.meta;

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <div>
          <p className={styles.eyebrow}>Contribute</p>
          <h1 className={styles.title}>My uploads</h1>
          <p className={styles.lede}>
            Track reviews, fix moderator notes and keep your shared resources up
            to date.
          </p>
        </div>
        <ButtonLink to="/upload">
          <IconUpload size={18} aria-hidden="true" />
          Upload
        </ButtonLink>
      </header>

      <Tabs
        label="Filter uploads by status"
        items={UPLOAD_STATUSES.map(([id, label]) => ({ id, label }))}
        value={tab}
        onChange={chooseTab}
      />

      {uploads.isPending ? (
        <div className={styles.skeletons} aria-label="Loading your uploads">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : null}

      {uploads.isError ? (
        <ErrorState
          title="Uploads unavailable"
          description={
            uploads.error instanceof Error
              ? uploads.error.message
              : "Could not load your uploads."
          }
          onRetry={() => void uploads.refetch()}
        />
      ) : null}

      {!uploads.isPending && !uploads.isError && items.length === 0 ? (
        <EmptyState
          icon={<IconUpload size={28} aria-hidden="true" />}
          title={tab === "all" ? "No uploads yet" : "Nothing in this tab"}
          description={
            tab === "all"
              ? "Share notes, a past paper or a video link. Your first three uploads are reviewed before they go live."
              : "When an upload reaches this status, it will show up here."
          }
          action={
            tab === "all" ? (
              <ButtonLink to="/upload">Upload your first resource</ButtonLink>
            ) : (
              <Button variant="secondary" onClick={() => chooseTab("all")}>
                See all uploads
              </Button>
            )
          }
        />
      ) : null}

      {items.length > 0 && !uploads.isError ? (
        <div className={styles.uploadList}>
          {items.map((resource) => (
            <UploadCard
              key={resource.id}
              resource={resource}
              onDelete={setPendingDelete}
            />
          ))}
        </div>
      ) : null}

      {meta && meta.total_pages > 1 ? (
        <nav className={styles.pager} aria-label="Upload pages">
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

      <p className={styles.footNote}>
        Public resources can be opened from <Link to="/explore">Explore</Link>.
        Uploads waiting for review are visible only to you and moderators.
      </p>

      <Dialog
        open={pendingDelete !== null}
        title="Delete this upload?"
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
              Delete upload
            </Button>
          </>
        }
      >
        <p>
          <strong>{pendingDelete?.title}</strong> will be removed from LearnLoop,
          including its file and saved copies in libraries.
        </p>
        <p>This cannot be undone.</p>
      </Dialog>
    </div>
  );
}
