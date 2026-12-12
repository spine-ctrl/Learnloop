import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import {
  approveResource,
  rejectResource,
  requestResourceChanges,
  type QueueItem,
} from "../../api/admin";
import { ApiError } from "../../api/client";
import { getResource } from "../../api/resource";
import { Button } from "../../components/ui/Button";
import { Dialog } from "../../components/ui/Dialog";
import {
  CheckboxField,
  SelectField,
  TextAreaField,
} from "../../components/ui/Field";
import { Skeleton } from "../../components/ui/Skeleton";
import { ErrorState } from "../../components/ui/StatePanel";
import { formatBytes, formatDate, titleCase } from "../../lib/format";
import styles from "./moderation.module.css";

const CHECKLIST = [
  "The title matches what the resource contains.",
  "The description is clear and written in the contributor's own words.",
  "I opened the file or link and it works.",
  "It is appropriate for the chosen grade.",
];

const REASONS = [
  ["", "Choose a reason (optional)"],
  ["copyright", "Copyright or missing credit"],
  ["inappropriate", "Inappropriate content"],
  ["duplicate", "Duplicate resource"],
  ["broken_file", "Broken file or link"],
  ["spam", "Spam or off-topic"],
  ["other", "Other"],
] as const;

type Action = "approve" | "changes" | "reject";

export function ModerationReviewDialog({
  item,
  onClose,
  onDone,
}: {
  item: QueueItem | null;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const [checked, setChecked] = useState<boolean[]>(() => CHECKLIST.map(() => false));
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<Action | null>(null);
  const [error, setError] = useState("");
  const [fieldError, setFieldError] = useState("");

  const detail = useQuery({
    queryKey: ["admin-resource", item?.id],
    queryFn: ({ signal }) => getResource(item!.id, signal),
    enabled: item !== null,
  });

  useEffect(() => {
    setChecked(CHECKLIST.map(() => false));
    setReason("");
    setNote("");
    setError("");
    setFieldError("");
    setBusy(null);
  }, [item?.id]);

  if (!item) {
    return null;
  }

  const allChecked = checked.every(Boolean);
  const resource = detail.data;

  async function act(action: Action) {
    if (!item) {
      return;
    }
    setError("");
    setFieldError("");
    const trimmed = note.trim();
    if (action !== "approve" && trimmed.length === 0) {
      setFieldError("Add a short note so the contributor knows what to do next.");
      return;
    }
    if (action === "approve" && !allChecked) {
      setFieldError("Tick every checklist item before approving.");
      return;
    }
    setBusy(action);
    try {
      if (action === "approve") {
        await approveResource(item.id);
        onDone(`“${item.title}” is published.`);
      } else if (action === "changes") {
        await requestResourceChanges(item.id, trimmed);
        onDone(`Changes requested on “${item.title}”.`);
      } else {
        await rejectResource(item.id, reason, trimmed);
        onDone(`“${item.title}” was rejected.`);
      }
    } catch (caught) {
      if (caught instanceof ApiError) {
        const errors = caught.fieldErrors();
        setFieldError(errors.note ?? errors.reason ?? "");
        setError(caught.message);
      } else {
        setError("Could not save the review decision.");
      }
      setBusy(null);
    }
  }

  return (
    <Dialog
      open
      title="Review upload"
      onClose={busy ? () => undefined : onClose}
      actions={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy !== null}>
            Close
          </Button>
          <Button
            variant="secondary"
            onClick={() => void act("changes")}
            loading={busy === "changes"}
            disabled={busy !== null}
          >
            Request changes
          </Button>
          <Button
            variant="danger"
            onClick={() => void act("reject")}
            loading={busy === "reject"}
            disabled={busy !== null}
          >
            Reject
          </Button>
          <Button
            onClick={() => void act("approve")}
            loading={busy === "approve"}
            disabled={busy !== null || !allChecked}
          >
            Approve
          </Button>
        </>
      }
    >
      <div className={styles.review}>
        <div className={styles.reviewHead}>
          <div>
            <p className={styles.reviewTitle}>{item.title}</p>
            <p className={styles.reviewMeta}>
              By {item.owner_display_name} · submitted {formatDate(item.created_at)}
            </p>
          </div>
        </div>

        {detail.isPending ? (
          <div className={styles.reviewSkeleton} aria-label="Loading resource details">
            <Skeleton width="60%" height="1.2rem" />
            <Skeleton width="90%" />
            <Skeleton width="75%" />
          </div>
        ) : null}

        {detail.isError ? (
          <ErrorState
            title="Details unavailable"
            description="You can still decide from the queue card, but the preview did not load."
            onRetry={() => void detail.refetch()}
          />
        ) : null}

        {resource ? (
          <dl className={styles.details}>
            <div>
              <dt>Subject</dt>
              <dd>{resource.category.name}</dd>
            </div>
            <div>
              <dt>Grade</dt>
              <dd>{resource.grade ?? "Not set"}</dd>
            </div>
            <div>
              <dt>Format</dt>
              <dd>
                {resource.kind === "link"
                  ? "Video link"
                  : titleCase(resource.file_type ?? "file")}
                {resource.size_bytes
                  ? ` · ${formatBytes(resource.size_bytes)}`
                  : ""}
              </dd>
            </div>
            <div>
              <dt>Language</dt>
              <dd>{resource.language ?? "Not set"}</dd>
            </div>
          </dl>
        ) : null}

        {resource?.description ? (
          <p className={styles.description}>{resource.description}</p>
        ) : null}

        {resource?.warnings.length ? (
          <div className={styles.warning}>
            <strong>Possible duplicate</strong>
            <ul>
              {resource.warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          </div>
        ) : null}

        <fieldset className={styles.checklist}>
          <legend className={styles.legend}>
            Review checklist
            <span className={styles.legendCount}>
              {checked.filter(Boolean).length} of {CHECKLIST.length}
            </span>
          </legend>
          {CHECKLIST.map((label, index) => (
            <CheckboxField
              key={label}
              label={label}
              checked={checked[index]}
              onChange={(event) =>
                setChecked((current) =>
                  current.map((value, position) =>
                    position === index ? event.target.checked : value,
                  ),
                )
              }
            />
          ))}
        </fieldset>

        <SelectField
          label="Reason"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        >
          {REASONS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </SelectField>

        <TextAreaField
          label="Note to the contributor"
          hint="Required when you reject or request changes."
          value={note}
          onChange={(event) => setNote(event.target.value)}
          error={fieldError || undefined}
        />

        {error ? (
          <p className={styles.error} role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </Dialog>
  );
}
