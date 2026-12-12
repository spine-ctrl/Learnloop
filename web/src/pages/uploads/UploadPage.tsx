import IconLock from "@tabler/icons-react/icons/IconLock";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { ApiError } from "../../api/client";
import { getCategories, getDiscoveryMeta } from "../../api/discovery";
import { createUpload } from "../../api/uploads";
import { useAuth } from "../../auth/AuthProvider";
import { RequireAuth } from "../../auth/RequireAuth";
import { Button, ButtonLink } from "../../components/ui/Button";
import { SkeletonCard } from "../../components/ui/Skeleton";
import { EmptyState, ErrorState } from "../../components/ui/StatePanel";
import { useToast } from "../../components/ui/Toast";
import { DetailsStep } from "./DetailsStep";
import { ReviewStep } from "./ReviewStep";
import { SourceStep } from "./SourceStep";
import styles from "./upload.module.css";
import {
  EMPTY_UPLOAD,
  toFields,
  toSource,
  validateDetails,
  validateSource,
  type UploadErrors,
  type UploadValues,
} from "./uploadForm";

export function UploadPage() {
  return (
    <RequireAuth>
      <UploadView />
    </RequireAuth>
  );
}

function UploadView() {
  const { me } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [step, setStep] = useState(1);
  const [values, setValues] = useState<UploadValues>(EMPTY_UPLOAD);
  const [errors, setErrors] = useState<UploadErrors>({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const meta = useQuery({
    queryKey: ["discovery-meta"],
    queryFn: ({ signal }) => getDiscoveryMeta(signal),
  });
  const categories = useQuery({
    queryKey: ["categories", "active"],
    queryFn: ({ signal }) => getCategories(true, signal),
  });

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [step]);

  function change<K extends keyof UploadValues>(key: K, value: UploadValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
    setServerError("");
  }

  function next() {
    setServerError("");
    if (step === 1) {
      const found = validateDetails(values);
      setErrors(found);
      if (Object.keys(found).length === 0) {
        setStep(2);
      }
      return;
    }
    if (step === 2 && meta.data) {
      const found = validateSource(values, meta.data);
      setErrors(found);
      if (Object.keys(found).length === 0) {
        setStep(3);
      }
    }
  }

  async function submit() {
    if (!meta.data) {
      return;
    }
    const detailErrors = validateDetails(values);
    const sourceErrors = validateSource(values, meta.data);
    const found = { ...detailErrors, ...sourceErrors };
    if (Object.keys(found).length > 0) {
      setErrors(found);
      setStep(found.file || found.external_url ? 2 : 1);
      return;
    }
    const source = toSource(values);
    if (!source) {
      return;
    }
    setSubmitting(true);
    setServerError("");
    try {
      const resource = await createUpload(toFields(values), source);
      showToast(
        resource.status === "published"
          ? "Your resource is live."
          : "Upload sent for review.",
      );
      void queryClient.invalidateQueries({ queryKey: ["my-uploads"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      navigate(`/uploads/${resource.id}/result`, {
        replace: true,
        state: { warnings: resource.warnings },
      });
    } catch (caught) {
      if (caught instanceof ApiError) {
        const fields = caught.fieldErrors();
        const mapped: UploadErrors = {};
        for (const [field, message] of Object.entries(fields)) {
          if (field === "file" || field === "external_url") {
            mapped[field] = message;
          } else if (field === "tags") {
            mapped.tags = message;
          } else if (field === "title" || field === "description" || field === "category_id" || field === "grade" || field === "language" || field === "board" || field === "locality") {
            mapped[field] = message;
          }
        }
        setErrors(mapped);
        if (mapped.file || mapped.external_url) {
          setStep(2);
        } else if (Object.keys(mapped).length > 0) {
          setStep(1);
        }
        setServerError(caught.message);
      } else {
        setServerError("Could not upload the resource. Check your connection and try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (meta.isPending || categories.isPending) {
    return (
      <div className={styles.page} aria-label="Loading upload form">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  if (meta.isError || categories.isError) {
    return (
      <ErrorState
        title="Upload form unavailable"
        description="Could not load subjects and upload limits."
        onRetry={() => {
          void meta.refetch();
          void categories.refetch();
        }}
      />
    );
  }

  if (me && !me.user.email_verified_at) {
    return (
      <EmptyState
        icon={<IconLock size={28} aria-hidden="true" />}
        title="Verify your email to upload"
        description="Uploading is open to verified accounts. Check your inbox for the verification link, then come back."
        action={<ButtonLink to="/verify-email">Verify email</ButtonLink>}
      />
    );
  }

  const list = categories.data ?? [];

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <p className={styles.eyebrow}>Contribute</p>
        <h1 className={styles.title}>Share something useful</h1>
        <p className={styles.lede}>
          Three short steps. Your first uploads are checked by a moderator before
          they appear in Explore.
        </p>
        <ol className={styles.progress} aria-label={`Step ${step} of 3`}>
          {[1, 2, 3].map((number) => (
            <li
              key={number}
              className={number === step ? styles.progressCurrent : styles.progressStep}
              aria-current={number === step ? "step" : undefined}
            >
              <span>{number}</span>
              {number === 1 ? "Details" : number === 2 ? "File or link" : "Review"}
            </li>
          ))}
        </ol>
      </header>

      {step === 1 ? (
        <DetailsStep
          values={values}
          errors={errors}
          categories={list}
          onChange={change}
        />
      ) : null}
      {step === 2 ? (
        <SourceStep
          values={values}
          errors={errors}
          meta={meta.data}
          onChange={change}
          mode="create"
        />
      ) : null}
      {step === 3 ? (
        <ReviewStep
          values={values}
          categories={list}
          maxBytes={meta.data.max_upload_bytes}
          serverError={serverError}
          warnings={[]}
        />
      ) : null}

      <div className={styles.nav}>
        {step > 1 ? (
          <Button variant="secondary" onClick={() => setStep(step - 1)}>
            Back
          </Button>
        ) : (
          <ButtonLink to="/uploads" variant="secondary">
            My uploads
          </ButtonLink>
        )}
        {step < 3 ? (
          <Button onClick={next}>Continue</Button>
        ) : (
          <Button onClick={() => void submit()} loading={submitting} large>
            Upload resource
          </Button>
        )}
      </div>
    </div>
  );
}
