import { ButtonLink } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import styles from "./PlaceholderPage.module.css";

export function PlaceholderPage({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <Card tint="aside" className={styles.panel}>
      <p className={styles.eyebrow}>Next up</p>
      <h1 className={styles.title}>{title}</h1>
      <p className={styles.text}>{description}</p>
      <ButtonLink to="/" variant="secondary">
        Back home
      </ButtonLink>
    </Card>
  );
}
