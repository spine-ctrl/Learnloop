import IconDeviceDesktop from "@tabler/icons-react/icons/IconDeviceDesktop";
import IconLock from "@tabler/icons-react/icons/IconLock";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import {
  changePassword,
  getSessions,
  revokeOtherSessions,
  revokeSession,
  type AccountSession,
} from "../../api/account";
import { ApiError } from "../../api/client";
import { Button } from "../../components/ui/Button";
import { TextField } from "../../components/ui/Field";
import { SkeletonCard } from "../../components/ui/Skeleton";
import { EmptyState, ErrorState } from "../../components/ui/StatePanel";
import { useToast } from "../../components/ui/Toast";
import { formatDate, titleCase } from "../../lib/format";
import sessionStyles from "./securitySettings.module.css";
import styles from "./settings.module.css";

interface PasswordValues {
  current_password: string;
  new_password: string;
  confirm_password: string;
}

const EMPTY_VALUES: PasswordValues = {
  current_password: "",
  new_password: "",
  confirm_password: "",
};

function formatDateTime(value: string | null): string {
  if (!value) {
    return "Not used yet";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function validatePassword(values: PasswordValues): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!values.current_password) {
    errors.current_password = "Enter your current password.";
  }
  if (values.new_password.length < 8) {
    errors.new_password = "Use at least 8 characters.";
  } else if (values.new_password.length > 128) {
    errors.new_password = "Use 128 characters or fewer.";
  } else if (values.new_password === values.current_password) {
    errors.new_password = "Choose a different password.";
  }
  if (values.confirm_password !== values.new_password) {
    errors.confirm_password = "Passwords do not match.";
  }
  return errors;
}

export function SecuritySettings() {
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [values, setValues] = useState<PasswordValues>(EMPTY_VALUES);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState("");
  const [saving, setSaving] = useState(false);
  const [busySession, setBusySession] = useState<string | "all" | null>(null);

  const sessions = useQuery({
    queryKey: ["account-sessions"],
    queryFn: ({ signal }) => getSessions(signal),
  });

  function change(field: keyof PasswordValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: "" }));
    setServerError("");
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setServerError("");
    const found = validatePassword(values);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      return;
    }
    setSaving(true);
    try {
      await changePassword({
        current_password: values.current_password,
        new_password: values.new_password,
      });
      setValues(EMPTY_VALUES);
      showToast("Password changed.");
    } catch (caught) {
      if (caught instanceof ApiError) {
        const fields = caught.fieldErrors();
        setErrors((current) => ({ ...current, ...fields }));
        setServerError(caught.message);
      } else {
        setServerError("Could not change your password. Try again.");
      }
    } finally {
      setSaving(false);
    }
  }

  async function revoke(session: AccountSession) {
    setBusySession(session.id);
    try {
      await revokeSession(session.id);
      showToast("Session signed out.");
      void queryClient.invalidateQueries({ queryKey: ["account-sessions"] });
    } catch (caught) {
      showToast(
        caught instanceof ApiError ? caught.message : "Could not revoke the session.",
      );
    } finally {
      setBusySession(null);
    }
  }

  async function revokeAll() {
    setBusySession("all");
    try {
      await revokeOtherSessions();
      showToast("Other sessions signed out.");
      void queryClient.invalidateQueries({ queryKey: ["account-sessions"] });
    } catch (caught) {
      showToast(
        caught instanceof ApiError ? caught.message : "Could not revoke sessions.",
      );
    } finally {
      setBusySession(null);
    }
  }

  const others = sessions.data?.filter((session) => !session.current) ?? [];

  return (
    <div className={styles.stack}>
      <form className={styles.panel} onSubmit={submit} noValidate>
        <div className={styles.panelHead}>
          <div>
            <h2 className={styles.panelTitle}>Change password</h2>
            <p className={styles.panelText}>
              Use at least 8 characters. Changing your password keeps this session
              signed in.
            </p>
          </div>
          <span className={styles.iconBadge} aria-hidden="true">
            <IconLock size={22} />
          </span>
        </div>
        <div className={styles.formGrid}>
          <TextField
            label="Current password"
            type="password"
            autoComplete="current-password"
            value={values.current_password}
            onChange={(event) => change("current_password", event.target.value)}
            error={errors.current_password}
          />
          <TextField
            label="New password"
            type="password"
            autoComplete="new-password"
            value={values.new_password}
            onChange={(event) => change("new_password", event.target.value)}
            error={errors.new_password}
            hint="At least 8 characters."
          />
          <TextField
            label="Confirm new password"
            type="password"
            autoComplete="new-password"
            value={values.confirm_password}
            onChange={(event) => change("confirm_password", event.target.value)}
            error={errors.confirm_password}
          />
        </div>
        {serverError ? (
          <p className={styles.error} role="alert">
            {serverError}
          </p>
        ) : null}
        <div className={styles.formActions}>
          <Button type="submit" loading={saving}>
            Change password
          </Button>
        </div>
      </form>

      <section className={styles.panel} aria-labelledby="sessions-title">
        <div className={styles.panelHead}>
          <div>
            <h2 className={styles.panelTitle} id="sessions-title">
              Where you are signed in
            </h2>
            <p className={styles.panelText}>
              Review web and Android sessions, then sign out anything you do not
              recognise.
            </p>
          </div>
          <Button
            variant="secondary"
            onClick={() => void revokeAll()}
            disabled={others.length === 0 || busySession !== null}
            loading={busySession === "all"}
          >
            Sign out other sessions
          </Button>
        </div>

        {sessions.isPending ? (
          <div className={sessionStyles.sessionList} aria-label="Loading sessions">
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : null}

        {sessions.isError ? (
          <ErrorState
            title="Sessions unavailable"
            description={
              sessions.error instanceof Error
                ? sessions.error.message
                : "Could not load your sessions."
            }
            onRetry={() => void sessions.refetch()}
          />
        ) : null}

        {!sessions.isPending && !sessions.isError && sessions.data.length === 0 ? (
          <EmptyState
            title="No active sessions"
            description="Sign in again to start a new session."
          />
        ) : null}

        {sessions.data && sessions.data.length > 0 ? (
          <ul className={sessionStyles.sessionList}>
            {sessions.data.map((session) => (
              <li key={session.id} className={sessionStyles.session}>
                <span className={sessionStyles.sessionIcon} aria-hidden="true">
                  <IconDeviceDesktop size={22} />
                </span>
                <div className={sessionStyles.sessionCopy}>
                  <p className={sessionStyles.sessionTitle}>
                    {titleCase(session.client_type)} session
                    {session.current ? (
                      <span className={styles.pillMint}>This device</span>
                    ) : null}
                  </p>
                  <p className={sessionStyles.sessionMeta}>
                    {session.user_agent ?? "Unknown device"}
                  </p>
                  <p className={sessionStyles.sessionMeta}>
                    Started {formatDate(session.created_at)} · Last used{" "}
                    {formatDateTime(session.last_used_at)} · Expires{" "}
                    {formatDate(session.expires_at)}
                  </p>
                </div>
                {session.current ? null : (
                  <Button
                    variant="secondary"
                    onClick={() => void revoke(session)}
                    loading={busySession === session.id}
                    disabled={busySession !== null}
                    aria-label={`Sign out ${titleCase(session.client_type)} session`}
                  >
                    Sign out
                  </Button>
                )}
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    </div>
  );
}
