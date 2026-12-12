import IconArrowLeft from "@tabler/icons-react/icons/IconArrowLeft";
import IconCalendar from "@tabler/icons-react/icons/IconCalendar";
import IconLock from "@tabler/icons-react/icons/IconLock";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";

import { ApiError } from "../../api/client";
import { getPublicProfile, getUserResources } from "../../api/profile";
import { ButtonLink } from "../../components/ui/Button";
import { ResourceCard, ResourceCardSkeleton } from "../../components/resources/ResourceCard";
import { Skeleton } from "../../components/ui/Skeleton";
import { EmptyState, ErrorState } from "../../components/ui/StatePanel";
import {
  formatDate,
  formatResourceCount,
  initialsFor,
} from "../../lib/format";
import styles from "./ContributorPage.module.css";

const TINTS: Record<string, string> = {
  sky: styles.tintSky,
  mint: styles.tintMint,
  lilac: styles.tintLilac,
  butter: styles.tintButter,
  peach: styles.tintPeach,
};

export function ContributorPage() {
  const { id = "" } = useParams();
  const [page, setPage] = useState(1);

  const profile = useQuery({
    queryKey: ["public-profile", id],
    queryFn: ({ signal }) => getPublicProfile(id, signal),
    enabled: id.length > 0,
    retry: (count, error) =>
      !(error instanceof ApiError && error.status === 404) && count < 1,
  });

  const resources = useQuery({
    queryKey: ["public-profile-resources", id, page],
    queryFn: ({ signal }) => getUserResources(id, page, 6, signal),
    enabled: id.length > 0 && profile.isSuccess,
    retry: false,
  });

  if (profile.isPending) {
    return (
      <div className={styles.page} aria-label="Loading contributor">
        <div className={styles.skeletonHead}>
          <Skeleton width="5.5rem" height="5.5rem" radius="50%" />
          <div className={styles.skeletonLines}>
            <Skeleton width="12rem" height="2rem" />
            <Skeleton width="18rem" />
            <Skeleton width="10rem" />
          </div>
        </div>
        <div className={styles.grid}>
          <ResourceCardSkeleton />
          <ResourceCardSkeleton />
        </div>
      </div>
    );
  }

  if (profile.isError) {
    const missing =
      profile.error instanceof ApiError && profile.error.status === 404;
    return (
      <div className={styles.page}>
        {missing ? (
          <div className={styles.locked}>
            <span className={styles.lockIcon} aria-hidden="true">
              <IconLock size={28} />
            </span>
            <h1 className={styles.lockedTitle}>Contributor not found</h1>
            <p className={styles.lockedText}>
              This profile is unavailable. It may have been deleted, or the link
              may be wrong.
            </p>
            <ButtonLink to="/explore">
              <IconArrowLeft size={18} aria-hidden="true" />
              Back to Explore
            </ButtonLink>
          </div>
        ) : (
          <ErrorState
            title="Profile unavailable"
            description={
              profile.error instanceof Error
                ? profile.error.message
                : "Could not load this contributor."
            }
            onRetry={() => void profile.refetch()}
          />
        )}
      </div>
    );
  }

  const person = profile.data;
  const tint = TINTS[person.avatar_tint] ?? styles.tintSky;
  const items = resources.data?.items ?? [];
  const meta = resources.data?.meta;

  return (
    <div className={styles.page}>
      <Link to="/explore" className={styles.backLink}>
        <IconArrowLeft size={18} aria-hidden="true" />
        Back to Explore
      </Link>

      <header className={styles.hero}>
        <span className={`${styles.avatar} ${tint}`} aria-hidden="true">
          {initialsFor(person.display_name)}
        </span>
        <div className={styles.heroCopy}>
          <p className={styles.eyebrow}>Contributor</p>
          <h1 className={styles.title}>{person.display_name}</h1>
          {person.bio ? <p className={styles.bio}>{person.bio}</p> : null}
          <ul className={styles.meta}>
            {person.main_subject ? (
              <li>{person.main_subject}</li>
            ) : null}
            {person.grade ? <li>Grade {person.grade}</li> : null}
            <li>{formatResourceCount(person.published_count)}</li>
            <li>
              <IconCalendar size={16} aria-hidden="true" />
              Joined {formatDate(person.joined_at)}
            </li>
          </ul>
        </div>
      </header>

      <section className={styles.resources} aria-labelledby="contributor-resources">
        <div className={styles.sectionHead}>
          <h2 className={styles.sectionTitle} id="contributor-resources">
            Shared resources
          </h2>
          {meta ? (
            <span className={styles.count}>
              {meta.total} {meta.total === 1 ? "resource" : "resources"}
            </span>
          ) : null}
        </div>

        {resources.isPending ? (
          <div className={styles.grid} aria-label="Loading resources">
            <ResourceCardSkeleton />
            <ResourceCardSkeleton />
          </div>
        ) : null}

        {resources.isError ? (
          <ErrorState
            title="Resources unavailable"
            description={
              resources.error instanceof Error
                ? resources.error.message
                : "Could not load this contributor's resources."
            }
            onRetry={() => void resources.refetch()}
          />
        ) : null}

        {!resources.isPending && !resources.isError && items.length === 0 ? (
          <EmptyState
            title="No published resources yet"
            description="When this contributor publishes a resource, it will show up here."
            action={<ButtonLink to="/explore">Browse Explore</ButtonLink>}
          />
        ) : null}

        {items.length > 0 && !resources.isError ? (
          <div className={styles.grid}>
            {items.map((resource) => (
              <ResourceCard key={resource.id} resource={resource} />
            ))}
          </div>
        ) : null}

        {meta && meta.total_pages > 1 ? (
          <nav className={styles.pager} aria-label="Contributor resource pages">
            <button
              type="button"
              className={styles.pagerButton}
              onClick={() => setPage(page - 1)}
              disabled={page <= 1}
            >
              Previous
            </button>
            <span>
              Page {meta.page} of {meta.total_pages}
            </span>
            <button
              type="button"
              className={styles.pagerButton}
              onClick={() => setPage(page + 1)}
              disabled={page >= meta.total_pages}
            >
              Next
            </button>
          </nav>
        ) : null}
      </section>
    </div>
  );
}
