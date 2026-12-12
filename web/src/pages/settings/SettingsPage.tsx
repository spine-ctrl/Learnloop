import IconAlertTriangle from "@tabler/icons-react/icons/IconAlertTriangle";
import IconDownload from "@tabler/icons-react/icons/IconDownload";
import IconMessage from "@tabler/icons-react/icons/IconMessage";
import IconTrash from "@tabler/icons-react/icons/IconTrash";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { deleteAccount, exportAccountData } from "../../api/account";
import { ApiError } from "../../api/client";
import { useAuth } from "../../auth/AuthProvider";
import { RequireAuth } from "../../auth/RequireAuth";
import { FeedbackDialog } from "../../components/feedback/FeedbackDialog";
import { Button } from "../../components/ui/Button";
import { Dialog } from "../../components/ui/Dialog";
import { Tabs } from "../../components/ui/Tabs";
import { useToast } from "../../components/ui/Toast";
import { AccountSettings } from "./AccountSettings";
import { ProfileSettings } from "./ProfileSettings";
import { SecuritySettings } from "./SecuritySettings";
import styles from "./settings.module.css";

type SettingsTab = "profile" | "security" | "account";

const TABS: Array<{ id: SettingsTab; label: string }> = [
  { id: "profile", label: "Profile" },
  { id: "security", label: "Security" },
  { id: "account", label: "Account" },
];

export function SettingsPage() {
  return (
    <RequireAuth>
      <SettingsView />
    </RequireAuth>
  );
}

function SettingsView() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { refresh } = useAuth();
  const { showToast } = useToast();
  const [tab, setTab] = useState<SettingsTab>("profile");
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [closeInFlight, setCloseInFlight] = useState(false);

  async function removeAccount() {
    setDeleting(true);
    try {
      await deleteAccount();
      showToast("Your account was deleted.");
      setDeleteOpen(false);
      queryClient.clear();
      await refresh();
      navigate("/", { replace: true });
    } catch (caught) {
      showToast(
        caught instanceof ApiError
          ? caught.message
          : "Could not delete the account. Try again.",
      );
    } finally {
      setDeleting(false);
    }
  }

  async function closeAccountWarning() {
    setCloseInFlight(true);
    try {
      await exportAccountData();
      showToast("Your data export has been prepared.");
    } catch {
      showToast("Could not prepare the export. Try again.");
    } finally {
      setCloseInFlight(false);
    }
  }

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <div>
          <p className={styles.eyebrow}>Your account</p>
          <h1 className={styles.title}>Settings</h1>
          <p className={styles.lede}>
            Keep your profile current, review where you are signed in, and manage
            your data.
          </p>
        </div>
        <Button variant="secondary" onClick={() => setFeedbackOpen(true)}>
          <IconMessage size={18} aria-hidden="true" />
          Send feedback
        </Button>
      </header>

      <Tabs label="Settings sections" items={TABS} value={tab} onChange={setTab} />

      {tab === "profile" ? <ProfileSettings /> : null}
      {tab === "security" ? <SecuritySettings /> : null}
      {tab === "account" ? (
        <AccountSettings
          onExport={exportAccountData}
          onRequestDelete={() => setDeleteOpen(true)}
        />
      ) : null}

      <Dialog
        open={deleteOpen}
        title="Delete your account?"
        onClose={() => (deleting ? undefined : setDeleteOpen(false))}
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => setDeleteOpen(false)}
              disabled={deleting}
            >
              Keep my account
            </Button>
            <Button
              variant="danger"
              onClick={() => void removeAccount()}
              loading={deleting}
            >
              <IconTrash size={18} aria-hidden="true" />
              Delete account
            </Button>
          </>
        }
      >
        <div className={styles.warningBlock}>
          <IconAlertTriangle size={22} aria-hidden="true" />
          <p>
            Your profile is anonymised and your sessions end immediately. Shared
            resources stay online unless you delete them first. This cannot be
            undone.
          </p>
        </div>
        <p>
          Prefer a copy first?{" "}
          <button
            type="button"
            className={styles.inlineButton}
            onClick={() => void closeAccountWarning()}
            disabled={closeInFlight}
          >
            <IconDownload size={16} aria-hidden="true" />
            Export my data
          </button>
        </p>
      </Dialog>

      <FeedbackDialog
        open={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
        page="/settings"
      />
    </div>
  );
}
