import type { ButtonHTMLAttributes, ReactNode } from "react";

import styles from "./uiControls.module.css";

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  children: ReactNode;
  plain?: boolean;
}

export function IconButton({ label, children, plain = false, className, ...rest }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      className={[styles.iconButton, plain ? styles.iconPlain : "", className ?? ""]
        .filter(Boolean)
        .join(" ")}
      {...rest}
    >
      {children}
    </button>
  );
}
