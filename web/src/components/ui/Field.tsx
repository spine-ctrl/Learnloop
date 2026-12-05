import {
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";

import styles from "./uiForm.module.css";

interface SharedProps {
  label: string;
  hint?: ReactNode;
  error?: string;
  id?: string;
}

function useFieldId(provided?: string): string {
  const generated = useId();
  return provided ?? `field-${generated}`;
}

function Help({ hint, error, id }: { hint?: ReactNode; error?: string; id: string }) {
  if (error) {
    return (
      <p className={styles.error} id={`${id}-error`} role="alert">
        {error}
      </p>
    );
  }
  if (hint) {
    return (
      <p className={styles.hint} id={`${id}-hint`}>
        {hint}
      </p>
    );
  }
  return null;
}

export function TextField({
  label,
  hint,
  error,
  id: providedId,
  ...input
}: SharedProps & InputHTMLAttributes<HTMLInputElement>) {
  const id = useFieldId(providedId);
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className={styles.input}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        {...input}
      />
      <Help hint={hint} error={error} id={id} />
    </div>
  );
}

export function TextAreaField({
  label,
  hint,
  error,
  id: providedId,
  ...input
}: SharedProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useFieldId(providedId);
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      <textarea
        id={id}
        className={styles.textarea}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        {...input}
      />
      <Help hint={hint} error={error} id={id} />
    </div>
  );
}

export function SelectField({
  label,
  hint,
  error,
  id: providedId,
  children,
  ...input
}: SharedProps & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useFieldId(providedId);
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      <select
        id={id}
        className={styles.select}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        {...input}
      >
        {children}
      </select>
      <Help hint={hint} error={error} id={id} />
    </div>
  );
}

export function CheckboxField({
  label,
  id: providedId,
  ...input
}: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useFieldId(providedId);
  return (
    <label className={styles.checkboxRow} htmlFor={id}>
      <input id={id} type="checkbox" {...input} />
      <span>{label}</span>
    </label>
  );
}
