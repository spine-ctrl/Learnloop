import IconSearch from "@tabler/icons-react/icons/IconSearch";
import { useQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";

import { getDashboard } from "../../api/dashboard";
import { getMyUploads } from "../../api/resources";
import { useAuth } from "../../auth/AuthProvider";
import { RequireAuth } from "../../auth/RequireAuth";
import { ButtonLink } from "../../components/ui/Button";
import { ErrorState } from "../../components/ui/StatePanel";
import { ContributorsPanel } from "../../components/dashboard/ContributorsPanel";
import { DashboardSkeleton } from "../../components/dashboard/DashboardSkeleton";
import { ImpactCard } from "../../components/dashboard/ImpactCard";
import { StatTiles } from "../../components/dashboard/StatTiles";
import { StudyPath } from "../../components/dashboard/StudyPath";
import { SubjectProgressCards } from "../../components/dashboard/SubjectProgressCards";
import { UpdatesPanel } from "../../components/dashboard/UpdatesPanel";
import { UploadsTable } from "../../components/dashboard/UploadsTable";
import styles from "../../components/dashboard/dashboard.module.css";

export function DashboardPage() {
  return (
    <RequireAuth>
      <DashboardView />
    </RequireAuth>
  );
}

function DashboardView() {
  const { me } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const dashboard = useQuery({
    queryKey: ["dashboard"],
    queryFn: ({ signal }) => getDashboard(signal),
  });
  const uploads = useQuery({
    queryKey: ["my-uploads", 5],
    queryFn: ({ signal }) => getMyUploads(5, signal),
    enabled: dashboard.isSuccess,
  });

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = query.trim();
    navigate(value ? `/explore?q=${encodeURIComponent(value)}` : "/explore");
  }

  if (dashboard.isPending) {
    return <DashboardSkeleton />;
  }

  if (dashboard.isError || !dashboard.data) {
    return (
      <ErrorState
        title="Dashboard unavailable"
        description={
          dashboard.error instanceof Error
            ? dashboard.error.message
            : "Could not load your dashboard."
        }
        onRetry={() => dashboard.refetch()}
      />
    );
  }

  const data = dashboard.data;
  return (
    <div className={styles.page}>
      <header className={styles.hero}>
        <div>
          <h1 className={styles.greeting}>{data.greeting}</h1>
          <p className={styles.sub}>
            {data.stats.to_study > 0
              ? `${data.stats.to_study} saved ${data.stats.to_study === 1 ? "item is" : "items are"} waiting to be studied.`
              : "Here is what is happening in your study loop."}
          </p>
        </div>
        <form className={styles.search} role="search" onSubmit={search}>
          <IconSearch size={20} aria-hidden="true" />
          <label className="srOnly" htmlFor="dashboard-search">
            Search resources
          </label>
          <input
            id="dashboard-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={data.search_suggestion}
          />
          <button type="submit" aria-label="Search resources">
            <IconSearch size={20} aria-hidden="true" />
          </button>
        </form>
      </header>

      {me && !me.onboarding_complete ? (
        <div className={styles.banner}>
          <p>Add your grade and subjects to make your dashboard more useful.</p>
          <ButtonLink to="/onboarding" variant="secondary">
            Finish onboarding
          </ButtonLink>
        </div>
      ) : null}

      <div className={styles.layout}>
        <div className={styles.main}>
          <StatTiles stats={data.stats} />
          <SubjectProgressCards items={data.subject_progress} />
          <StudyPath items={data.continue_studying} />
          <UploadsTable
            uploads={data.uploads}
            resources={uploads.data ?? []}
            loading={uploads.isPending}
            error={uploads.isError}
            onRetry={() => void uploads.refetch()}
          />
          <p className={styles.feedNote}>
            Need the full updates feed?{" "}
            <Link to="/updates" className={styles.textLink}>
              Open updates
            </Link>
            .
          </p>
        </div>
        <aside className={styles.aside}>
          <ImpactCard impact={data.impact} weeklyViews={data.weekly_views} />
          <UpdatesPanel updates={data.updates} />
          <ContributorsPanel contributors={data.top_contributors} />
        </aside>
      </div>
    </div>
  );
}
