import styles from "./library.module.css";

const TINTS = ["sky", "mint", "lilac", "butter", "peach"] as const;

export function tintClass(tint: string): string {
  const key = TINTS.find((item) => item === tint) ?? "sky";
  return styles[`tint${key.charAt(0).toUpperCase()}${key.slice(1)}`] ?? styles.tintSky;
}
