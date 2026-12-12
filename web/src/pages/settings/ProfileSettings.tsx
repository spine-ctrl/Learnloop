import { useEffect, useState, type FormEvent } from "react";

import { saveSubjects, updateProfile } from "../../api/auth";
import { ApiError } from "../../api/client";
import { useAuth } from "../../auth/AuthProvider";
import { Button } from "../../components/ui/Button";
import { SelectField, TextAreaField, TextField } from "../../components/ui/Field";
import { useToast } from "../../components/ui/Toast";
import profileStyles from "./profileSettings.module.css";
import styles from "./settings.module.css";
import { SubjectPicker } from "./SubjectPicker";

const LANGUAGES = [
  "English",
  "Hindi",
  "Bengali",
  "Marathi",
  "Tamil",
  "Telugu",
  "Other",
];
const AVATAR_TINTS = [
  { id: "sky", label: "Sky" },
  { id: "mint", label: "Mint" },
  { id: "lilac", label: "Lilac" },
  { id: "butter", label: "Butter" },
  { id: "peach", label: "Peach" },
];

interface ProfileValues {
  display_name: string;
  bio: string;
  grade: string;
  language: string;
  board: string;
  locality: string;
  school: string;
  avatar_tint: string;
}

function initialValues(me: ReturnType<typeof useAuth>["me"]): ProfileValues {
  return {
    display_name: me?.profile.display_name ?? "",
    bio: me?.profile.bio ?? "",
    grade: me?.profile.grade ? String(me.profile.grade) : "",
    language: me?.profile.language ?? "",
    board: me?.profile.board ?? "",
    locality: me?.profile.locality ?? "",
    school: me?.profile.school ?? "",
    avatar_tint: me?.profile.avatar_tint ?? "mint",
  };
}

function validate(values: ProfileValues, subjects: string[]): Record<string, string> {
  const errors: Record<string, string> = {};
  const name = values.display_name.trim();
  if (!name) {
    errors.display_name = "Enter your display name.";
  } else if (name.length > 80) {
    errors.display_name = "Use 80 characters or fewer.";
  }
  if (values.bio.length > 500) {
    errors.bio = "Keep your bio to 500 characters or fewer.";
  }
  if (values.grade) {
    const grade = Number(values.grade);
    if (!Number.isInteger(grade) || grade < 1 || grade > 12) {
      errors.grade = "Choose a grade from 1 to 12.";
    }
  }
  for (const field of ["language", "board", "locality", "school"] as const) {
    if (values[field].length > (field === "school" ? 120 : 80)) {
      errors[field] = "This value is too long.";
    }
  }
  if (subjects.length === 0) {
    errors.subjects = "Choose at least 1 subject.";
  } else if (subjects.length > 3) {
    errors.subjects = "Choose up to 3 subjects.";
  }
  return errors;
}

export function ProfileSettings() {
  const { me, refresh } = useAuth();
  const { showToast } = useToast();
  const [values, setValues] = useState<ProfileValues>(() => initialValues(me));
  const [subjects, setSubjects] = useState<string[]>(
    () => me?.subjects.map((subject) => subject.id) ?? [],
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setValues(initialValues(me));
    setSubjects(me?.subjects.map((subject) => subject.id) ?? []);
  }, [me]);

  function change(field: keyof ProfileValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: "" }));
    setServerError("");
  }

  function clearSubjectError() {
    setErrors((current) => ({ ...current, subjects: "" }));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setServerError("");
    const found = validate(values, subjects);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      return;
    }
    setSaving(true);
    try {
      await updateProfile({
        display_name: values.display_name.trim(),
        bio: values.bio.trim() || null,
        grade: values.grade ? Number(values.grade) : null,
        language: values.language || null,
        board: values.board.trim() || null,
        locality: values.locality.trim() || null,
        school: values.school.trim() || null,
        avatar_tint: values.avatar_tint,
      });
      await saveSubjects(subjects);
      await refresh();
      showToast("Profile updated.");
    } catch (caught) {
      if (caught instanceof ApiError) {
        const fields = caught.fieldErrors();
        setErrors((current) => ({ ...current, ...fields }));
        setServerError(caught.message);
      } else {
        setServerError("Could not save your profile. Check your connection.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className={styles.panel} onSubmit={submit} noValidate>
      <div className={styles.panelHead}>
        <div>
          <h2 className={styles.panelTitle}>Profile</h2>
          <p className={styles.panelText}>
            This is what other learners see on your resources and contributor
            page.
          </p>
        </div>
      </div>

      <div className={styles.formGrid}>
        <TextField
          label="Display name"
          value={values.display_name}
          onChange={(event) => change("display_name", event.target.value)}
          error={errors.display_name}
          autoComplete="name"
        />
        <SelectField
          label="Grade"
          value={values.grade}
          onChange={(event) => change("grade", event.target.value)}
          error={errors.grade}
        >
          <option value="">No grade</option>
          {Array.from({ length: 12 }, (_, index) => index + 1).map((grade) => (
            <option key={grade} value={grade}>
              Grade {grade}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Language"
          value={values.language}
          onChange={(event) => change("language", event.target.value)}
          error={errors.language}
        >
          <option value="">No preference</option>
          {LANGUAGES.map((language) => (
            <option key={language} value={language}>
              {language}
            </option>
          ))}
        </SelectField>
        <TextField
          label="Board"
          value={values.board}
          onChange={(event) => change("board", event.target.value)}
          error={errors.board}
          placeholder="CBSE, ICSE, State board"
        />
        <TextField
          label="Locality"
          value={values.locality}
          onChange={(event) => change("locality", event.target.value)}
          error={errors.locality}
          placeholder="City or district"
        />
        <TextField
          label="School"
          value={values.school}
          onChange={(event) => change("school", event.target.value)}
          error={errors.school}
          placeholder="Optional"
        />
      </div>

      <TextAreaField
        label="Bio"
        value={values.bio}
        onChange={(event) => change("bio", event.target.value)}
        error={errors.bio}
        hint={`${values.bio.length} of 500 characters`}
        placeholder="A sentence about what you study and share."
      />

      <fieldset className={profileStyles.chipField}>
        <legend className={profileStyles.legend}>Avatar colour</legend>
        <div className={profileStyles.chipRow}>
          {AVATAR_TINTS.map((tint) => (
            <button
              key={tint.id}
              type="button"
              className={`${profileStyles.tintChip} ${profileStyles[`swatch-${tint.id}`]}`}
              aria-pressed={values.avatar_tint === tint.id}
              onClick={() => change("avatar_tint", tint.id)}
            >
              {tint.label}
            </button>
          ))}
        </div>
      </fieldset>

      <SubjectPicker
        value={subjects}
        onChange={setSubjects}
        error={errors.subjects}
        onClearError={clearSubjectError}
      />

      {serverError ? (
        <p className={styles.error} role="alert">
          {serverError}
        </p>
      ) : null}

      <div className={styles.formActions}>
        <Button type="submit" loading={saving}>
          Save changes
        </Button>
      </div>
    </form>
  );
}
