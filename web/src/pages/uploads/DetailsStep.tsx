import { SelectField, TextAreaField, TextField } from "../../components/ui/Field";
import { LANGUAGES, type UploadErrors, type UploadValues } from "./uploadForm";
import { DuplicateWarning } from "./DuplicateWarning";
import styles from "./upload.module.css";

export function DetailsStep({
  values,
  errors,
  categories,
  onChange,
  excludeId,
}: {
  values: UploadValues;
  errors: UploadErrors;
  categories: Array<{ id: string; name: string }>;
  onChange: <K extends keyof UploadValues>(key: K, value: UploadValues[K]) => void;
  excludeId?: string;
}) {
  return (
    <section className={styles.step} aria-labelledby="details-title">
      <div className={styles.stepHead}>
        <p className={styles.eyebrow}>Step 1</p>
        <h2 className={styles.stepTitle} id="details-title">
          Tell learners what this is
        </h2>
        <p className={styles.stepText}>
          Clear titles and descriptions help the right students find your work.
        </p>
      </div>

      <div className={styles.formGrid}>
        <div className={styles.full}>
          <TextField
            label="Title"
            value={values.title}
            maxLength={140}
            error={errors.title}
            hint="3 to 140 characters. Say what it covers, not just “Notes”."
            onChange={(event) => onChange("title", event.target.value)}
          />
          <DuplicateWarning title={values.title} excludeId={excludeId} />
        </div>
        <div className={styles.full}>
          <TextAreaField
            label="Description"
            rows={5}
            maxLength={5000}
            value={values.description}
            error={errors.description}
            hint="20 to 5,000 characters. What is inside, and who is it for?"
            onChange={(event) => onChange("description", event.target.value)}
          />
        </div>
        <SelectField
          label="Subject"
          value={values.category_id}
          error={errors.category_id}
          onChange={(event) => onChange("category_id", event.target.value)}
        >
          <option value="">Choose a subject</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Grade"
          value={values.grade === null ? "" : String(values.grade)}
          error={errors.grade}
          onChange={(event) =>
            onChange("grade", event.target.value ? Number(event.target.value) : null)
          }
        >
          <option value="">Choose a grade</option>
          {Array.from({ length: 12 }, (_, index) => index + 1).map((grade) => (
            <option key={grade} value={grade}>
              Grade {grade}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Language"
          value={values.language}
          error={errors.language}
          onChange={(event) => onChange("language", event.target.value)}
        >
          {LANGUAGES.map((language) => (
            <option key={language} value={language}>
              {language}
            </option>
          ))}
        </SelectField>
        <TextField
          label="Board (optional)"
          value={values.board}
          maxLength={80}
          error={errors.board}
          hint="For example CBSE, ICSE or a state board."
          onChange={(event) => onChange("board", event.target.value)}
        />
        <TextField
          label="Locality (optional)"
          value={values.locality}
          maxLength={80}
          error={errors.locality}
          hint="A city or region where this is especially useful."
          onChange={(event) => onChange("locality", event.target.value)}
        />
        <div className={styles.full}>
          <TextField
            label="Tags (optional)"
            value={values.tagsText}
            error={errors.tags}
            hint="Comma separated, up to 8. For example: revision, algebra, diagrams."
            onChange={(event) => onChange("tagsText", event.target.value)}
          />
        </div>
      </div>
    </section>
  );
}
