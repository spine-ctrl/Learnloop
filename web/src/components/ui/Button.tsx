import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Link, type LinkProps } from "react-router-dom";

import styles from "./uiControls.module.css";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

export function buttonClass(
  variant: ButtonVariant = "primary",
  options: { full?: boolean; large?: boolean; extra?: string } = {},
): string {
  return [
    styles.button,
    styles[variant],
    options.full ? styles.full : "",
    options.large ? styles.large : "",
    options.extra ?? "",
  ]
    .filter(Boolean)
    .join(" ");
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  full?: boolean;
  large?: boolean;
  loading?: boolean;
}

export function Button({
  variant = "primary",
  full = false,
  large = false,
  loading = false,
  disabled,
  children,
  className,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClass(variant, { full, large, extra: className })}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <span className={styles.spinner} aria-hidden="true" /> : null}
      {children}
    </button>
  );
}

export function ButtonLink({
  variant = "primary",
  full = false,
  large = false,
  className,
  children,
  ...rest
}: LinkProps & {
  variant?: ButtonVariant;
  full?: boolean;
  large?: boolean;
  children: ReactNode;
}) {
  return (
    <Link className={buttonClass(variant, { full, large, extra: className })} {...rest}>
      {children}
    </Link>
  );
}
