import IconMailCheck from "@tabler/icons-react/icons/IconMailCheck";
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { resendVerification, verifyEmail } from "../../api/auth";
import { ApiError } from "../../api/client";
import { useAuth } from "../../auth/AuthProvider";
import { Button } from "../../components/ui/Button";
import { StatusPill } from "../../components/ui/Pill";
import { ErrorState } from "../../components/ui/StatePanel";
import { AuthLayout } from "./AuthLayout";
import styles from "./forms.module.css";

type Phase = "checking" | "done" | "error";

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  if (token) {
    return <VerifyToken token={token} />;
  }
  return <WaitingForVerification email={params.get("email") ?? ""} />;
}

function VerifyToken({ token }: { token: string }) {
  const attempted = useRef<string | null>(null);
  const [phase, setPhase] = useState<Phase>("checking");
  const [message, setMessage] = useState("Verifying your email…");

  useEffect(() => {
    if (attempted.current === token) {
      return;
    }
    attempted.current = token;
    let active = true;
    verifyEmail(token)
      .then((text) => {
        if (active) {
          setMessage(text);
          setPhase("done");
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setMessage(
            error instanceof ApiError
              ? error.message
              : "This verification link is invalid or expired.",
          );
          setPhase("error");
        }
      });
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <AuthLayout
      eyebrow="Email verification"
      title="Email verification"
      subtitle="Verification links work once and expire."
      footer={
        <>
          Need help? <Link to="/login">Back to log in</Link>
        </>
      }
    >
      {phase === "checking" ? (
        <p className={styles.notice}>Verifying your email…</p>
      ) : phase === "error" ? (
        <>
          <ErrorState title="Link not accepted" description={message} />
          <Link to="/verify-email">Request a new link</Link>
        </>
      ) : (
        <>
          <span className={styles.success} role="status">
            <StatusPill status="verified" /> {message} You can start onboarding.
          </span>
          <Link to="/onboarding">Continue to onboarding</Link>
        </>
      )}
    </AuthLayout>
  );
}

function WaitingForVerification({ email: initialEmail }: { email: string }) {
  const { me } = useAuth();
  const email = initialEmail || me?.user.email || "your email address";
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (seconds <= 0) {
      return;
    }
    const timer = window.setInterval(() => {
      setSeconds((value) => Math.max(0, value - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [seconds]);

  async function resend() {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      setNotice(await resendVerification());
      setSeconds(60);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not resend the email.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      eyebrow="Check your inbox"
      title="Verify your email."
      subtitle="We sent a one-use link to the address you registered with."
      footer={
        <>
          Wrong address? <Link to="/register">Create a new account</Link>
        </>
      }
    >
      <span className={styles.notice}>
        <IconMailCheck size={20} aria-hidden="true" /> Waiting for verification
      </span>
      <div className={styles.form}>
        <p className={styles.muted}>
          Sent to <strong>{email}</strong>. In local development the verification token appears
          in the API console.
        </p>
        {error ? <p className={styles.serverError}>{error}</p> : null}
        {notice ? <p className={styles.success}>{notice}</p> : null}
        <Button onClick={resend} loading={busy} disabled={seconds > 0}>
          {seconds > 0 ? `Resend in ${seconds}s` : "Resend verification email"}
        </Button>
        <p className={styles.muted}>
          Already verified? <Link to="/login">Log in</Link>
        </p>
      </div>
    </AuthLayout>
  );
}
