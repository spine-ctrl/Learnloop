import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { getLibraryStats } from "../../api/library";
import { RequireAuth } from "../../auth/RequireAuth";
import { StatTiles } from "../../components/dashboard/StatTiles";
import { Button } from "../../components/ui/Button";
import { Skeleton } from "../../components/ui/Skeleton";
import { Tabs } from "../../components/ui/Tabs";
import { CollectionsPanel } from "./CollectionsPanel";
import { SavedPanel } from "./SavedPanel";
import styles from "./library.module.css";

type LibraryTab = "saved" | "studied" | "collections";

const TABS = [
  { id: "saved" as const, label: "Saved" },
  { id: "studied" as const, label: "Studied" },
  { id: "collections" as const, label: "Collections" },
];

export function LibraryPage() {
  return (
    <RequireAuth>
      <LibraryView />
    </RequireAuth>
  );
}

function LibraryView() {
  const [tab, setTab] = useState<LibraryTab>("saved");
  const stats = useQuery({
    queryKey: ["library-stats"],
    queryFn: ({ signal }) => getLibraryStats(signal),
  });

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <div>
          <p className={styles.eyebrow}>Your library</p>
          <h1 className={styles.title}>My Library</h1>
          <p className={styles.lede}>
            Everything you saved, what you have studied, and the paths you are
            working through.
          </p>
        </div>
        <Tabs
          items={TABS}
          value={tab}
          onChange={setTab}
          label="Library sections"
        />
      </header>

      {stats.isPending ? (
        <div className={styles.statsSkeleton} aria-label="Loading library totals">
          <Skeleton height="7.5rem" radius="28px" />
          <Skeleton height="7.5rem" radius="28px" />
          <Skeleton height="7.5rem" radius="28px" />
        </div>
      ) : null}
      {stats.data ? <StatTiles stats={stats.data} /> : null}
      {stats.isError ? (
        <div className={styles.statsError}>
          <span>Totals could not load.</span>
          <Button variant="secondary" onClick={() => void stats.refetch()}>
            Try again
          </Button>
        </div>
      ) : null}

      {tab === "collections" ? (
        <CollectionsPanel />
      ) : (
        <SavedPanel mode={tab} />
      )}
    </div>
  );
}
