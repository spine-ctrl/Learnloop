import IconDownload from "@tabler/icons-react/icons/IconDownload";
import IconEye from "@tabler/icons-react/icons/IconEye";
import IconLock from "@tabler/icons-react/icons/IconLock";
import IconMessageCircle from "@tabler/icons-react/icons/IconMessageCircle";
import IconStar from "@tabler/icons-react/icons/IconStar";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";

import { ApiError } from "../../api/client";
import {
  getResource,
  recordView,
  saveResource,
  setStudyStatus,
  unsaveResource,
  type ResourceDetail,
} from "../../api/resource";
import { getSearchResults } from "../../api/search";
import { useAuth } from "../../auth/AuthProvider";
import { ActionDock } from "../../components/resources/ActionDock";
import { CommentsPanel } from "../../components/resources/CommentsPanel";
import { RatingPanel } from "../../components/resources/RatingPanel";
import { ReportDialog } from "../../components/resources/ReportDialog";
import { ResourceCard, ResourceCardSkeleton, fileTypeLabel } from "../../components/resources/ResourceCard";
import { ResourcePreview } from "../../components/resources/ResourcePreview";
import { Button, ButtonLink } from "../../components/ui/Button";
import { Dialog } from "../../components/ui/Dialog";
import { Pill, StatusPill } from "../../components/ui/Pill";
import { Skeleton } from "../../components/ui/Skeleton";
import { EmptyState, ErrorState } from "../../components/ui/StatePanel";
import { useToast } from "../../components/ui/Toast";
import {
  formatBytes,
  formatCount,
  formatDate,
  initialsFor,
  pluralize,
  titleCase,
} from "../../lib/format";
import styles from "./ResourcePage.module.css";

export function ResourcePage() {
  const { id = "" } = useParams();
  const { me, status } = useAuth();
  const { showToast } = useToast();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [guest, setGuest] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [studying, setStudying] = useState(false);
  const viewed = useRef(false);

  const resourceQuery = useQuery({
    queryKey: ["resource", id],
    queryFn: ({ signal }) => getResource(id, signal),
    enabled: Boolean(id),
  });
  const resource = resourceQuery.data;

  useEffect(() => {
    if (!resource || viewed.current) {
      return;
    }
    viewed.current = true;
    recordView(resource.id)
      .then((result) => {
        queryClient.setQueryData<ResourceDetail>(["resource", id], (old) =>
          old ? { ...old, view_count: result.view_count } : old,
        );
      })
      .catch(() => undefined);
  }, [resource, id, queryClient]);

  async function toggleSave() {
    if (!resource) {
      return;
    }
    setSaving(true);
    try {
      if (resource.saved) {
        await unsaveResource(resource.id);
      } else {
        await saveResource(resource.id);
      }
      queryClient.setQueryData<ResourceDetail>(["resource", id], {
        ...resource,
        saved: !resource.saved,
      });
      showToast(resource.saved ? "Removed from your library." : "Saved to your library.");
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["library"] });
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Could not update saved items.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleStudy() {
    if (!resource) {
      return;
    }
    const next = resource.study_status === "studied" ? "not_studied" : "studied";
    setStudying(true);
    try {
      const result = await setStudyStatus(resource.id, next);
      queryClient.setQueryData<ResourceDetail>(["resource", id], {
        ...resource,
        study_status: result.status,
        saved: true,
      });
      showToast(
        result.status === "studied"
          ? "Marked as studied. Nice work."
          : "Moved back to to study.",
      );
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["library"] });
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Could not update study status.");
    } finally {
      setStudying(false);
    }
  }

  function rate() {
    document.getElementById("rate-resource")?.scrollIntoView({ block: "start" });
    document
      .querySelector<HTMLButtonElement>("#rate-resource .starPicker button")
      ?.focus();
  }

  if (resourceQuery.isPending) {
    return <ResourceSkeleton />;
  }

  if (resourceQuery.isError) {
    const missing =
      resourceQuery.error instanceof ApiError && resourceQuery.error.status === 404;
    return (
      <div className={styles.page}>
        {missing ? (
          <EmptyState
            icon={<IconLock size={28} aria-hidden="true" />}
            title="This resource is not available"
            description="It may have been removed, hidden, or not published yet. Try Explore for something similar."
            action={<ButtonLink to="/explore">Back to Explore</ButtonLink>}
          />
        ) : (
          <ErrorState
            title="Resource unavailable"
            description={
              resourceQuery.error instanceof Error
                ? resourceQuery.error.message
                : "Could not load this resource."
            }
            onRetry={() => void resourceQuery.refetch()}
          />
        )}
      </div>
    );
  }

  if (!resource) {
    return null;
  }

  const uploader = resource.owner_display_name ?? "Contributor";
  const signedIn = status === "signed-in";
  const isPublished = resource.status === "published";
  const level = resource.academic_level
    ? titleCase(resource.academic_level)
    : resource.grade
      ? `Grade ${resource.grade}`
      : "All levels";

  return (
    <div className={styles.page}>
      <nav className={styles.crumbs} aria-label="Breadcrumb">
        <Link to="/explore">Explore</Link>
        <span aria-hidden="true">/</span>
        <Link to={`/explore?category=${resource.category.slug}`}>
          {resource.category.name}
        </Link>
      </nav>

      <header className={styles.head}>
        <div className={styles.headCopy}>
          <div className={styles.pills}>
            <Pill tint={tintFor(resource.category.tint)}>{resource.category.name}</Pill>
            <Pill>{fileTypeLabel(resource)}</Pill>
            {resource.language ? <Pill>{resource.language}</Pill> : null}
            {!isPublished ? <StatusPill status={resource.status} /> : null}
          </div>
          <h1 className={styles.title}>{resource.title}</h1>
          {resource.description ? (
            <p className={styles.description}>{resource.description}</p>
          ) : null}
          <div className={styles.stats}>
            <span>
              <IconEye size={18} aria-hidden="true" />
              {formatCount(resource.view_count)}{" "}
              {pluralize(resource.view_count, "view", "views")}
            </span>
            <span>
              <IconDownload size={18} aria-hidden="true" />
              {formatCount(resource.download_count)}{" "}
              {pluralize(resource.download_count, "download", "downloads")}
            </span>
            <span>
              <IconStar size={18} aria-hidden="true" />
              {resource.average_rating > 0
                ? `${resource.average_rating.toFixed(1)} out of 5`
                : "Not rated yet"}
            </span>
            <span>
              <IconMessageCircle size={18} aria-hidden="true" />
              {resource.comment_count}{" "}
              {pluralize(resource.comment_count, "comment", "comments")}
            </span>
          </div>
        </div>
      </header>

      {!isPublished ? (
        <div className={styles.statusBanner} role="status">
          <StatusPill status={resource.status} />
          <p>
            {resource.review_note ??
              "This upload is not public yet. Only you and moderators can see it."}
          </p>
        </div>
      ) : null}

      <div className={styles.layout}>
        <main className={styles.main}>
          <ResourcePreview resource={resource} />
          <RatingPanel
            resource={resource}
            signedIn={signedIn}
            currentUserId={me?.user.id ?? null}
            onGuest={setGuest}
            onChanged={() => {
              void queryClient.invalidateQueries({ queryKey: ["ratings", id] });
              void queryClient.invalidateQueries({ queryKey: ["resource", id] });
            }}
          />
          <CommentsPanel
            resourceId={resource.id}
            signedIn={signedIn}
            onGuest={setGuest}
          />
        </main>

        <aside className={styles.aside} aria-label="Resource details">
          <div className={styles.dockWrap}>
            <ActionDock
              resource={resource}
              signedIn={signedIn}
              saving={saving}
              studying={studying}
              onGuest={setGuest}
              onToggleSave={() => void toggleSave()}
              onToggleStudy={() => void toggleStudy()}
              onRate={rate}
              onReport={() => setReportOpen(true)}
            />
          </div>

          <section className={styles.sideCard} aria-labelledby="shared-title">
            <h2 className={styles.sideTitle} id="shared-title">
              Shared by
            </h2>
            <div className={styles.contributor}>
              <span className={styles.avatar} aria-hidden="true">
                {initialsFor(uploader)}
              </span>
              <div>
                <strong>{uploader}</strong>
                <p>Contributor</p>
              </div>
            </div>
            <Link className={styles.sideLink} to={`/users/${resource.owner_id}`}>
              View contributor profile
            </Link>
          </section>

          <section className={styles.sideCard} aria-labelledby="details-title">
            <h2 className={styles.sideTitle} id="details-title">
              Details
            </h2>
            <dl className={styles.details}>
              <div>
                <dt>Subject</dt>
                <dd>{resource.category.name}</dd>
              </div>
              <div>
                <dt>Level</dt>
                <dd>{level}</dd>
              </div>
              <div>
                <dt>Language</dt>
                <dd>{resource.language ?? "Not set"}</dd>
              </div>
              <div>
                <dt>Board</dt>
                <dd>{resource.board ?? "Not set"}</dd>
              </div>
              <div>
                <dt>Locality</dt>
                <dd>{resource.locality ?? "Not set"}</dd>
              </div>
              <div>
                <dt>Format</dt>
                <dd>
                  {fileTypeLabel(resource)}
                  {resource.size_bytes
                    ? ` · ${formatBytes(resource.size_bytes)}`
                    : ""}
                </dd>
              </div>
              <div>
                <dt>Added</dt>
                <dd>{formatDate(resource.published_at ?? resource.created_at)}</dd>
              </div>
            </dl>
            {resource.tags.length > 0 ? (
              <div className={styles.tags}>
                {resource.tags.map((tag) => (
                  <Link key={tag} to={`/explore?tag=${encodeURIComponent(tag)}`}>
                    #{tag}
                  </Link>
                ))}
              </div>
            ) : null}
          </section>
        </aside>
      </div>

      <RelatedResources resource={resource} />

      <Dialog
        open={guest !== null}
        title={guest ? `Sign in to ${guest}` : "Sign in"}
        onClose={() => setGuest(null)}
        actions={
          <>
            <Button variant="secondary" onClick={() => setGuest(null)}>
              Not now
            </Button>
            <ButtonLink to="/login" state={{ from: location.pathname }}>
              Log in
            </ButtonLink>
          </>
        }
      >
        <p>
          Create a free account to save resources, track what you study, rate
          uploads and report problems. It takes less than a minute.
        </p>
        <p className={styles.dialogLink}>
          <Link to="/register">Create an account</Link>
        </p>
      </Dialog>

      <ReportDialog
        resourceId={resource.id}
        open={reportOpen}
        onClose={() => setReportOpen(false)}
      />
    </div>
  );
}

function RelatedResources({ resource }: { resource: ResourceDetail }) {
  const related = useQuery({
    queryKey: ["related", resource.category.slug, resource.id],
    queryFn: ({ signal }) =>
      getSearchResults(
        {
          q: "",
          category: resource.category.slug,
          grade: "",
          level: "",
          language: "",
          tag: "",
          fileTypes: [],
          minRating: "",
          sort: "newest",
          page: 1,
          pageSize: 6,
        },
        signal,
      ),
    enabled: resource.status === "published",
  });

  const items = (related.data?.items ?? [])
    .filter((item) => item.id !== resource.id)
    .slice(0, 4);

  if (resource.status !== "published") {
    return null;
  }

  return (
    <section className={styles.related} aria-labelledby="related-title">
      <div className={styles.relatedHead}>
        <div>
          <p className={styles.eyebrow}>Keep going</p>
          <h2 className={styles.sideTitle} id="related-title">
            Related resources
          </h2>
        </div>
        <Link to={`/explore?category=${resource.category.slug}`}>
          See all {resource.category.name}
        </Link>
      </div>

      {related.isPending ? (
        <div className={styles.relatedGrid} aria-label="Loading related resources">
          {Array.from({ length: 4 }, (_, index) => (
            <ResourceCardSkeleton key={index} />
          ))}
        </div>
      ) : null}
      {related.isError ? (
        <ErrorState
          title="Related resources unavailable"
          description="Could not load similar resources right now."
          onRetry={() => void related.refetch()}
        />
      ) : null}
      {!related.isPending && !related.isError && items.length === 0 ? (
        <p className={styles.emptyNote}>
          No related resources yet. Be the first to add one for this subject.
        </p>
      ) : null}
      {items.length > 0 ? (
        <div className={styles.relatedGrid}>
          {items.map((item) => (
            <ResourceCard key={item.id} resource={item} />
          ))}
        </div>
      ) : null}
    </section>
  );
}

function ResourceSkeleton() {
  return (
    <div className={styles.page} aria-label="Loading resource">
      <Skeleton width="22%" height="1rem" />
      <div className={styles.skeletonHead}>
        <Skeleton width="64%" height="3rem" />
        <Skeleton width="44%" height="1rem" />
        <Skeleton width="82%" height="1rem" />
      </div>
      <div className={styles.layout}>
        <div className={styles.skeletonPanel}>
          <Skeleton width="100%" height="320px" radius="28px" />
          <Skeleton width="100%" height="180px" radius="28px" />
        </div>
        <div className={styles.skeletonSide}>
          <Skeleton width="100%" height="96px" radius="28px" />
          <Skeleton width="100%" height="240px" radius="28px" />
        </div>
      </div>
    </div>
  );
}

function tintFor(tint: string): "sky" | "mint" | "lilac" | "butter" | "peach" {
  if (tint === "mint" || tint === "lilac" || tint === "butter" || tint === "peach") {
    return tint;
  }
  return "sky";
}
