import IconDownload from "@tabler/icons-react/icons/IconDownload";
import IconEye from "@tabler/icons-react/icons/IconEye";
import IconPlayerPlay from "@tabler/icons-react/icons/IconPlayerPlay";
import IconStar from "@tabler/icons-react/icons/IconStar";
import { Link } from "react-router-dom";

import type { Resource } from "../../api/resources";
import { initialsFor, formatCount, pluralize } from "../../lib/format";
import { CategoryIcon, iconForCategoryName } from "../../lib/categoryIcons";
import styles from "./ResourceCard.module.css";

const tintClass: Record<string, string> = {
  sky: styles.tintSky,
  mint: styles.tintMint,
  lilac: styles.tintLilac,
  butter: styles.tintButter,
  peach: styles.tintPeach,
};

const fileLabels: Record<string, string> = {
  pdf: "PDF",
  docx: "Word document",
  pptx: "Presentation",
  jpg: "Image",
  png: "Image",
  txt: "Text file",
  video: "Video",
};

export function fileTypeLabel(resource: Resource): string {
  if (resource.kind === "link") {
    return "Video link";
  }
  return fileLabels[resource.file_type ?? ""] ?? "File";
}

export function ResourceCard({
  resource,
  compact = false,
}: {
  resource: Resource;
  compact?: boolean;
}) {
  const tint = tintClass[resource.category.tint] ?? styles.tintSky;
  const uploader = resource.owner_display_name ?? "Contributor";
  return (
    <article className={compact ? `${styles.card} ${styles.compact}` : styles.card}>
      <div className={styles.top}>
        <span className={styles.meta}>
          {resource.kind === "link" ? (
            <IconPlayerPlay size={16} aria-hidden="true" />
          ) : null}
          {fileTypeLabel(resource)}
          {resource.language ? <span aria-hidden="true"> · </span> : null}
          {resource.language}
        </span>
        <span className={`${styles.categoryBadge} ${tint}`} aria-hidden="true">
          <CategoryIcon name={iconForCategoryName(resource.category.name)} />
        </span>
      </div>

      <Link to={`/resources/${resource.id}`} className={styles.titleLink}>
        <h3 className={styles.title}>{resource.title}</h3>
      </Link>
      {resource.description ? (
        <p className={styles.description}>{resource.description}</p>
      ) : (
        <p className={styles.descriptionMuted}>No description yet.</p>
      )}

      <div className={styles.pills}>
        <span className={styles.pill}>{resource.category.name}</span>
        {resource.grade ? (
          <span className={styles.pill}>Grade {resource.grade}</span>
        ) : null}
        <span className={styles.rating}>
          <IconStar size={15} aria-hidden="true" />
          {resource.average_rating > 0
            ? resource.average_rating.toFixed(1)
            : "Not rated"}
        </span>
      </div>

      <footer className={styles.footer}>
        <span className={styles.uploader}>
          <span className={`${styles.avatar} ${tint}`} aria-hidden="true">
            {initialsFor(uploader)}
          </span>
          <span className={styles.uploaderName}>{uploader}</span>
        </span>
        <span className={styles.stats}>
          <span aria-label={`${formatCount(resource.view_count)} ${pluralize(resource.view_count, "view", "views")}`}>
            <IconEye size={16} aria-hidden="true" />
            {formatCount(resource.view_count)}
          </span>
          <span aria-label={`${formatCount(resource.download_count)} ${pluralize(resource.download_count, "download", "downloads")}`}>
            <IconDownload size={16} aria-hidden="true" />
            {formatCount(resource.download_count)}
          </span>
        </span>
      </footer>
    </article>
  );
}

export function ResourceCardSkeleton() {
  return (
    <div className={styles.skeleton} aria-hidden="true">
      <span className={styles.skeletonLine} style={{ width: "34%" }} />
      <span className={styles.skeletonTitle} />
      <span className={styles.skeletonLine} style={{ width: "88%" }} />
      <span className={styles.skeletonLine} style={{ width: "62%" }} />
      <span className={styles.skeletonFooter} />
    </div>
  );
}
