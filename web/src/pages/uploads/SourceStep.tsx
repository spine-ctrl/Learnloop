import IconAlertTriangle from "@tabler/icons-react/icons/IconAlertTriangle";
import IconFileDescription from "@tabler/icons-react/icons/IconFileDescription";
import IconLink from "@tabler/icons-react/icons/IconLink";
import IconUpload from "@tabler/icons-react/icons/IconUpload";
import IconX from "@tabler/icons-react/icons/IconX";
import { useRef, useState, type DragEvent } from "react";

import type { DiscoveryMeta } from "../../api/discovery";
import { Button } from "../../components/ui/Button";
import { formatBytes } from "../../lib/format";
import { formatLimit, type UploadErrors, type UploadValues } from "./uploadForm";
import styles from "./upload.module.css";

export function SourceStep({
  values,
  errors,
  meta,
  onChange,
  mode,
  currentFile,
  currentStatus,
}: {
  values: UploadValues;
  errors: UploadErrors;
  meta: DiscoveryMeta;
  onChange: <K extends keyof UploadValues>(key: K, value: UploadValues[K]) => void;
  mode: "create" | "edit";
  currentFile?: string | null;
  currentStatus?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const accept = meta.file_types
    .filter((item) => item !== "video")
    .map((item) => `.${item}`)
    .join(",");
  const reReview =
    mode === "edit" &&
    currentStatus === "published" &&
    values.kind === "file" &&
    values.file !== null;

  function choose(files: FileList | null) {
    if (files && files[0]) {
      onChange("file", files[0]);
    }
  }

  function drop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    choose(event.dataTransfer.files);
  }

  return (
    <section className={styles.step} aria-labelledby="source-title">
      <div className={styles.stepHead}>
        <p className={styles.eyebrow}>Step 2</p>
        <h2 className={styles.stepTitle} id="source-title">
          Add the file or video
        </h2>
        <p className={styles.stepText}>
          PDFs, images and documents download normally. Video links open on the
          original site.
        </p>
      </div>

      <div className={styles.kindRow} role="group" aria-label="Resource type">
        <button
          type="button"
          className={values.kind === "file" ? styles.kindActive : styles.kind}
          aria-pressed={values.kind === "file"}
          onClick={() => onChange("kind", "file")}
        >
          <IconFileDescription size={20} aria-hidden="true" />
          Upload a file
        </button>
        <button
          type="button"
          className={values.kind === "link" ? styles.kindActive : styles.kind}
          aria-pressed={values.kind === "link"}
          onClick={() => onChange("kind", "link")}
        >
          <IconLink size={20} aria-hidden="true" />
          Add a video link
        </button>
      </div>

      {values.kind === "file" ? (
        <>
          {mode === "edit" && currentFile ? (
            <p className={styles.currentFile}>
              Current file: <strong>{currentFile}</strong>
            </p>
          ) : null}
          <div
            className={`${styles.dropZone} ${dragging ? styles.dropZoneActive : ""}`}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={drop}
          >
            <IconUpload size={30} aria-hidden="true" />
            {values.file ? (
              <>
                <p className={styles.dropTitle}>{values.file.name}</p>
                <p className={styles.dropMeta}>
                  {formatBytes(values.file.size)} · ready to upload
                </p>
                <Button
                  variant="secondary"
                  onClick={() => onChange("file", null)}
                >
                  <IconX size={18} aria-hidden="true" />
                  Remove file
                </Button>
              </>
            ) : (
              <>
                <p className={styles.dropTitle}>
                  Drag a file here, or choose one
                </p>
                <p className={styles.dropMeta}>
                  {meta.file_types
                    .filter((item) => item !== "video")
                    .map((item) => item.toUpperCase())
                    .join(", ")}{" "}
                  · up to {formatLimit(meta.max_upload_bytes)}
                </p>
                <Button variant="secondary" onClick={() => inputRef.current?.click()}>
                  Choose file
                </Button>
              </>
            )}
            <input
              ref={inputRef}
              className={styles.hiddenInput}
              type="file"
              accept={accept}
              onChange={(event) => choose(event.target.files)}
              aria-label="Resource file"
            />
          </div>
          {errors.file ? (
            <p className={styles.error} role="alert">
              {errors.file}
            </p>
          ) : null}
        </>
      ) : (
        <div className={styles.linkBox}>
          <label className={styles.label} htmlFor="video-url">
            Video URL
          </label>
          <input
            id="video-url"
            className={styles.input}
            type="url"
            inputMode="url"
            placeholder="https://www.youtube.com/watch?v=..."
            value={values.external_url}
            aria-invalid={errors.external_url ? true : undefined}
            aria-describedby={errors.external_url ? "video-url-error" : "video-url-hint"}
            onChange={(event) => onChange("external_url", event.target.value)}
          />
          {errors.external_url ? (
            <p className={styles.error} id="video-url-error" role="alert">
              {errors.external_url}
            </p>
          ) : (
            <p className={styles.hint} id="video-url-hint">
              Allowed hosts: {meta.video_hosts.join(", ")}. The link must start
              with https://.
            </p>
          )}
        </div>
      )}

      {reReview ? (
        <div className={styles.warning} role="status">
          <IconAlertTriangle size={20} aria-hidden="true" />
          <div>
            <strong>Replacing the file sends this resource back for review.</strong>
            <p>
              It will leave Explore until a moderator approves the new file. The
              old download stops working immediately.
            </p>
          </div>
        </div>
      ) : null}
    </section>
  );
}
