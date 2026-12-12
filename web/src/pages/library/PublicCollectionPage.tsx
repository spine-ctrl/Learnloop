import IconArrowLeft from "@tabler/icons-react/icons/IconArrowLeft";
import IconLink from "@tabler/icons-react/icons/IconLink";
import IconLock from "@tabler/icons-react/icons/IconLock";
import IconWorld from "@tabler/icons-react/icons/IconWorld";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";

import { ApiError } from "../../api/client";
import { getSharedCollection } from "../../api/library";
import { Button, ButtonLink } from "../../components/ui/Button";
import { Pill } from "../../components/ui/Pill";
import { SkeletonCard } from "../../components/ui/Skeleton";
import { EmptyState, ErrorState } from "../../components/ui/StatePanel";
import { useToast } from "../../components/ui/Toast";
import styles from "./library.module.css";
import { StudyPath } from "./StudyPath";

export function PublicCollectionPage() {
  const { token = "" } = useParams();
  const { showToast } = useToast();
  const shared = useQuery({
    queryKey: ["shared-collection", token],
    queryFn: ({ signal }) => getSharedCollection(token, signal),
    enabled: Boolean(token),
  });

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast("Link copied.");
    } catch {
      showToast("Could not copy the link. Select it from the address bar.");
    }
  }

  if (shared.isPending) {
    return (
      <div className={styles.page} aria-label="Loading shared collection">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  if (shared.isError) {
    const locked = shared.error instanceof ApiError && shared.error.status === 404;
    return locked ? (
      <EmptyState
        icon={<IconLock size={28} aria-hidden="true" />}
        title="This study path is not available"
        description="The link may have expired, or the owner turned sharing off."
        action={<ButtonLink to="/explore">Explore resources</ButtonLink>}
      />
    ) : (
      <ErrorState
        title="Study path unavailable"
        description="Could not load this shared collection."
        onRetry={() => void shared.refetch()}
      />
    );
  }

  const data = shared.data;
  return (
    <div className={styles.page}>
      <div className={styles.pageTop}>
        <Link to="/explore" className={styles.backLink}>
          <IconArrowLeft size={18} aria-hidden="true" />
          Explore
        </Link>
        <Button variant="secondary" onClick={() => void copyLink()}>
          <IconLink size={18} aria-hidden="true" />
          Copy link
        </Button>
      </div>

      <header className={styles.collectionHead}>
        <div className={styles.collectionHeadMain}>
          <p className={styles.eyebrow}>Shared study path</p>
          <h1 className={styles.title}>{data.name}</h1>
          {data.description ? <p className={styles.lede}>{data.description}</p> : null}
          <p className={styles.lede}>
            Shared by <strong>{data.owner_display_name}</strong>
          </p>
          <div className={styles.pillRow}>
            <Pill tint="mint">
              <IconWorld size={14} aria-hidden="true" />
              Public link
            </Pill>
            <Pill tint="aside">
              {data.progress.total}{" "}
              {data.progress.total === 1 ? "resource" : "resources"}
            </Pill>
          </div>
        </div>
      </header>

      {data.items.length === 0 ? (
        <EmptyState
          icon={<IconWorld size={28} aria-hidden="true" />}
          title="This path is empty"
          description="The owner has not added any resources yet. Try Explore in the meantime."
          action={<ButtonLink to="/explore">Explore resources</ButtonLink>}
        />
      ) : (
        <StudyPath items={data.items} editable={false} />
      )}

      <p className={styles.footNote}>
        This is a read-only view. <Link to="/register">Create an account</Link> to
        save resources, track study progress and build your own paths.
      </p>
    </div>
  );
}
