import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";

import { feedbackInputSchema, submitFeedback, type FeedbackInput } from "../../api/feedback";
import { ApiError } from "../../api/client";
import { useAuth } from "../../auth/AuthProvider";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { TextAreaField, TextField } from "../ui/Field";
import { useToast } from "../ui/Toast";
import styles from "./FeedbackDialog.module.css";

const TYPES: Array<{ value: FeedbackInput["type"]; label: string }> = [
  { value: "idea", label: "Idea" },
  { value: "problem", label: "Problem" },
  { value: "praise", label: "Praise" },
];

export function FeedbackDialog({
  open,
  onClose,
  initialMessage = "",
  page,
}: {
  open: boolean;
  onClose: () => void;
  initialMessage?: string;
  page?: string;
}) {
  const { status } = useAuth();
  const { showToast } = useToast();
  const [serverError, setServerError] = useState("");
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FeedbackInput>({
    defaultValues: { type: "idea", message: initialMessage, contact_email: "" },
  });

  useEffect(() => {
    if (open) {
      reset({ type: "idea", message: initialMessage, contact_email: "" });
      setServerError("");
    }
  }, [open, initialMessage, reset]);

  async function submit(values: FeedbackInput) {
    setServerError("");
    const parsed = feedbackInputSchema.safeParse(values);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (field === "message" || field === "contact_email") {
          setError(field, { message: issue.message });
        }
      }
      return;
    }
    try {
      await submitFeedback({ ...parsed.data, page });
      showToast("Thanks — your feedback is with the team.");
      onClose();
    } catch (error) {
      if (error instanceof ApiError) {
        const fields = error.fieldErrors();
        if (fields.message) {
          setError("message", { message: fields.message });
        }
        if (fields.contact_email) {
          setError("contact_email", { message: fields.contact_email });
        }
        setServerError(error.message);
      } else {
        setServerError("Could not send feedback. Check your connection and try again.");
      }
    }
  }

  return (
    <Dialog
      open={open}
      title="Send feedback"
      onClose={onClose}
      actions={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="feedback-form" loading={isSubmitting}>
            Send feedback
          </Button>
        </>
      }
    >
      <form id="feedback-form" className={styles.form} onSubmit={handleSubmit(submit)} noValidate>
        <fieldset className={styles.types}>
          <legend className={styles.legend}>What kind of feedback?</legend>
          {TYPES.map((type) => (
            <label key={type.value} className={styles.typeChip}>
              <input type="radio" value={type.value} {...register("type")} />
              <span>{type.label}</span>
            </label>
          ))}
        </fieldset>
        <TextAreaField
          label="Message"
          placeholder="Tell us what would help you study."
          error={errors.message?.message}
          {...register("message")}
        />
        {status !== "signed-in" ? (
          <TextField
            label="Email (optional)"
            type="email"
            autoComplete="email"
            hint="Only if you would like a reply."
            error={errors.contact_email?.message}
            {...register("contact_email")}
          />
        ) : null}
        {serverError ? (
          <p className={styles.serverError} role="alert">
            {serverError}
          </p>
        ) : null}
      </form>
    </Dialog>
  );
}
