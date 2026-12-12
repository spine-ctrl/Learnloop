import IconAdjustmentsHorizontal from "@tabler/icons-react/icons/IconAdjustmentsHorizontal";
import IconArrowLeft from "@tabler/icons-react/icons/IconArrowLeft";
import IconArrowRight from "@tabler/icons-react/icons/IconArrowRight";
import IconLayoutGrid from "@tabler/icons-react/icons/IconLayoutGrid";
import IconList from "@tabler/icons-react/icons/IconList";
import IconX from "@tabler/icons-react/icons/IconX";

import type { PageMeta } from "../../api/resources";
import type { SearchResult } from "../../api/search";
import { ResourceCard, ResourceCardSkeleton } from "../../components/resources/ResourceCard";
import { Button } from "../../components/ui/Button";
import { IconButton } from "../../components/ui/IconButton";
import { EmptyState, ErrorState } from "../../components/ui/StatePanel";
import { pluralize } from "../../lib/format";
import { SORT_OPTIONS, type ActiveFilterChip, type ExploreFilters } from "./filters";
import styles from "./ExplorePage.module.css";

function resultSummary(total: number, query: string): string {
  const noun = pluralize(total, "resource", "resources");
  return query ? `${total} ${noun} for “${query}”` : `${total} ${noun}`;
}

export function ExploreResults({
  filters,
  chips,
  result,
  meta,
  isPending,
  isError,
  error,
  onUpdate,
  onRemoveChip,
  onOpenFilters,
  onRetry,
  onAskResource,
}: {
  filters: ExploreFilters;
  chips: ActiveFilterChip[];
  result: SearchResult | undefined;
  meta: PageMeta | undefined;
  isPending: boolean;
  isError: boolean;
  error: unknown;
  onUpdate: (changes: Partial<ExploreFilters>, resetPage?: boolean) => void;
  onRemoveChip: (chip: ActiveFilterChip) => void;
  onOpenFilters: () => void;
  onRetry: () => void;
  onAskResource: () => void;
}) {
  const total = meta?.total ?? 0;
  const totalPages = meta?.total_pages ?? 0;
  const showEmpty = !isPending && !isError && result !== undefined && total === 0;

  return (
    <section className={styles.results} aria-labelledby="results-title">
      <div className={styles.toolbar}>
        <div className={styles.toolbarText}>
          <h2 className={styles.resultsTitle} id="results-title">
            {isPending ? "Finding resources" : resultSummary(total, filters.q)}
          </h2>
          <div className={styles.toolbarActions}>
            <Button
              variant="secondary"
              className={styles.filterButton}
              onClick={onOpenFilters}
            >
              <IconAdjustmentsHorizontal size={18} aria-hidden="true" />
              Filters{chips.length ? ` (${chips.length})` : ""}
            </Button>
            <label className={styles.sortLabel} htmlFor="explore-sort">
              Sort
              <select
                id="explore-sort"
                value={filters.sort}
                onChange={(event) => onUpdate({ sort: event.target.value })}
              >
                {SORT_OPTIONS.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <div className={styles.viewToggle} role="group" aria-label="View style">
              <IconButton
                label="Grid view"
                plain
                aria-pressed={filters.view === "grid"}
                className={filters.view === "grid" ? styles.viewActive : ""}
                onClick={() => onUpdate({ view: "grid" }, false)}
              >
                <IconLayoutGrid size={20} aria-hidden="true" />
              </IconButton>
              <IconButton
                label="List view"
                plain
                aria-pressed={filters.view === "list"}
                className={filters.view === "list" ? styles.viewActive : ""}
                onClick={() => onUpdate({ view: "list" }, false)}
              >
                <IconList size={20} aria-hidden="true" />
              </IconButton>
            </div>
          </div>
        </div>
      </div>

      {chips.length > 0 ? (
        <div className={styles.chips} aria-label="Active filters">
          {chips.map((chip) => (
            <button
              key={`${chip.key}-${chip.value ?? chip.label}`}
              type="button"
              className={styles.chip}
              onClick={() => onRemoveChip(chip)}
              aria-label={`Remove filter ${chip.label}`}
            >
              {chip.label}
              <IconX size={15} aria-hidden="true" />
            </button>
          ))}
        </div>
      ) : null}

      {isPending ? (
        <div className={styles.grid} aria-label="Loading resources" role="status">
          {Array.from({ length: 6 }, (_, index) => (
            <ResourceCardSkeleton key={index} />
          ))}
        </div>
      ) : null}

      {isError ? (
        <ErrorState
          title="Explore is unavailable"
          description={error instanceof Error ? error.message : "Could not load resources."}
          onRetry={onRetry}
        />
      ) : null}

      {showEmpty ? (
        <EmptyState
          title="No resources match yet"
          description={
            filters.q
              ? `We could not find anything for “${filters.q}”. Try a wider filter or ask the community to add it.`
              : "Try removing a filter, or ask the community to add a resource for this subject."
          }
          action={<Button onClick={onAskResource}>Ask for this resource</Button>}
        />
      ) : null}

      {result && result.items.length > 0 ? (
        <div
          className={filters.view === "list" ? `${styles.grid} ${styles.list}` : styles.grid}
        >
          {result.items.map((resource) => (
            <ResourceCard
              key={resource.id}
              resource={resource}
              compact={filters.view === "list"}
            />
          ))}
        </div>
      ) : null}

      {totalPages > 1 ? (
        <nav className={styles.pagination} aria-label="Explore pagination">
          <Button
            variant="secondary"
            disabled={filters.page <= 1}
            onClick={() => onUpdate({ page: filters.page - 1 }, false)}
          >
            <IconArrowLeft size={18} aria-hidden="true" />
            Previous
          </Button>
          <span>
            Page {filters.page} of {totalPages}
          </span>
          <Button
            variant="secondary"
            disabled={filters.page >= totalPages}
            onClick={() => onUpdate({ page: filters.page + 1 }, false)}
          >
            Next
            <IconArrowRight size={18} aria-hidden="true" />
          </Button>
        </nav>
      ) : null}
    </section>
  );
}
