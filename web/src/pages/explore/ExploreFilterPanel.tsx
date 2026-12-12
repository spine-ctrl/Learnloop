import IconAdjustmentsHorizontal from "@tabler/icons-react/icons/IconAdjustmentsHorizontal";
import IconRotate from "@tabler/icons-react/icons/IconRotate";

import type { DiscoveryMeta } from "../../api/discovery";
import { Button } from "../../components/ui/Button";
import { CheckboxField, SelectField } from "../../components/ui/Field";
import { fileTypeName, LANGUAGE_OPTIONS, SORT_OPTIONS, type ExploreFilters } from "./filters";
import styles from "./ExploreFilters.module.css";

export function ExploreFilterPanel({
  meta,
  filters,
  onChange,
  onReset,
  loading = false,
}: {
  meta: DiscoveryMeta | undefined;
  filters: ExploreFilters;
  onChange: (changes: Partial<ExploreFilters>) => void;
  onReset: () => void;
  loading?: boolean;
}) {
  const categories = meta?.categories ?? [];
  const grades = meta?.grades ?? Array.from({ length: 12 }, (_, index) => index + 1);
  const levels = Object.entries(meta?.levels ?? {});
  const fileTypes = meta?.file_types ?? ["pdf", "docx", "pptx", "jpg", "png", "txt"];

  function toggleFileType(value: string, checked: boolean) {
    const next = checked
      ? [...filters.fileTypes, value]
      : filters.fileTypes.filter((item) => item !== value);
    onChange({ fileTypes: next });
  }

  return (
    <div className={styles.panel} aria-busy={loading}>
      <div className={styles.head}>
        <h2 className={styles.title}>
          <IconAdjustmentsHorizontal size={22} aria-hidden="true" />
          Filters
        </h2>
        <Button variant="ghost" onClick={onReset} className={styles.reset}>
          <IconRotate size={18} aria-hidden="true" />
          Reset
        </Button>
      </div>

      <div className={styles.group}>
        <SelectField
          label="Subject"
          value={filters.category}
          onChange={(event) => onChange({ category: event.target.value })}
        >
          <option value="">All subjects</option>
          {categories.map((category) => (
            <option key={category.id} value={category.slug}>
              {category.name}
            </option>
          ))}
        </SelectField>

        <div className={styles.two}>
          <SelectField
            label="Grade"
            value={filters.grade}
            onChange={(event) => onChange({ grade: event.target.value })}
          >
            <option value="">Any grade</option>
            {grades.map((grade) => (
              <option key={grade} value={grade}>
                Grade {grade}
              </option>
            ))}
          </SelectField>
          <SelectField
            label="Level"
            value={filters.level}
            onChange={(event) => onChange({ level: event.target.value })}
          >
            <option value="">Any level</option>
            {levels.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </SelectField>
        </div>

        <SelectField
          label="Language"
          value={filters.language}
          onChange={(event) => onChange({ language: event.target.value })}
        >
          <option value="">Any language</option>
          {LANGUAGE_OPTIONS.map((language) => (
            <option key={language} value={language}>
              {language}
            </option>
          ))}
        </SelectField>

        <SelectField
          label="Minimum rating"
          value={filters.minRating}
          onChange={(event) => onChange({ minRating: event.target.value })}
        >
          <option value="">Any rating</option>
          {[1, 2, 3, 4, 5].map((rating) => (
            <option key={rating} value={rating}>
              {rating} stars and up
            </option>
          ))}
        </SelectField>

        <SelectField
          label="Sort by"
          value={filters.sort}
          onChange={(event) => onChange({ sort: event.target.value })}
        >
          {SORT_OPTIONS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </SelectField>
      </div>

      <fieldset className={styles.group}>
        <legend className={styles.legend}>File type</legend>
        <div className={styles.checks}>
          {fileTypes.map((fileType) => (
            <CheckboxField
              key={fileType}
              label={fileTypeName(fileType)}
              checked={filters.fileTypes.includes(fileType)}
              onChange={(event) => toggleFileType(fileType, event.target.checked)}
            />
          ))}
        </div>
      </fieldset>
    </div>
  );
}
