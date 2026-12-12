import IconAlertTriangle from "@tabler/icons-react/icons/IconAlertTriangle";
import IconDownload from "@tabler/icons-react/icons/IconDownload";
import IconLogout from "@tabler/icons-react/icons/IconLogout";
import IconTrash from "@tabler/icons-react/icons/IconTrash";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { ApiError } from "../../api/client";
import { useAuth } from "../../auth/AuthProvider";
import { Button } from "../../components/ui/Button";
import { formatDate } from "../../lib/format";
import styles from "./settings.module.css";

export function AccountSettings({
  onExport,
  onRequestDelete,
}: {
  onExport: () => Promise<unknown>;
  onRequestDelete: () => void;
}) {
  const { me, signOut } = useAuth();
  const navigate = useNavigate();
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");
  const [signingOut, setSigningOut] = useState(false);

  async function signOutHere() {
    setSigningOut(true);
    try {
      await signOut();
      navigate("/", { replace: true });
    } finally {
      setSigningOut(false);
    }
  }

  async function downloadExport() {
    setExportError("");
    setExporting(true);
    try {
      const data = await onExport();
      const text = JSON.stringify(data, null, 2);
      const blob = new Blob([text], { type: "application/json" });
      const url =
        typeof URL.createObjectURL === "function"
          ? URL.createObjectURL(blob)
          : `data:application/json;charset=utf-8,${encodeURIComponent(text)}`;
      const link = document.createElement("a");
      link.href = url;
      link.download = `learnloop-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      if (typeof URL.revokeObjectURL === "function") {
        URL.revokeObjectURL(url);
      }
    } catch (caught) {
      setExportError(
        caught instanceof ApiError
          ? caught.message
          : "Could not prepare your export. Try again.",
      );
    } finally {
      setExporting(false);
    }
  }

  const verified = me?.user.email_verified_at !== null;

  return (
    <div className={styles.stack}>
      <section className={styles.panel} aria-labelledby="account-details">
        <div className={styles.panelHead}>
          <div>
            <h2 className={styles.panelTitle} id="account-details">
              Account details
            </h2>
            <p className={styles.panelText}>
              Your sign-in address and the date this account was created.
            </p>
          </div>
        </div>
        <dl className={styles.details}>
          <div>
            <dt>Email</dt>
            <dd>{me?.user.email}</dd>
          </div>
          <div>
            <dt>Email status</dt>
            <dd>
              <span className={verified ? styles.pillMint : styles.pillButter}>
                {verified ? "Verified" : "Unverified"}
              </span>
            </dd>
          </div>
          <div>
            <dt>Member since</dt>
            <dd>{me ? formatDate(me.user.created_at) : "Unknown"}</dd>
          </div>
        </dl>
      </section>

      <section className={styles.panel} aria-labelledby="account-export">
        <div className={styles.panelHead}>
          <div>
            <h2 className={styles.panelTitle} id="account-export">
              Export your data
            </h2>
            <p className={styles.panelText}>
              Download a JSON file with your profile, saved items, collections,
              uploads and ratings. It never includes passwords or session tokens.
            </p>
          </div>
        </div>
        {exportError ? (
          <p className={styles.error} role="alert">
            {exportError}
          </p>
        ) : null}
        <div>
          <Button
            variant="secondary"
            onClick={() => void downloadExport()}
            loading={exporting}
          >
            <IconDownload size={18} aria-hidden="true" />
            Download my data
          </Button>
        </div>
      </section>

      <section className={styles.panel} aria-labelledby="account-sign-out">
        <div className={styles.panelHead}>
          <div>
            <h2 className={styles.panelTitle} id="account-sign-out">
              Sign out
            </h2>
            <p className={styles.panelText}>
              End this session on this device. Other devices stay signed in; you
              can sign those out under Security.
            </p>
          </div>
        </div>
        <div>
          <Button
            variant="secondary"
            onClick={() => void signOutHere()}
            loading={signingOut}
          >
            <IconLogout size={18} aria-hidden="true" />
            Sign out of this device
          </Button>
        </div>
      </section>

      <section
        className={`${styles.panel} ${styles.dangerPanel}`}
        aria-labelledby="account-delete"
      >
        <div className={styles.panelHead}>
          <div>
            <h2 className={styles.panelTitle} id="account-delete">
              Delete account
            </h2>
            <p className={styles.panelText}>
              Your profile is anonymised, your sessions end, and your resources
              stay online unless you delete them first.
            </p>
          </div>
          <span className={styles.dangerIcon} aria-hidden="true">
            <IconAlertTriangle size={22} />
          </span>
        </div>
        <div>
          <Button variant="danger" onClick={onRequestDelete}>
            <IconTrash size={18} aria-hidden="true" />
            Delete my account
          </Button>
        </div>
      </section>
    </div>
  );
}
