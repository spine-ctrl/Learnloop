import type { HTMLAttributes, ReactNode } from "react";

import styles from "./ui.module.css";

export type CardTint = "surface" | "sky" | "mint" | "lilac" | "butter" | "peach" | "aside";

const tintClass: Record<CardTint, string> = {
  surface: "",
  sky: styles.cardSky,
  mint: styles.cardMint,
  lilac: styles.cardLilac,
  butter: styles.cardButter,
  peach: styles.cardPeach,
  aside: styles.cardAside,
};

export function Card({
  tint = "surface",
  children,
  className,
  ...rest
}: HTMLAttributes<HTMLElement> & { tint?: CardTint; children: ReactNode }) {
  return (
    <section className={[styles.card, tintClass[tint], className ?? ""].filter(Boolean).join(" ")} {...rest}>
      {children}
    </section>
  );
}
