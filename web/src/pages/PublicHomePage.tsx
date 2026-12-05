import IconArrowRight from "@tabler/icons-react/icons/IconArrowRight";
import IconSearch from "@tabler/icons-react/icons/IconSearch";
import { useQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";

import { getCategories } from "../api/discovery";
import { useAuth } from "../auth/AuthProvider";
import { ButtonLink } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Skeleton } from "../components/ui/Skeleton";
import { CategoryIcon } from "../lib/categoryIcons";
import { formatResourceCount, pluralize } from "../lib/format";
import categoryStyles from "./PublicHomeCategories.module.css";
import styles from "./PublicHomePage.module.css";

export function PublicHomePage() {
  const navigate = useNavigate();
  const { status } = useAuth();
  const [query, setQuery] = useState("");
  const categories = useQuery({
    queryKey: ["categories", "active"],
    queryFn: ({ signal }) => getCategories(true, signal),
  });

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = query.trim();
    navigate(value ? `/explore?q=${encodeURIComponent(value)}` : "/explore");
  }

  const totalPublished =
    categories.data?.reduce((sum, item) => sum + item.published_count, 0) ?? 0;

  return (
    <div className={styles.page}>
      <section className={styles.hero}>
        <div className={styles.heroCopy}>
          <p className={styles.eyebrow}>Peer-to-peer learning</p>
          <h1 className={styles.title}>Find the notes that move you forward.</h1>
          <p className={styles.lede}>
            Study material shared by students, for students. Browse by subject,
            save a study path, and pass on what helped you.
          </p>
          <form className={styles.search} role="search" onSubmit={search}>
            <IconSearch size={22} aria-hidden="true" />
            <label className="srOnly" htmlFor="home-search">
              Search resources
            </label>
            <input
              id="home-search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search notes, past papers or a subject"
            />
            <button type="submit" className={styles.searchAction} aria-label="Search resources">
              <IconArrowRight size={22} aria-hidden="true" />
            </button>
          </form>
          <div className={styles.ctas}>
            {status === "signed-in" ? (
              <ButtonLink to="/dashboard" large>
                Open dashboard
              </ButtonLink>
            ) : (
              <>
                <ButtonLink to="/register" large>
                  Create account
                </ButtonLink>
                <ButtonLink to="/login" variant="secondary" large>
                  Log in
                </ButtonLink>
              </>
            )}
          </div>
        </div>
        <div className={styles.heroArt} aria-hidden="true">
          <span className={styles.orbitOne} />
          <span className={styles.orbitTwo} />
          <span className={styles.heroMark}>LL</span>
          <span className={styles.floatNote}>Study path</span>
          <span className={styles.floatBook}>Saved</span>
        </div>
      </section>

      <section className={styles.stats} aria-label="LearnLoop at a glance">
        <div className={styles.statTile}>
          <strong>{categories.data?.length ?? "8"}</strong>
          <span>subjects</span>
        </div>
        <div className={`${styles.statTile} ${styles.statMint}`}>
          <strong>{totalPublished}</strong>
          <span>{pluralize(totalPublished, "published resource", "published resources")}</span>
        </div>
        <div className={`${styles.statTile} ${styles.statDashed}`}>
          <strong>Free</strong>
          <span>for every learner</span>
        </div>
      </section>

      <section className={styles.section}>
        <div className={styles.sectionHead}>
          <div>
            <p className={styles.eyebrow}>Start anywhere</p>
            <h2 className={styles.heading}>Browse by subject</h2>
          </div>
          <Link to="/topics" className={styles.textLink}>
            All topics <IconArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>
        <div className={categoryStyles.grid}>
          {categories.isPending
            ? Array.from({ length: 8 }, (_, index) => (
                <Skeleton key={index} height="9rem" radius="var(--ll-radius-card)" />
              ))
            : categories.data?.map((category) => (
                <Card
                  key={category.id}
                  tint={category.tint as "sky" | "mint" | "lilac" | "butter" | "peach"}
                  className={categoryStyles.categoryCard}
                >
                  <span className={`${categoryStyles.subjectIcon} ${categoryStyles[`icon-${category.tint}`]}`}>
                    <CategoryIcon name={category.icon} />
                  </span>
                  <h3 className={categoryStyles.categoryName}>{category.name}</h3>
                  <p className={categoryStyles.categoryMeta}>
                    {formatResourceCount(category.published_count)}
                  </p>
                  <Link
                    to={`/explore?category=${category.slug}`}
                    className={categoryStyles.cardLink}
                    aria-label={`Explore ${category.name}`}
                  >
                    <IconArrowRight size={20} aria-hidden="true" />
                  </Link>
                </Card>
              ))}
        </div>
        {categories.isError ? (
          <p className={categoryStyles.errorText}>
            Subjects are taking a moment to load. You can still search above.
          </p>
        ) : null}
      </section>
    </div>
  );
}
