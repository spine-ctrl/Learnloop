import type { ReactNode } from "react";

import styles from "./uiControls.module.css";

export type Tint = "sky" | "mint" | "lilac" | "butter" | "peach" | "aside" | "danger" | "chrome";

const tintClass: Record<Tint, string> = {
  sky: styles.pillSky,
  mint: styles.pillMint,
  lilac: styles.pillLilac,
  butter: styles.pillButter,
  peach: styles.pillPeach,
  aside: styles.pillAside,
  danger: styles.pillDanger,
  chrome: styles.pillChrome,
};

export function Pill({ tint = "aside", children }: { tint?: Tint; children: ReactNode }) {
  return <span className={`${styles.pill} ${tintClass[tint]}`}>{children}</span>;
}

const statusTint: Record<string, Tint> = {
  studied: "mint",
  to_study: "aside",
  "to study": "aside",
  pending: "butter",
  published: "mint",
  needs_changes: "peach",
  "needs changes": "peach",
  rejected: "danger",
  locked: "aside",
  open: "butter",
  verified: "mint",
  unverified: "butter",
  suspended: "danger",
  live: "mint",
  scheduled: "butter",
  expired: "aside",
  active: "mint",
  draft: "aside",
};

export function StatusPill({ status, label }: { status: string; label?: string }) {
  const key = status.toLowerCase().replaceAll("-", "_");
  const tint = statusTint[key] ?? "aside";
  const text = label ?? key.replaceAll("_", " ");
  return <Pill tint={tint}>{text.charAt(0).toUpperCase() + text.slice(1)}</Pill>;
}
