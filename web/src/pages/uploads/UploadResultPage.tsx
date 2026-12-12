import IconCheck from "@tabler/icons-react/icons/IconCheck";
import IconClock from "@tabler/icons-react/icons/IconClock";
import IconEdit from "@tabler/icons-react/icons/IconEdit";
import IconLock from "@tabler/icons-react/icons/IconLock";
import { useQuery } from "@tanstack/react-query";
import { Link, useLocation, useParams } from "react-router-dom";

import { getResource } from "../../api/resource";
import { RequireAuth } from "../../auth/RequireAuth";
import { ButtonLink } from "../../components/ui/Button";
import { StatusPill } from "../../components/ui/Pill";
import { SkeletonCard } from "../../components/ui/Skeleton";
import { EmptyState } from "../../components/ui/StatePanel";
import { statusLabel } from "./uploadForm";
import styles from "./upload.module.css";

interface Outcome {
  tone: string;
  title: string;
  text: string;
  next: string;
}

const OUTCOMES: Record<string, Outcome> = {
  published: {
    tone: "mint",
    title: "Your resource is live",
    text: "It appears in Explore and can be saved, downloaded and reviewed by other learners.",
    next: "Keep an eye on comments. You can edit the description or add tags at any time.",
  },
  pending: {
    tone: "butter",
    title: "Sent for review",
    text: "A moderator will check this upload before it appears in Explore. Most reviews finish within 48 hours.",
    next: "You can still edit the details while it waits. Replacing the file restarts the review.",
  },
  needs_changes: {
    tone: "peach",
    title: "A moderator needs a change",
    text: "Read the note below, update the upload and save it to send it back for review.",
    next: "Your resource is hidden from Explore until it is approved.",
  },
  rejected: {
    tone: "danger",
    title: "This upload was not approved",
    text: "The moderator left a note explaining why. You can fix the issue and resubmit, or upload something different.",
    next: "Rejected uploads stay in My uploads so you can learn from the note.",
  },
  hidden: {
    tone: "aside",
    title: "This resource is hidden",
    text: "A moderator has hidden this resource from Explore. The note below explains why.",
    next: "You can edit and resubmit it if the issue can be fixed.",
  },
};

export function UploadResultPage() {
  return (
    <RequireAuth>
      <ResultView />
    </RequireAuth>
  );
}

function ResultView() {
  const { id = "" } = useParams();
  const location = useLocation();
  const stateWarnings =
    (location.state as { warnings?: string[] } | null)?.warnings ?? [];
  const resource = useQuery({
    queryKey: ["resource", id],
    queryFn: ({ signal }) => getResource(id, signal),
    enabled: Boolean(id),
  });

  if (resource.isPending) {
    return (
      <div className={styles.page} aria-label="Loading upload result">
        <SkeletonCard />
      </div>
    );
  }

  if (resource.isError) {
    return (
      <EmptyState
        icon={<IconLock size={28} aria-hidden="true" />}
        title="Upload not available"
        description="This upload may have been deleted, or it belongs to another account."
        action={<ButtonLink to="/uploads">Back to my uploads</ButtonLink>}
      />
    );
  }


  const data = resource.data;
  const outcome = OUTCOMES[data.status] ?? OUTCOMES.pending;
  const warnings = stateWarnings.length > 0 ? stateWarnings : data.warnings;

  return (
    <div className={styles.page}>
      <section className={`${styles.outcome} ${styles[`tone-${outcome.tone}`]}`}>
        <span className={styles.outcomeIcon} aria-hidden="true">
          {data.status === "pending" ? <IconClock size={28} /> : <IconCheck size={28} />}
        </span>
        <div className={styles.outcomeCopy}>
          <div className={styles.outcomePills}>
            <StatusPill status={data.status} label={statusLabel(data.status)} />
          </div>
          <h1 className={styles.title}>{outcome.title}</h1>
          <p className={styles.lede}>{outcome.text}</p>
          <p className={styles.outcomeNext}>{outcome.next}</p>
          {data.review_note ? (
            <div className={styles.noteBanner}>
              <strong>Moderator note</strong>
              <p>{data.review_note}</p>
            </div>
          ) : null}
          <div className={styles.outcomeActions}>
            {data.status === "published" ? (
              <ButtonLink to={`/resources/${data.id}`}>View resource</ButtonLink>
            ) : (
              <ButtonLink to={`/uploads/${data.id}/edit`}>
                <IconEdit size={18} aria-hidden="true" />
                Edit upload
              </ButtonLink>
            )}
            <ButtonLink to="/uploads" variant="secondary">
              My uploads
            </ButtonLink>
            {data.status !== "published" ? (
              <ButtonLink to="/upload" variant="secondary">
                Upload another
              </ButtonLink>
            ) : null}
          </div>
        </div>
      </section>

      {warnings.length > 0 ? (
        <div className={styles.warning} role="status">
          <div>
            <strong>Possible duplicate</strong>
            <ul>
              {warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
            <p>
              You can delete this upload from <Link to="/uploads">My uploads</Link>{" "}
              if it repeats an existing resource.
            </p>
          </div>
        </div>
      ) : null}

      <section className={styles.resultSummary} aria-labelledby="result-summary">
        <h2 className={styles.stepTitle} id="result-summary">
          What you shared
        </h2>
        <dl className={styles.summary}>
          <div>
            <dt>Title</dt>
            <dd>{data.title}</dd>
          </div>
          <div>
            <dt>Subject</dt>
            <dd>{data.category.name}</dd>
          </div>
          <div>
            <dt>Format</dt>
            <dd>{data.kind === "link" ? "Video link" : data.file_type?.toUpperCase()}</dd>
          </div>
          <div>
            <dt>Status</dt>
            <dd>{statusLabel(data.status)}</dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
