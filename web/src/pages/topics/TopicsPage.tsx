import IconArrowRight from "@tabler/icons-react/icons/IconArrowRight";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { getCategories } from "../../api/discovery";
import { Card } from "../../components/ui/Card";
import { EmptyState, ErrorState } from "../../components/ui/StatePanel";
import { Skeleton } from "../../components/ui/Skeleton";
import { CategoryIcon } from "../../lib/categoryIcons";
import { formatResourceCount } from "../../lib/format";
import styles from "./TopicsPage.module.css";

export function TopicsPage() {
  const categories = useQuery({
    queryKey: ["categories", "active"],
    queryFn: ({ signal }) => getCategories(true, signal),
  });

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <p className={styles.eyebrow}>Browse the library</p>
        <h1 className={styles.title}>Topics</h1>
        <p className={styles.sub}>
          Pick a subject to see every published resource in that corner of LearnLoop.
        </p>
      </header>

      {categories.isPending ? (
        <div className={styles.grid} aria-label="Loading topics" role="status">
          {Array.from({ length: 8 }, (_, index) => (
            <Skeleton key={index} height="10rem" radius="var(--ll-radius-card)" />
          ))}
        </div>
      ) : null}

      {categories.isError ? (
        <ErrorState
          title="Topics are unavailable"
          description={
            categories.error instanceof Error
              ? categories.error.message
              : "Could not load subjects."
          }
          onRetry={() => void categories.refetch()}
        />
      ) : null}

      {categories.isSuccess && categories.data.length === 0 ? (
        <EmptyState
          title="No subjects yet"
          description="Subjects appear here once an administrator adds them."
        />
      ) : null}

      {categories.data && categories.data.length > 0 ? (
        <div className={styles.grid}>
          {categories.data.map((category) => (
            <Card
              key={category.id}
              tint={category.tint as "sky" | "mint" | "lilac" | "butter" | "peach"}
              className={styles.card}
            >
              <span className={styles.icon}>
                <CategoryIcon name={category.icon} size={26} />
              </span>
              <h2 className={styles.cardTitle}>{category.name}</h2>
              {category.description ? (
                <p className={styles.description}>{category.description}</p>
              ) : null}
              <p className={styles.meta}>{formatResourceCount(category.published_count)}</p>
              <Link
                to={`/explore?category=${encodeURIComponent(category.slug)}`}
                className={styles.cardLink}
                aria-label={`Explore ${category.name}`}
              >
                <IconArrowRight size={20} aria-hidden="true" />
              </Link>
            </Card>
          ))}
        </div>
      ) : null}
    </div>
  );
}
