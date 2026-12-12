import IconAlertTriangle from "@tabler/icons-react/icons/IconAlertTriangle";

import { formatBytes } from "../../lib/format";
import {
  formatLimit,
  parseTags,
  type UploadValues,
} from "./uploadForm";
import styles from "./upload.module.css";

export function ReviewStep({
  values,
  categories,
  maxBytes,
  serverError,
  warnings,
}: {
  values: UploadValues;
  categories: Array<{ id: string; name: string }>;
  maxBytes: number;
  serverError: string;
  warnings: string[];
}) {
  const tags = parseTags(values.tagsText);
  const category = categories.find((item) => item.id === values.category_id);
  const source =
    values.kind === "file"
      ? values.file
        ? `${values.file.name} · ${formatBytes(values.file.size)}`
        : "No file chosen"
      : values.external_url || "No video link";

  return (
    <section className={styles.step} aria-labelledby="review-title">
      <div className={styles.stepHead}>
        <p className={styles.eyebrow}>Step 3</p>
        <h2 className={styles.stepTitle} id="review-title">
          Check before you send it
        </h2>
        <p className={styles.stepText}>
          You can edit this upload later. First uploads from new contributors
          are reviewed by a moderator.
        </p>
      </div>

      <dl className={styles.summary}>
        <div>
          <dt>Title</dt>
          <dd>{values.title.trim() || "Not set"}</dd>
        </div>
        <div>
          <dt>Description</dt>
          <dd className={styles.summaryText}>{values.description.trim() || "Not set"}</dd>
        </div>
        <div>
          <dt>Subject</dt>
          <dd>{category?.name ?? "Not chosen"}</dd>
        </div>
        <div>
          <dt>Grade</dt>
          <dd>{values.grade ? `Grade ${values.grade}` : "Not chosen"}</dd>
        </div>
        <div>
          <dt>Language</dt>
          <dd>{values.language || "Not set"}</dd>
        </div>
        <div>
          <dt>Board</dt>
          <dd>{values.board.trim() || "Not set"}</dd>
        </div>
        <div>
          <dt>Locality</dt>
          <dd>{values.locality.trim() || "Not set"}</dd>
        </div>
        <div>
          <dt>Tags</dt>
          <dd>{tags.length > 0 ? tags.map((tag) => `#${tag}`).join(" ") : "None"}</dd>
        </div>
        <div>
          <dt>{values.kind === "file" ? "File" : "Video link"}</dt>
          <dd className={styles.summaryText}>{source}</dd>
        </div>
      </dl>

      <p className={styles.hint}>
        Maximum file size is {formatLimit(maxBytes)}. Published files can be
        previewed in the browser when they are PDFs or images.
      </p>

      {warnings.length > 0 ? (
        <div className={styles.warning} role="status">
          <IconAlertTriangle size={20} aria-hidden="true" />
          <div>
            <strong>A moderator may spot a duplicate.</strong>
            <ul>
              {warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
            <p>You can still upload if yours is different.</p>
          </div>
        </div>
      ) : null}

      {serverError ? (
        <p className={styles.error} role="alert">
          {serverError}
        </p>
      ) : null}
    </section>
  );
}
