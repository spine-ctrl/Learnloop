import IconLock from "@tabler/icons-react/icons/IconLock";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { ApiError } from "../../api/client";
import {
  getCategories,
  getDiscoveryMeta,
  type DiscoveryMeta,
} from "../../api/discovery";
import { getResource, type ResourceDetail } from "../../api/resource";
import { updateUpload } from "../../api/uploads";
import { useAuth } from "../../auth/AuthProvider";
import { RequireAuth } from "../../auth/RequireAuth";
import { Button, ButtonLink } from "../../components/ui/Button";
import { SkeletonCard } from "../../components/ui/Skeleton";
import { EmptyState, ErrorState } from "../../components/ui/StatePanel";
import { useToast } from "../../components/ui/Toast";
import { DetailsStep } from "./DetailsStep";
import { SourceStep } from "./SourceStep";
import styles from "./upload.module.css";
import {
  toFields,
  validateDetails,
  validateSource,
  type UploadErrors,
  type UploadValues,
} from "./uploadForm";

export function EditUploadPage() {
  return (
    <RequireAuth>
      <EditView />
    </RequireAuth>
  );
}

function EditView() {
  const { id = "" } = useParams();
  const { me } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const resource = useQuery({
    queryKey: ["resource", id],
    queryFn: ({ signal }) => getResource(id, signal),
    enabled: Boolean(id),
  });
  const meta = useQuery({
    queryKey: ["discovery-meta"],
    queryFn: ({ signal }) => getDiscoveryMeta(signal),
  });
  const categories = useQuery({
    queryKey: ["categories", "active"],
    queryFn: ({ signal }) => getCategories(true, signal),
  });

  if (resource.isPending || meta.isPending || categories.isPending) {
    return (
      <div className={styles.page} aria-label="Loading edit form">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  if (resource.isError) {
    const forbidden =
      resource.error instanceof ApiError && resource.error.status === 404;
    return forbidden ? (
      <EmptyState
        icon={<IconLock size={28} aria-hidden="true" />}
        title="Upload not available"
        description="This upload may have been deleted, or it does not belong to your account."
        action={<ButtonLink to="/uploads">Back to my uploads</ButtonLink>}
      />
    ) : (
      <ErrorState
        title="Upload unavailable"
        description="Could not load this upload for editing."
        onRetry={() => void resource.refetch()}
      />
    );
  }

  if (meta.isError || categories.isError) {
    return (
      <ErrorState
        title="Edit form unavailable"
        description="Could not load subjects and upload limits."
        onRetry={() => {
          void meta.refetch();
          void categories.refetch();
        }}
      />
    );
  }

  if (me && resource.data.owner_id !== me.user.id) {
    return (
      <EmptyState
        icon={<IconLock size={28} aria-hidden="true" />}
        title="This upload is not yours to edit"
        description="Only the contributor who uploaded a resource can change it or replace its file."
        action={<ButtonLink to="/uploads">Back to my uploads</ButtonLink>}
      />
    );
  }

  return (
    <EditForm
      resource={resource.data}
      meta={meta.data}
      categories={categories.data}
      onSaved={(updated) => {
        showToast("Changes saved.");
        void queryClient.invalidateQueries({ queryKey: ["resource", id] });
        void queryClient.invalidateQueries({ queryKey: ["my-uploads"] });
        void queryClient.invalidateQueries({ queryKey: ["my-uploads-page"] });
        void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
        navigate(`/uploads/${updated.id}/result`, {
          replace: true,
          state: { warnings: updated.warnings },
        });
      }}
    />
  );
}

function EditForm({
  resource,
  meta,
  categories,
  onSaved,
}: {
  resource: ResourceDetail;
  meta: DiscoveryMeta;
  categories: Array<{ id: string; name: string }>;
  onSaved: (resource: ResourceDetail) => void;
}) {
  const [values, setValues] = useState<UploadValues>(() => ({
    title: resource.title,
    description: resource.description ?? "",
    category_id: resource.category.id,
    grade: resource.grade,
    language: resource.language ?? "English",
    board: resource.board ?? "",
    locality: resource.locality ?? "",
    tagsText: resource.tags.join(", "),
    kind: resource.kind === "link" ? "link" : "file",
    file: null,
    external_url: resource.link_url ?? "",
  }));
  const [errors, setErrors] = useState<UploadErrors>({});
  const [serverError, setServerError] = useState("");
  const [saving, setSaving] = useState(false);

  function change<K extends keyof UploadValues>(key: K, value: UploadValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
    setServerError("");
  }

  async function save() {
    const detailErrors = validateDetails(values);
    let sourceErrors: UploadErrors = {};
    if (values.kind === "link" || values.file) {
      sourceErrors = validateSource(values, meta);
    }
    const found = { ...detailErrors, ...sourceErrors };
    setErrors(found);
    if (Object.keys(found).length > 0) {
      return;
    }
    const source =
      values.kind === "link"
        ? {
            kind: "link" as const,
            external_url: values.external_url.trim(),
          }
        : values.file
          ? { kind: "file" as const, file: values.file }
          : undefined;
    setSaving(true);
    setServerError("");
    try {
      const updated = await updateUpload(resource.id, toFields(values), source);
      onSaved(updated as ResourceDetail);
    } catch (caught) {
      if (caught instanceof ApiError) {
        const fields = caught.fieldErrors();
        setErrors(fields as UploadErrors);
        setServerError(caught.message);
      } else {
        setServerError("Could not save changes. Check your connection and try again.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <div>
          <p className={styles.eyebrow}>Edit upload</p>
          <h1 className={styles.title}>{resource.title}</h1>
          <p className={styles.lede}>
            Fix details or replace the file. Your status stays the same unless a
            published file is replaced.
          </p>
        </div>
        <ButtonLink to="/uploads" variant="secondary">
          Back to my uploads
        </ButtonLink>
      </header>

      {resource.review_note ? (
        <div className={styles.noteBanner} role="status">
          <strong>Moderator note</strong>
          <p>{resource.review_note}</p>
        </div>
      ) : null}

      <DetailsStep
        values={values}
        errors={errors}
        categories={categories}
        onChange={change}
        excludeId={resource.id}
      />
      <SourceStep
        values={values}
        errors={errors}
        meta={meta}
        onChange={change}
        mode="edit"
        currentFile={resource.original_filename}
        currentStatus={resource.status}
      />

      {serverError ? (
        <p className={styles.error} role="alert">
          {serverError}
        </p>
      ) : null}

      <div className={styles.nav}>
        <ButtonLink to="/uploads" variant="secondary">
          Cancel
        </ButtonLink>
        <Button onClick={() => void save()} loading={saving} large>
          Save changes
        </Button>
      </div>
    </div>
  );
}
