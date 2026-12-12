import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router-dom";

import { addComment, getComments } from "../../api/resource";
import { initialsFor, formatDate, pluralize } from "../../lib/format";
import { Button } from "../ui/Button";
import { EmptyState, ErrorState } from "../ui/StatePanel";
import { useToast } from "../ui/Toast";
import styles from "./community.module.css";

export function CommentsPanel({
  resourceId,
  signedIn,
  onGuest,
}: {
  resourceId: string;
  signedIn: boolean;
  onGuest: (action: string) => void;
}) {
  const { showToast } = useToast();
  const location = useLocation();
  const queryClient = useQueryClient();
  const comments = useQuery({
    queryKey: ["comments", resourceId],
    queryFn: ({ signal }) => getComments(resourceId, signal),
  });
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!signedIn) {
      onGuest("join the discussion");
      return;
    }
    if (!body.trim()) {
      setError("Write a comment before posting.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await addComment(resourceId, body.trim());
      setBody("");
      showToast("Comment posted.");
      await queryClient.invalidateQueries({ queryKey: ["comments", resourceId] });
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Could not post the comment.",
      );
    } finally {
      setBusy(false);
    }
  }

  const items = comments.data ?? [];

  return (
    <section className={styles.panel} aria-labelledby="comments-title">
      <div className={styles.panelHead}>
        <div>
          <p className={styles.eyebrow}>Questions and notes</p>
          <h2 className={styles.panelTitle} id="comments-title">
            Comments
          </h2>
        </div>
        <div className={styles.average}>
          <strong>{items.length}</strong>
          <span>{pluralize(items.length, "comment", "comments")}</span>
        </div>
      </div>

      {signedIn ? (
        <form className={styles.commentForm} onSubmit={(event) => void submit(event)}>
          <label className={styles.label} htmlFor="comment-body">
            Add a comment
          </label>
          <textarea
            id="comment-body"
            className={styles.textarea}
            rows={3}
            maxLength={2000}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            placeholder="Ask a question or share how you used this resource."
          />
          {error ? (
            <p className={styles.error} role="alert">
              {error}
            </p>
          ) : null}
          <Button type="submit" loading={busy}>
            Post comment
          </Button>
        </form>
      ) : (
        <div className={styles.guestNote}>
          <p>Sign in to ask a question or leave a comment.</p>
          <Link to="/login" state={{ from: location.pathname }}>
            Log in to comment
          </Link>
        </div>
      )}

      {comments.isPending ? <p className={styles.muted}>Loading comments…</p> : null}
      {comments.isError ? (
        <ErrorState
          title="Comments unavailable"
          description="Could not load the discussion for this resource."
          onRetry={() => void comments.refetch()}
        />
      ) : null}
      {!comments.isPending && !comments.isError && items.length === 0 ? (
        <EmptyState
          title="No comments yet"
          description="Start the discussion with a question or a study tip."
        />
      ) : null}
      <div className={styles.commentList}>
        {items.map((comment) => (
          <article key={comment.id} className={styles.review}>
            <span className={styles.avatar} aria-hidden="true">
              {initialsFor(comment.display_name)}
            </span>
            <div className={styles.reviewBody}>
              <div className={styles.reviewHead}>
                <strong>{comment.display_name}</strong>
                <time dateTime={comment.created_at}>
                  {formatDate(comment.created_at)}
                </time>
              </div>
              <p>{comment.body}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
