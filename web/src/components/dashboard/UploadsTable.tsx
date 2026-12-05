import { Link } from "react-router-dom";

import type { Dashboard } from "../../api/dashboard";
import type { Resource } from "../../api/resources";
import { formatDate } from "../../lib/format";
import { Button } from "../ui/Button";
import { Pill, StatusPill } from "../ui/Pill";
import { Skeleton } from "../ui/Skeleton";
import styles from "./dashboard.module.css";
import panel from "./dashboardLists.module.css";

function UploadsSkeleton() {
  return (
    <div
      className={panel.tableSkeleton}
      role="status"
      aria-label="Loading your recent uploads"
    >
      {[0, 1, 2].map((row) => (
        <div className={panel.skeletonRow} key={row}>
          <Skeleton width="42%" height="1rem" />
          <Skeleton width="18%" height="1rem" />
          <Skeleton width="12%" height="1rem" />
          <Skeleton width="20%" height="1rem" />
        </div>
      ))}
    </div>
  );
}

export function UploadsTable({
  uploads,
  resources,
  loading = false,
  error = false,
  onRetry,
}: {
  uploads: Dashboard["uploads"];
  resources: Resource[];
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
}) {
  return (
    <section className={styles.panel} aria-labelledby="uploads-title">
      <div className={styles.panelHead}>
        <h2 className={styles.panelTitle} id="uploads-title">
          Your uploads
        </h2>
        <Link to="/uploads" className={styles.textLink}>
          Manage
        </Link>
      </div>
      <div className={panel.summary}>
        <Pill tint="mint">{uploads.published} published</Pill>
        <Pill tint="butter">{uploads.pending} pending</Pill>
        <Pill tint="peach">{uploads.needs_changes} needs changes</Pill>
        <Pill tint="danger">{uploads.rejected} rejected</Pill>
      </div>
      {error ? (
        <div className={panel.inlineError} role="alert">
          <p>Recent uploads could not load. Your upload counts are still shown above.</p>
          {onRetry ? (
            <Button variant="secondary" onClick={onRetry}>
              Retry
            </Button>
          ) : null}
        </div>
      ) : loading ? (
        <UploadsSkeleton />
      ) : resources.length === 0 ? (
        <p className={panel.empty}>
          Nothing uploaded yet. <Link to="/upload">Share your first resource</Link> when you are
          ready.
        </p>
      ) : (
        <div className={panel.tableWrap}>
          <table className={panel.table}>
            <thead>
              <tr>
                <th scope="col">Resource</th>
                <th scope="col">Status</th>
                <th scope="col">Views</th>
                <th scope="col">Uploaded</th>
              </tr>
            </thead>
            <tbody>
              {resources.map((resource) => (
                <tr key={resource.id}>
                  <td data-label="Resource">
                    <Link
                      to={`/resources/${resource.id}`}
                      className={panel.tableTitleLink}
                    >
                      {resource.title}
                    </Link>
                    <div className={panel.uploadCategory}>{resource.category.name}</div>
                  </td>
                  <td data-label="Status">
                    <StatusPill status={resource.status} />
                  </td>
                  <td data-label="Views">{resource.view_count}</td>
                  <td data-label="Uploaded">{formatDate(resource.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
