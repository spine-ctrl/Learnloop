import { useState } from "react";

import { ApiError } from "../../api/client";
import type { CollectionInput } from "../../api/library";
import { Button } from "../../components/ui/Button";
import { Dialog } from "../../components/ui/Dialog";
import { TextAreaField, TextField } from "../../components/ui/Field";
import styles from "./library.module.css";

export function CollectionFormDialog({
  mode,
  collection,
  onClose,
  onSubmit,
}: {
  mode: "create" | "rename";
  collection?: { name: string; description: string | null; visibility: string };
  onClose: () => void;
  onSubmit: (input: CollectionInput) => Promise<void>;
}) {
  const [name, setName] = useState(collection?.name ?? "");
  const [description, setDescription] = useState(collection?.description ?? "");
  const [visibility, setVisibility] = useState<"private" | "public">(
    collection?.visibility === "public" ? "public" : "private",
  );
  const [errors, setErrors] = useState<{ name?: string; description?: string }>({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    const found: { name?: string; description?: string } = {};
    if (!name.trim() || name.trim().length > 60) {
      found.name = "Use a name with 1 to 60 characters.";
    }
    if (description.trim().length > 500) {
      found.description = "Use at most 500 characters.";
    }
    setErrors(found);
    setServerError("");
    if (Object.keys(found).length > 0) {
      return;
    }
    setSubmitting(true);
    try {
      await onSubmit({ name, description, visibility });
    } catch (caught) {
      if (caught instanceof ApiError) {
        if (caught.status === 409) {
          setErrors({ name: "You already have a collection with this name." });
        }
        setServerError(caught.message);
      } else {
        setServerError("Could not save the collection. Try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open
      title={mode === "create" ? "New collection" : "Rename collection"}
      onClose={submitting ? () => undefined : onClose}
      actions={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button onClick={() => void submit()} loading={submitting}>
            {mode === "create" ? "Create collection" : "Save changes"}
          </Button>
        </>
      }
    >
      <div className={styles.dialogForm}>
        <TextField
          label="Name"
          value={name}
          maxLength={60}
          autoFocus
          error={errors.name}
          hint="Up to 60 characters. Names must be unique."
          onChange={(event) => {
            setName(event.target.value);
            setErrors((current) => ({ ...current, name: undefined }));
          }}
        />
        <TextAreaField
          label="Description (optional)"
          rows={3}
          value={description}
          maxLength={500}
          error={errors.description}
          hint="What is this study path for?"
          onChange={(event) => {
            setDescription(event.target.value);
            setErrors((current) => ({ ...current, description: undefined }));
          }}
        />
        <fieldset className={styles.chipField}>
          <legend className={styles.chipLegend}>Who can see it?</legend>
          <div className={styles.chipRow}>
            <button
              type="button"
              className={visibility === "private" ? styles.chipActive : styles.chip}
              aria-pressed={visibility === "private"}
              onClick={() => setVisibility("private")}
            >
              Private
            </button>
            <button
              type="button"
              className={visibility === "public" ? styles.chipActive : styles.chip}
              aria-pressed={visibility === "public"}
              onClick={() => setVisibility("public")}
            >
              Public with a link
            </button>
          </div>
          <p className={styles.hint}>
            Public collections give anyone with the link a read-only study path.
            Your email and private items stay hidden.
          </p>
        </fieldset>
        {serverError ? (
          <p className={styles.error} role="alert">
            {serverError}
          </p>
        ) : null}
      </div>
    </Dialog>
  );
}
