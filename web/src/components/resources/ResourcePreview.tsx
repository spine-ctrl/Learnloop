import IconExternalLink from "@tabler/icons-react/icons/IconExternalLink";
import IconFileDescription from "@tabler/icons-react/icons/IconFileDescription";
import IconPlayerPlay from "@tabler/icons-react/icons/IconPlayerPlay";
import { useQuery } from "@tanstack/react-query";

import { getPreview, type ResourceDetail } from "../../api/resource";
import { ErrorState } from "../ui/StatePanel";
import { SkeletonCard } from "../ui/Skeleton";
import { fileTypeLabel } from "./ResourceCard";
import styles from "./ResourcePreview.module.css";

export function ResourcePreview({ resource }: { resource: ResourceDetail }) {
  const preview = useQuery({
    queryKey: ["resource-preview", resource.id],
    queryFn: ({ signal }) => getPreview(resource.id, signal),
    enabled: resource.preview_available,
    retry: 1,
  });

  if (resource.kind === "link") {
    return (
      <section className={styles.videoCard} aria-label="Video link">
        <span className={styles.play} aria-hidden="true">
          <IconPlayerPlay size={30} />
        </span>
        <div className={styles.videoCopy}>
          <p className={styles.eyebrow}>External video link</p>
          <h2 className={styles.videoTitle}>{resource.title}</h2>
          {resource.link_url ? (
            <a
              className={styles.videoLink}
              href={resource.link_url}
              target="_blank"
              rel="noreferrer"
            >
              Open on {hostname(resource.link_url)}
              <IconExternalLink size={18} aria-hidden="true" />
            </a>
          ) : null}
        </div>
      </section>
    );
  }

  if (!resource.preview_available) {
    return (
      <section className={styles.downloadOnly} aria-label="Preview unavailable">
        <IconFileDescription size={34} aria-hidden="true" />
        <div>
          <h2 className={styles.downloadTitle}>
            {fileTypeLabel(resource)} preview is not available
          </h2>
          <p className={styles.downloadText}>
            Download the file to open it in its own app. We only preview PDFs and
            images in the browser.
          </p>
        </div>
      </section>
    );
  }

  if (preview.isPending) {
    return (
      <div aria-label="Loading preview">
        <SkeletonCard />
      </div>
    );
  }

  if (preview.isError) {
    return (
      <ErrorState
        title="Preview unavailable"
        description={
          preview.error instanceof Error
            ? preview.error.message
            : "Could not load the preview."
        }
        onRetry={() => void preview.refetch()}
      />
    );
  }

  if (resource.file_type === "pdf") {
    return (
      <div className={styles.previewFrame}>
        <iframe src={preview.data.url} title={`Preview of ${resource.title}`} />
      </div>
    );
  }

  return (
    <div className={styles.imageFrame}>
      <img src={preview.data.url} alt={`Preview of ${resource.title}`} />
    </div>
  );
}

function hostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "the video site";
  }
}
