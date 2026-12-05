import IconArrowLeft from "@tabler/icons-react/icons/IconArrowLeft";
import IconArrowRight from "@tabler/icons-react/icons/IconArrowRight";
import IconCheck from "@tabler/icons-react/icons/IconCheck";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { saveSubjects, updateProfile } from "../../api/auth";
import { ApiError } from "../../api/client";
import { getCategories } from "../../api/discovery";
import { useAuth } from "../../auth/AuthProvider";
import { RequireAuth } from "../../auth/RequireAuth";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { SelectField, TextField } from "../../components/ui/Field";
import { CategoryIcon } from "../../lib/categoryIcons";
import styles from "./OnboardingPage.module.css";

const levels = [
  { label: "Primary", hint: "Grades 1 to 5", grades: [1, 2, 3, 4, 5] },
  { label: "Middle", hint: "Grades 6 to 8", grades: [6, 7, 8] },
  { label: "Secondary", hint: "Grades 9 to 10", grades: [9, 10] },
  { label: "Senior secondary", hint: "Grades 11 to 12", grades: [11, 12] },
];

const languages = ["English", "Hindi", "Bengali", "Marathi", "Tamil", "Telugu", "Other"];

export function OnboardingPage() {
  return (
    <RequireAuth>
      <OnboardingForm />
    </RequireAuth>
  );
}

function OnboardingForm() {
  const { me, refresh } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [grade, setGrade] = useState<number | null>(me?.profile.grade ?? null);
  const [selected, setSelected] = useState<string[]>(me?.subjects.map((item) => item.id) ?? []);
  const [language, setLanguage] = useState(me?.profile.language ?? "");
  const [board, setBoard] = useState(me?.profile.board ?? "");
  const [locality, setLocality] = useState(me?.profile.locality ?? "");
  const [school, setSchool] = useState(me?.profile.school ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const categories = useQuery({
    queryKey: ["categories", "active"],
    queryFn: ({ signal }) => getCategories(true, signal),
  });

  function toggleSubject(id: string) {
    setError("");
    setSelected((current) => {
      if (current.includes(id)) {
        return current.filter((item) => item !== id);
      }
      if (current.length >= 3) {
        setError("Choose up to 3 subjects. Remove one to add another.");
        return current;
      }
      return [...current, id];
    });
  }

  function skip() {
    navigate("/dashboard", { replace: true });
  }

  async function finish() {
    setError("");
    if (grade === null || selected.length === 0) {
      setError("Choose a grade and at least one subject, or skip for now.");
      return;
    }
    setSaving(true);
    try {
      await updateProfile({
        grade,
        language: language || null,
        board: board || null,
        locality: locality || null,
        school: school || null,
      });
      await saveSubjects(selected);
      await refresh();
      navigate("/dashboard", { replace: true });
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not save onboarding.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <p className={styles.eyebrow}>Step {step} of 3</p>
        <h1 className={styles.title}>
          {step === 1 ? "Which grade are you in?" : step === 2 ? "What are you studying?" : "A little more context."}
        </h1>
        <p className={styles.lede}>
          {step === 1
            ? "This helps us show resources at the right level."
            : step === 2
              ? "Pick up to three subjects for your dashboard."
              : "Everything here is optional and can change later."}
        </p>
        <div className={styles.progress} aria-hidden="true">
          {[1, 2, 3].map((number) => (
            <span key={number} data-done={number <= step} />
          ))}
        </div>
      </header>

      {step === 1 ? (
        <div className={styles.levels}>
          {levels.map((level) => (
            <Card key={level.label} tint="aside" className={styles.level}>
              <h2>{level.label}</h2>
              <p>{level.hint}</p>
              <div className={styles.gradeRow}>
                {level.grades.map((value) => (
                  <button
                    key={value}
                    type="button"
                    className={styles.grade}
                    aria-pressed={grade === value}
                    onClick={() => setGrade(value)}
                  >
                    {value}
                  </button>
                ))}
              </div>
            </Card>
          ))}
        </div>
      ) : null}

      {step === 2 ? (
        <div className={styles.subjects}>
          <p className={styles.counter}>{selected.length} of 3 selected</p>
          {categories.isPending ? <p className={styles.counter}>Loading subjects…</p> : null}
          {categories.isError ? (
            <p className={styles.error}>Subjects could not load. You can skip and choose later.</p>
          ) : null}
          <div className={styles.subjectGrid}>
            {categories.data?.map((category) => {
              const active = selected.includes(category.id);
              return (
                <button
                  key={category.id}
                  type="button"
                  className={styles.subject}
                  aria-pressed={active}
                  onClick={() => toggleSubject(category.id)}
                >
                  <span className={`${styles.subjectIcon} ${styles[`tint-${category.tint}`]}`}>
                    <CategoryIcon name={category.icon} />
                  </span>
                  <span>{category.name}</span>
                  {active ? <IconCheck size={18} aria-hidden="true" /> : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {step === 3 ? (
        <div className={styles.details}>
          <SelectField label="Language" value={language} onChange={(event) => setLanguage(event.target.value)}>
            <option value="">No preference</option>
            {languages.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </SelectField>
          <TextField label="Board" value={board} onChange={(event) => setBoard(event.target.value)} placeholder="CBSE, ICSE, State board" />
          <TextField label="Locality" value={locality} onChange={(event) => setLocality(event.target.value)} placeholder="City or district" />
          <TextField label="School" value={school} onChange={(event) => setSchool(event.target.value)} placeholder="Optional" />
        </div>
      ) : null}

      {error ? <p className={styles.error}>{error}</p> : null}

      <div className={styles.actions}>
        <div className={styles.leftActions}>
          {step > 1 ? (
            <Button variant="ghost" onClick={() => setStep((value) => value - 1)}>
              <IconArrowLeft size={20} aria-hidden="true" /> Back
            </Button>
          ) : null}
          <Button variant="ghost" onClick={skip}>
            Skip for now
          </Button>
        </div>
        <div className={styles.rightActions}>
          {step < 3 ? (
            <Button onClick={() => setStep((value) => value + 1)}>
              Continue <IconArrowRight size={20} aria-hidden="true" />
            </Button>
          ) : (
            <Button onClick={finish} loading={saving}>
              Finish onboarding
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
