import IconStar from "@tabler/icons-react/icons/IconStar";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";

import {
  deleteRating,
  getRatings,
  setRating,
  type ResourceDetail,
} from "../../api/resource";
import { initialsFor, formatDate, pluralize } from "../../lib/format";
import { Button } from "../ui/Button";
import { EmptyState, ErrorState } from "../ui/StatePanel";
import { useToast } from "../ui/Toast";
import styles from "./community.module.css";

const STARS = [1, 2, 3, 4, 5];

export function RatingPanel({
  resource,
  signedIn,
  currentUserId,
  onGuest,
  onChanged,
}: {
  resource: ResourceDetail;
  signedIn: boolean;
  currentUserId: string | null;
  onGuest: (action: string) => void;
  onChanged: () => void;
}) {
  const { showToast } = useToast();
  const location = useLocation();
  const ratings = useQuery({
    queryKey: ["ratings", resource.id],
    queryFn: ({ signal }) => getRatings(resource.id, 1, 50, signal),
  });
  const [value, setValue] = useState(resource.my_rating ?? 0);
  const [review, setReview] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mine = ratings.data?.reviews.find(
    (item) => item.user_id === currentUserId,
  );

  useEffect(() => {
    setValue(resource.my_rating ?? mine?.rating ?? 0);
    setReview(mine?.review ?? "");
  }, [resource.my_rating, mine?.rating, mine?.review]);

  async function submit() {
    if (!signedIn) {
      onGuest("rate this resource");
      return;
    }
    if (value < 1) {
      setError("Choose 1 to 5 stars before saving.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await setRating(resource.id, value, review.trim());
      showToast("Your rating was saved.");
      onChanged();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save rating.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      await deleteRating(resource.id);
      setValue(0);
      setReview("");
      showToast("Your rating was removed.");
      onChanged();
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Could not remove rating.",
      );
    } finally {
      setBusy(false);
    }
  }

  const summary = ratings.data;
  const average = summary?.average ?? resource.average_rating;
  const count = summary?.count ?? 0;
  const written = summary?.reviews.filter((item) => item.review) ?? [];

  return (
    <section className={styles.panel} aria-labelledby="ratings-title">
      <div className={styles.panelHead}>
        <div>
          <p className={styles.eyebrow}>Community reviews</p>
          <h2 className={styles.panelTitle} id="ratings-title">
            Ratings and reviews
          </h2>
        </div>
        <div className={styles.average}>
          <strong>{average > 0 ? average.toFixed(1) : "—"}</strong>
          <span>
            {count} {pluralize(count, "rating", "ratings")}
          </span>
        </div>
      </div>

      <div className={styles.summaryStars} aria-label={`Average ${average.toFixed(1)} out of 5`}>
        {STARS.map((star) => (
          <IconStar
            key={star}
            size={20}
            aria-hidden="true"
            className={star <= Math.round(average) ? styles.starOn : styles.starOff}
          />
        ))}
      </div>

      {signedIn ? (
        <div className={styles.rateForm} id="rate-resource">
          <fieldset className={styles.fieldset}>
            <legend className={styles.legend}>Your rating</legend>
            <div className={styles.starPicker}>
              {STARS.map((star) => (
                <button
                  key={star}
                  type="button"
                  className={star <= value ? styles.starButtonOn : styles.starButton}
                  aria-label={`${star} ${pluralize(star, "star", "stars")}`}
                  aria-pressed={value === star}
                  onClick={() => setValue(star)}
                >
                  <IconStar size={26} aria-hidden="true" />
                </button>
              ))}
              <span className={styles.starText}>
                {value > 0 ? `${value} of 5` : "Not rated"}
              </span>
            </div>
          </fieldset>
          <label className={styles.label} htmlFor="rating-review">
            Write a review (optional)
          </label>
          <textarea
            id="rating-review"
            className={styles.textarea}
            rows={4}
            maxLength={1000}
            value={review}
            onChange={(event) => setReview(event.target.value)}
            placeholder="What helped you? What should other learners know?"
          />
          {error ? (
            <p className={styles.error} role="alert">
              {error}
            </p>
          ) : null}
          <div className={styles.formActions}>
            <Button onClick={() => void submit()} loading={busy}>
              {resource.my_rating ? "Update rating" : "Save rating"}
            </Button>
            {resource.my_rating ? (
              <Button variant="secondary" onClick={() => void remove()}>
                Remove my rating
              </Button>
            ) : null}
          </div>
        </div>
      ) : (
        <div className={styles.guestNote}>
          <p>Sign in to rate this resource and leave a review.</p>
          <Link to="/login" state={{ from: location.pathname }}>
            Log in to rate
          </Link>
        </div>
      )}

      <div className={styles.reviews} aria-label="Written reviews">
        <h3 className={styles.subTitle}>
          {written.length} written {pluralize(written.length, "review", "reviews")}
        </h3>
        {ratings.isPending ? (
          <p className={styles.muted}>Loading reviews…</p>
        ) : null}
        {ratings.isError ? (
          <ErrorState
            title="Reviews unavailable"
            description="Could not load reviews for this resource."
            onRetry={() => void ratings.refetch()}
          />
        ) : null}
        {!ratings.isPending && !ratings.isError && written.length === 0 ? (
          <EmptyState
            title="No written reviews yet"
            description="Be the first learner to share what you thought."
          />
        ) : null}
        {written.map((item) => (
          <article key={item.user_id} className={styles.review}>
            <span className={styles.avatar} aria-hidden="true">
              {initialsFor(item.display_name)}
            </span>
            <div className={styles.reviewBody}>
              <div className={styles.reviewHead}>
                <strong>{item.display_name}</strong>
                <span className={styles.reviewStars} aria-label={`${item.rating} out of 5`}>
                  {STARS.map((star) => (
                    <IconStar
                      key={star}
                      size={14}
                      aria-hidden="true"
                      className={star <= item.rating ? styles.starOn : styles.starOff}
                    />
                  ))}
                </span>
                <time dateTime={item.created_at}>{formatDate(item.created_at)}</time>
              </div>
              <p>{item.review}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
