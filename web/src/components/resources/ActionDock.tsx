import IconBookmark from "@tabler/icons-react/icons/IconBookmark";
import IconCircleCheck from "@tabler/icons-react/icons/IconCircleCheck";
import IconDownload from "@tabler/icons-react/icons/IconDownload";
import IconExternalLink from "@tabler/icons-react/icons/IconExternalLink";
import IconFlag from "@tabler/icons-react/icons/IconFlag";
import IconShare from "@tabler/icons-react/icons/IconShare";
import IconStar from "@tabler/icons-react/icons/IconStar";
import { useState } from "react";

import { getDownload, type ResourceDetail } from "../../api/resource";
import { useToast } from "../ui/Toast";
import styles from "./ActionDock.module.css";

interface ActionDockProps {
  resource: ResourceDetail;
  signedIn: boolean;
  saving: boolean;
  studying: boolean;
  onGuest: (action: string) => void;
  onToggleSave: () => void;
  onToggleStudy: () => void;
  onRate: () => void;
  onReport: () => void;
}

export function ActionDock({
  resource,
  signedIn,
  saving,
  studying,
  onGuest,
  onToggleSave,
  onToggleStudy,
  onRate,
  onReport,
}: ActionDockProps) {
  const { showToast } = useToast();
  const [downloading, setDownloading] = useState(false);
  const studied = resource.study_status === "studied";

  function guarded(action: string, run: () => void) {
    if (!signedIn) {
      onGuest(action);
      return;
    }
    run();
  }

  async function download() {
    setDownloading(true);
    try {
      const file = await getDownload(resource.id);
      window.location.assign(file.url);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Download failed.");
    } finally {
      setDownloading(false);
    }
  }

  async function share() {
    const url = new URL(
      resource.share_url ?? `/resources/${resource.id}`,
      window.location.origin,
    ).toString();
    try {
      await navigator.clipboard.writeText(url);
      showToast("Link copied to your clipboard.");
    } catch {
      showToast("Could not copy the link. Copy it from the address bar.");
    }
  }

  return (
    <div className={styles.dock} role="group" aria-label="Resource actions">
      {resource.kind === "link" && resource.link_url ? (
        <a
          className={styles.mainAction}
          href={resource.link_url}
          target="_blank"
          rel="noreferrer"
          aria-label="Open the video link"
        >
          <IconExternalLink size={18} aria-hidden="true" />
          <span className={styles.mainLabel}>Open link</span>
        </a>
      ) : (
        <button
          type="button"
          className={styles.mainAction}
          onClick={() => void download()}
          disabled={downloading}
          aria-busy={downloading || undefined}
          aria-label="Download the file"
        >
          <IconDownload size={18} aria-hidden="true" />
          <span className={styles.mainLabel}>
            {downloading ? "Preparing" : "Download"}
          </span>
        </button>
      )}

      <button
        type="button"
        className={`${styles.round} ${styles.save}`}
        aria-label={resource.saved ? "Remove from saved" : "Save resource"}
        aria-pressed={resource.saved}
        disabled={saving}
        onClick={() => guarded("save this resource", onToggleSave)}
      >
        <IconBookmark size={20} aria-hidden="true" />
      </button>
      <button
        type="button"
        className={`${styles.round} ${styles.study}`}
        aria-label={studied ? "Mark as not studied" : "Mark as studied"}
        aria-pressed={studied}
        disabled={studying}
        onClick={() => guarded("track your study progress", onToggleStudy)}
      >
        <IconCircleCheck size={20} aria-hidden="true" />
      </button>
      <button
        type="button"
        className={`${styles.round} ${styles.rate}`}
        aria-label="Rate this resource"
        onClick={() => guarded("rate this resource", onRate)}
      >
        <IconStar size={20} aria-hidden="true" />
      </button>
      <button
        type="button"
        className={`${styles.round} ${styles.share}`}
        aria-label="Share resource"
        onClick={() => void share()}
      >
        <IconShare size={20} aria-hidden="true" />
      </button>
      <button
        type="button"
        className={`${styles.round} ${styles.report}`}
        aria-label="Report resource"
        onClick={() => guarded("report this resource", onReport)}
      >
        <IconFlag size={20} aria-hidden="true" />
      </button>
    </div>
  );
}
