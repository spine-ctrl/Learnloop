import IconEdit from "@tabler/icons-react/icons/IconEdit";
import IconEye from "@tabler/icons-react/icons/IconEye";
import IconTrash from "@tabler/icons-react/icons/IconTrash";
import { Link } from "react-router-dom";

import type { Resource } from "../../api/resources";
import { Button, ButtonLink } from "../../components/ui/Button";
import { Pill, StatusPill } from "../../components/ui/Pill";
import { formatCount, formatDate } from "../../lib/format";
import { statusLabel } from "./uploadForm";
import styles from "./upload.module.css";

export function UploadCard({
  resource,
  onDelete,
}: {
  resource: Resource;
  onDelete: (resource: Resource) => void;
}) {
  const format = resource.kind === "link" ? "Video link" : (resource.file_type ?? "File").toUpperCase();
  return (
    <article className={styles.uploadCard}>
      <div className={styles.uploadTop}>
        <div className={styles.uploadPills}>
          <StatusPill status={resource.status} label={statusLabel(resource.status)} />
          <Pill tint={tintFor(resource.category.tint)}>{resource.category.name}</Pill>
          <Pill>{format}</Pill>
        </div>
        <span className={styles.uploadDate}>
          Added {formatDate(resource.created_at)}
        </span>
      </div>

      <h2 className={styles.uploadTitle}>
        {resource.status === "published" ? (
          <Link to={`/resources/${resource.id}`}>{resource.title}</Link>
        ) : (
          resource.title
        )}
      </h2>
      {resource.description ? (
        <p className={styles.uploadText}>{resource.description}</p>
      ) : null}

      {resource.review_note ? (
        <p className={styles.reviewNote}>
          <strong>Moderator note:</strong> {resource.review_note}
        </p>
      ) : null}

      <div className={styles.uploadMeta}>
        <span>
          <IconEye size={18} aria-hidden="true" />
          {formatCount(resource.view_count)} views
        </span>
        <span>{formatCount(resource.download_count)} downloads</span>
        <span>{formatCount(resource.comment_count)} comments</span>
      </div>

      <div className={styles.uploadActions}>
        <ButtonLink
          to={`/uploads/${resource.id}/edit`}
          variant="secondary"
          aria-label={`Edit ${resource.title}`}
        >
          <IconEdit size={18} aria-hidden="true" />
          Edit
        </ButtonLink>
        <Button
          variant="ghost"
          aria-label={`Delete ${resource.title}`}
          onClick={() => onDelete(resource)}
        >
          <IconTrash size={18} aria-hidden="true" />
          Delete
        </Button>
      </div>
    </article>
  );
}

function tintFor(tint: string): "sky" | "mint" | "lilac" | "butter" | "peach" {
  if (tint === "mint" || tint === "lilac" || tint === "butter" || tint === "peach") {
    return tint;
  }
  return "sky";
}
