import IconAlertTriangle from "@tabler/icons-react/icons/IconAlertTriangle";
import { useQuery } from "@tanstack/react-query";
import { useDeferredValue } from "react";
import { Link } from "react-router-dom";

import { findSimilarTitles, titleLooksSimilar } from "../../api/uploads";
import styles from "./upload.module.css";

export function DuplicateWarning({
  title,
  excludeId,
}: {
  title: string;
  excludeId?: string;
}) {
  const deferred = useDeferredValue(title.trim());
  const similar = useQuery({
    queryKey: ["similar-titles", deferred],
    queryFn: ({ signal }) => findSimilarTitles(deferred, signal),
    enabled: deferred.length >= 3,
    staleTime: 60_000,
  });
  const match = similar.data?.find(
    (item) => item.id !== excludeId && titleLooksSimilar(title, item.title),
  );
  if (!match) {
    return null;
  }
  return (
    <div className={styles.warning} role="status">
      <IconAlertTriangle size={20} aria-hidden="true" />
      <div>
        <strong>A resource with a very similar title already exists.</strong>
        <p>
          Check <Link to={`/resources/${match.id}`}>{match.title}</Link> before
          uploading. If yours is different, you can still continue.
        </p>
      </div>
    </div>
  );
}
