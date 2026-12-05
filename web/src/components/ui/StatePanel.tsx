import IconAlertTriangle from "@tabler/icons-react/icons/IconAlertTriangle";
import IconInbox from "@tabler/icons-react/icons/IconInbox";
import type { ReactNode } from "react";

import { Button } from "./Button";
import styles from "./ui.module.css";

interface StateProps {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: ReactNode;
}

function State({ title, description, action, icon }: StateProps) {
  return (
    <div className={styles.state}>
      <span className={styles.stateIcon}>{icon}</span>
      <h2 className={styles.stateTitle}>{title}</h2>
      <p className={styles.stateText}>{description}</p>
      {action ? <div className={styles.stateActions}>{action}</div> : null}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon = <IconInbox size={28} aria-hidden="true" />,
}: StateProps) {
  return <State title={title} description={description} action={action} icon={icon} />;
}

export function ErrorState({
  title = "Something went wrong",
  description,
  onRetry,
}: {
  title?: string;
  description: string;
  onRetry?: () => void;
}) {
  return (
    <State
      title={title}
      description={description}
      icon={<IconAlertTriangle size={28} aria-hidden="true" />}
      action={onRetry ? <Button onClick={onRetry}>Try again</Button> : undefined}
    />
  );
}
