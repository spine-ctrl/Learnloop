import styles from "./ui.module.css";

export function Skeleton({
  width = "100%",
  height = "1rem",
  radius,
}: {
  width?: string;
  height?: string;
  radius?: string;
}) {
  return (
    <span
      className={styles.skeleton}
      aria-hidden="true"
      style={{ display: "block", width, height, borderRadius: radius }}
    />
  );
}

export function SkeletonCard() {
  return (
    <div className={styles.card} aria-label="Loading content">
      <Skeleton width="42%" height="1.4rem" />
      <div style={{ height: "0.75rem" }} />
      <Skeleton width="88%" />
      <div style={{ height: "0.5rem" }} />
      <Skeleton width="64%" />
    </div>
  );
}
