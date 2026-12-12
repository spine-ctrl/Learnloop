import IconCheck from "@tabler/icons-react/icons/IconCheck";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { getCategories } from "../../api/discovery";
import { CategoryIcon } from "../../lib/categoryIcons";
import styles from "./profileSettings.module.css";
import shared from "./settings.module.css";

export function SubjectPicker({
  value,
  onChange,
  error,
  onClearError,
}: {
  value: string[];
  onChange: (next: string[]) => void;
  error?: string;
  onClearError: () => void;
}) {
  const categories = useQuery({
    queryKey: ["categories", "active"],
    queryFn: ({ signal }) => getCategories(true, signal),
  });
  const [limitHit, setLimitHit] = useState(false);

  function toggle(id: string) {
    onClearError();
    setLimitHit(false);
    if (value.includes(id)) {
      onChange(value.filter((item) => item !== id));
      return;
    }
    if (value.length >= 3) {
      setLimitHit(true);
      return;
    }
    onChange([...value, id]);
  }

  const message = limitHit
    ? "Choose up to 3 subjects. Remove one first."
    : error;

  return (
    <fieldset className={styles.chipField}>
      <legend className={styles.legend}>Subjects</legend>
      <p className={styles.hint}>Choose up to 3 for your dashboard.</p>
      {categories.isPending ? (
        <p className={styles.hint}>Loading subjects…</p>
      ) : null}
      {categories.isError ? (
        <p className={shared.error} role="alert">
          Subjects could not load.{" "}
          <button
            type="button"
            className={shared.inlineButton}
            onClick={() => void categories.refetch()}
          >
            Try again
          </button>
        </p>
      ) : null}
      <div className={styles.subjectGrid}>
        {categories.data?.map((category) => {
          const active = value.includes(category.id);
          return (
            <button
              key={category.id}
              type="button"
              className={styles.subject}
              aria-pressed={active}
              onClick={() => toggle(category.id)}
            >
              <span
                className={`${styles.subjectIcon} ${styles[`swatch-${category.tint}`]}`}
              >
                <CategoryIcon name={category.icon} />
              </span>
              <span className={styles.subjectName}>{category.name}</span>
              {active ? <IconCheck size={18} aria-hidden="true" /> : null}
            </button>
          );
        })}
      </div>
      {message ? (
        <p className={shared.error} role="alert">
          {message}
        </p>
      ) : null}
    </fieldset>
  );
}
