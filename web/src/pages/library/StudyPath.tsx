import IconCheck from "@tabler/icons-react/icons/IconCheck";
import IconGripVertical from "@tabler/icons-react/icons/IconGripVertical";
import IconLock from "@tabler/icons-react/icons/IconLock";
import IconPlayerPlay from "@tabler/icons-react/icons/IconPlayerPlay";
import IconTrash from "@tabler/icons-react/icons/IconTrash";
import { useState, type KeyboardEvent } from "react";
import { Link } from "react-router-dom";

import { Button, ButtonLink } from "../../components/ui/Button";
import { IconButton } from "../../components/ui/IconButton";
import { Pill, StatusPill } from "../../components/ui/Pill";
import { titleCase } from "../../lib/format";
import styles from "./library.module.css";
import { tintClass } from "./tint";

export interface PathItem {
  resource_id: string;
  title: string;
  kind: string;
  file_type: string | null;
  tint: string;
  availability: string;
  study_status?: string;
}

export function StudyPath({
  items,
  editable,
  onMove,
  onToggleStudied,
  onRemove,
  busyId,
}: {
  items: PathItem[];
  editable: boolean;
  onMove?: (from: number, to: number) => void;
  onToggleStudied?: (item: PathItem) => void;
  onRemove?: (item: PathItem) => void;
  busyId?: string;
}) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  function move(from: number, delta: number) {
    const to = from + delta;
    if (to < 0 || to >= items.length) {
      return;
    }
    onMove?.(from, to);
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key === "ArrowUp") {
      event.preventDefault();
      move(index, -1);
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      move(index, 1);
    }
  }

  return (
    <div className={styles.pathWrap}>
      {editable ? (
        <p className={styles.pathHint} id="path-reorder-hint">
          Drag a handle, or focus it and press the up and down arrow keys, to
          change the order.
        </p>
      ) : null}
      <ol className={styles.path}>
        {items.map((item, index) => {
          const available = item.availability === "available";
          return (
            <li
              key={item.resource_id}
              className={`${styles.pathItem} ${index % 2 === 1 ? styles.pathItemOffset : ""}`}
              onDragOver={(event) => {
                if (dragIndex !== null) {
                  event.preventDefault();
                }
              }}
              onDrop={(event) => {
                event.preventDefault();
                if (dragIndex !== null && dragIndex !== index) {
                  onMove?.(dragIndex, index);
                }
                setDragIndex(null);
              }}
            >
              <span className={styles.pathNumber} aria-hidden="true">
                {index + 1}
              </span>
              <article className={`${styles.pathCard} ${tintClass(item.tint)}`}>
                <div className={styles.pathTop}>
                  <Pill tint={item.kind === "link" ? "lilac" : "sky"}>
                    {item.kind === "link"
                      ? "Video"
                      : (item.file_type ?? "File").toUpperCase()}
                  </Pill>
                  {item.study_status ? (
                    <StatusPill
                      status={item.study_status}
                      label={titleCase(item.study_status)}
                    />
                  ) : null}
                  {!available ? (
                    <Pill tint="danger">
                      <IconLock size={14} aria-hidden="true" />
                      Unavailable
                    </Pill>
                  ) : null}
                </div>

                <h3 className={styles.pathTitle}>
                  {available ? (
                    <Link to={`/resources/${item.resource_id}`}>{item.title}</Link>
                  ) : (
                    item.title
                  )}
                </h3>

                <div className={styles.pathActions}>
                  {available ? (
                    <ButtonLink
                      to={`/resources/${item.resource_id}`}
                      variant="secondary"
                      aria-label={`Open ${item.title}`}
                    >
                      {item.kind === "link" ? (
                        <IconPlayerPlay size={18} aria-hidden="true" />
                      ) : null}
                      Open
                    </ButtonLink>
                  ) : null}
                  {editable && item.study_status ? (
                    <Button
                      variant="ghost"
                      aria-label={
                        item.study_status === "studied"
                          ? `Mark ${item.title} as not studied`
                          : `Mark ${item.title} as studied`
                      }
                      disabled={busyId === item.resource_id}
                      onClick={() => onToggleStudied?.(item)}
                    >
                      <IconCheck size={18} aria-hidden="true" />
                      {item.study_status === "studied" ? "Studied" : "Mark studied"}
                    </Button>
                  ) : null}
                  {editable ? (
                    <IconButton
                      label={`Remove ${item.title} from this collection`}
                      plain
                      disabled={busyId === item.resource_id}
                      onClick={() => onRemove?.(item)}
                    >
                      <IconTrash size={20} aria-hidden="true" />
                    </IconButton>
                  ) : null}
                  {editable ? (
                    <IconButton
                      label={`Reorder ${item.title}`}
                      plain
                      draggable
                      aria-describedby="path-reorder-hint"
                      className={styles.grip}
                      onDragStart={() => setDragIndex(index)}
                      onDragEnd={() => setDragIndex(null)}
                      onKeyDown={(event) => onKeyDown(event, index)}
                    >
                      <IconGripVertical size={20} aria-hidden="true" />
                    </IconButton>
                  ) : null}
                </div>
              </article>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
