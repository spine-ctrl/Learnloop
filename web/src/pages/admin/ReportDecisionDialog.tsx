import { useEffect, useState } from "react";

import {
  decideReport,
  hideResource,
  removeResource,
  type AdminReport,
} from "../../api/admin";
import { ApiError } from "../../api/client";
import { Button } from "../../components/ui/Button";
import { Dialog } from "../../components/ui/Dialog";
import { TextAreaField } from "../../components/ui/Field";
import { formatDate, titleCase } from "../../lib/format";
import styles from "./reports.module.css";

export function ReportDecisionDialog({
  report,
  onClose,
  onDecided,
  onResourceAction,
}: {
  report: AdminReport | null;
  onClose: () => void;
  onDecided: (message: string) => void;
  onResourceAction: (message: string) => void;
}) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [fieldError, setFieldError] = useState("");

  useEffect(() => {
    setNote("");
    setError("");
    setFieldError("");
    setBusy(null);
  }, [report?.id]);

  if (!report) {
    return null;
  }

  const trimmed = note.trim();

  async function decide(status: "resolved" | "dismissed") {
    if (!report) {
      return;
    }
    setError("");
    setFieldError("");
    if (status === "dismissed" && trimmed.length === 0) {
      setFieldError("A dismissal needs a note explaining why.");
      return;
    }
    setBusy(status);
    try {
      await decideReport(report.id, status, trimmed);
      onDecided(
        status === "resolved" ? "Report resolved." : "Report dismissed.",
      );
    } catch (caught) {
      if (caught instanceof ApiError) {
        setFieldError(caught.fieldErrors().note ?? "");
        setError(caught.message);
      } else {
        setError("Could not save the report decision.");
      }
      setBusy(null);
    }
  }

  async function resourceAction(kind: "hide" | "remove") {
    if (!report) {
      return;
    }
    setError("");
    setFieldError("");
    if (trimmed.length === 0) {
      setFieldError("Add a reason before changing the resource.");
      return;
    }
    setBusy(kind);
    try {
      if (kind === "hide") {
        await hideResource(report.resource_id, trimmed);
        onResourceAction(`“${report.resource_title}” is hidden.`);
      } else {
        await removeResource(report.resource_id, trimmed);
        onResourceAction(`“${report.resource_title}” is removed.`);
      }
    } catch (caught) {
      if (caught instanceof ApiError) {
        setFieldError(caught.fieldErrors().reason ?? "");
        setError(caught.message);
      } else {
        setError("Could not change the resource.");
      }
    } finally {
      setBusy(null);
    }
  }

  return (
    <Dialog
      open
      title="Report decision"
      onClose={busy ? () => undefined : onClose}
      actions={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy !== null}>
            Close
          </Button>
          <Button
            variant="secondary"
            onClick={() => void decide("dismissed")}
            loading={busy === "dismissed"}
            disabled={busy !== null}
          >
            Dismiss
          </Button>
          <Button
            onClick={() => void decide("resolved")}
            loading={busy === "resolved"}
            disabled={busy !== null}
          >
            Resolve
          </Button>
        </>
      }
    >
      <div className={styles.decision}>
        <div className={styles.decisionHead}>
          <p className={styles.decisionTitle}>{report.resource_title}</p>
          <p className={styles.decisionMeta}>
            Reported by {report.reporter_display_name} ·{" "}
            {formatDate(report.created_at)}
          </p>
        </div>

        <dl className={styles.details}>
          <div>
            <dt>Reason</dt>
            <dd>{titleCase(report.reason)}</dd>
          </div>
          <div>
            <dt>Status</dt>
            <dd>{titleCase(report.status)}</dd>
          </div>
          <div>
            <dt>Reporter</dt>
            <dd>{report.reporter_display_name}</dd>
          </div>
          <div>
            <dt>Resource</dt>
            <dd>{report.resource_title}</dd>
          </div>
        </dl>

        {report.details ? (
          <p className={styles.decisionNote}>{report.details}</p>
        ) : null}

        <div className={styles.resourceActions}>
          <p className={styles.resourceHeading}>Resource actions</p>
          <p className={styles.resourceHint}>
            Use the note below as the reason. Hide keeps the row and removes it
            from public view; remove also takes it out of libraries.
          </p>
          <div className={styles.resourceButtons}>
            <Button
              variant="secondary"
              onClick={() => void resourceAction("hide")}
              loading={busy === "hide"}
              disabled={busy !== null}
            >
              Hide resource
            </Button>
            <Button
              variant="danger"
              onClick={() => void resourceAction("remove")}
              loading={busy === "remove"}
              disabled={busy !== null}
            >
              Remove resource
            </Button>
          </div>
        </div>

        <TextAreaField
          label="Decision note or resource reason"
          hint="Required to dismiss or change the resource."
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
