import IconSearch from "@tabler/icons-react/icons/IconSearch";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";

import { getDiscoveryMeta } from "../../api/discovery";
import { getSearchResults } from "../../api/search";
import { FeedbackDialog } from "../../components/feedback/FeedbackDialog";
import { Button } from "../../components/ui/Button";
import { pluralize } from "../../lib/format";
import { ExploreFilterPanel } from "./ExploreFilterPanel";
import { ExploreResults } from "./ExploreResults";
import { FilterSheet } from "./FilterSheet";
import {
  activeFilterChips,
  EMPTY_FILTERS,
  filtersFromParams,
  paramsFromFilters,
  type ActiveFilterChip,
  type ExploreFilters,
} from "./filters";
import styles from "./ExplorePage.module.css";

export function ExplorePage() {
  const [params, setParams] = useSearchParams();
  const filters = filtersFromParams(params);
  const [searchInput, setSearchInput] = useState(filters.q);
  const [filterOpen, setFilterOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  useEffect(() => {
    setSearchInput(filters.q);
  }, [filters.q]);

  const meta = useQuery({
    queryKey: ["discovery-meta"],
    queryFn: ({ signal }) => getDiscoveryMeta(signal),
  });
  const results = useQuery({
    queryKey: ["explore", params.toString()],
    queryFn: ({ signal }) =>
      getSearchResults(
        {
          q: filters.q,
          category: filters.category,
          grade: filters.grade,
          level: filters.level,
          language: filters.language,
          tag: filters.tag,
          fileTypes: filters.fileTypes,
          minRating: filters.minRating,
          sort: filters.sort,
          page: filters.page,
        },
        signal,
      ),
  });

  const categoryNames = Object.fromEntries(
    (meta.data?.categories ?? []).map((category) => [category.slug, category.name]),
  );
  const levelNames = meta.data?.levels ?? {};
  const chips = activeFilterChips(filters, categoryNames, levelNames);
  const total = results.data?.meta.total ?? 0;
  const searchTooShort = searchInput.trim().length === 1;

  function update(changes: Partial<ExploreFilters>, resetPage = true) {
    setParams(
      paramsFromFilters({
        ...filters,
        ...changes,
        page: resetPage ? 1 : changes.page ?? filters.page,
      }),
      { replace: true },
    );
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = searchInput.trim();
    if (value.length === 1) {
      return;
    }
    update({ q: value });
  }

  function removeChip(chip: ActiveFilterChip) {
    if (chip.key === "file_type") {
      update({
        fileTypes: filters.fileTypes.filter((item) => item !== chip.value),
      });
      return;
    }
    update({ [chip.key]: "" } as Partial<ExploreFilters>);
  }

  function resetFilters() {
    update({ ...EMPTY_FILTERS, view: filters.view });
  }

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <div>
          <p className={styles.eyebrow}>Find your next study session</p>
          <h1 className={styles.title}>Explore resources</h1>
          <p className={styles.sub}>
            Notes, past papers and explainers shared by learners like you.
          </p>
        </div>
        <form className={styles.search} role="search" onSubmit={search}>
          <IconSearch size={20} aria-hidden="true" />
          <label className="srOnly" htmlFor="explore-search">
            Search resources
          </label>
          <input
            id="explore-search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search a topic, subject or file"
          />
          <button type="submit" aria-label="Search resources">
            <IconSearch size={20} aria-hidden="true" />
          </button>
        </form>
        {searchTooShort ? (
          <p className={styles.searchHint} role="status">
            Use at least 2 characters to search.
          </p>
        ) : null}
      </header>

      <div className={styles.layout}>
        <aside className={styles.aside} aria-label="Explore filters">
          <ExploreFilterPanel
            meta={meta.data}
            filters={filters}
            onChange={update}
            onReset={resetFilters}
            loading={meta.isPending}
          />
        </aside>

        <ExploreResults
          filters={filters}
          chips={chips}
          result={results.data}
          meta={results.data?.meta}
          isPending={results.isPending}
          isError={results.isError}
          error={results.error}
          onUpdate={update}
          onRemoveChip={removeChip}
          onOpenFilters={() => setFilterOpen(true)}
          onRetry={() => void results.refetch()}
          onAskResource={() => setFeedbackOpen(true)}
        />
      </div>

      <FilterSheet open={filterOpen} onClose={() => setFilterOpen(false)}>
        <ExploreFilterPanel
          meta={meta.data}
          filters={filters}
          onChange={update}
          onReset={resetFilters}
          loading={meta.isPending}
        />
        <Button full onClick={() => setFilterOpen(false)}>
          Show {total} {pluralize(total, "result", "results")}
        </Button>
      </FilterSheet>

      <FeedbackDialog
        open={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
        page={`/explore${params.toString() ? `?${params.toString()}` : ""}`}
        initialMessage={
          filters.q
            ? `Please add a resource about “${filters.q}”. I could not find one on Explore.`
            : "Please add a resource for this subject. I could not find one on Explore."
        }
      />
    </div>
  );
}
