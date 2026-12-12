import { useState } from "react";

import { REPORT_REASONS, reportResource } from "../../api/resource";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { useToast } from "../ui/Toast";
import styles from "./community.module.css";

export function ReportDialog({
  resourceId,
  open,
  onClose,
}: {
  resourceId: string;
  open: boolean;
  onClose: () => void;
}) {
  const { showToast } = useToast();
  const [reason, setReason] = useState("broken_file");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await reportResource(resourceId, reason, details.trim());
      showToast("Report sent. A moderator will take a look.");
      setDetails("");
      onClose();
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Could not send the report.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      title="Report this resource"
      onClose={onClose}
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => void submit()} loading={busy}>
            Send report
          </Button>
        </>
      }
    >
      <fieldset className={styles.fieldset}>
        <legend className={styles.legend}>What is wrong?</legend>
        <div className={styles.reasonGrid}>
          {REPORT_REASONS.map(([value, label]) => (
            <label
              key={value}
              className={reason === value ? `${styles.reason} ${styles.reasonActive}` : styles.reason}
            >
              <input
                type="radio"
                name="report-reason"
                value={value}
                checked={reason === value}
                onChange={() => setReason(value)}
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <label className={styles.label} htmlFor="report-details">
        Add a note (optional)
      </label>
      <textarea
        id="report-details"
        className={styles.textarea}
        value={details}
        maxLength={2000}
        rows={4}
        onChange={(event) => setDetails(event.target.value)}
        placeholder="Tell the moderator what you noticed."
      />
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
    </Dialog>
  );
}
