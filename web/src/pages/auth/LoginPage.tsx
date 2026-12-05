import { useForm } from "react-hook-form";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useState } from "react";
import { z } from "zod";

import { loginAccount } from "../../api/auth";
import { ApiError } from "../../api/client";
import { useAuth } from "../../auth/AuthProvider";
import { Button } from "../../components/ui/Button";
import { TextField } from "../../components/ui/Field";
import { AuthLayout } from "./AuthLayout";
import styles from "./forms.module.css";

const schema = z.object({
  email: z.string().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});

type Values = z.infer<typeof schema>;

export function LoginPage() {
  const { status, refresh } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? "/dashboard";
  const [serverError, setServerError] = useState("");
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    defaultValues: { email: "", password: "" },
  });

  if (status === "signed-in") {
    return <Navigate to="/dashboard" replace />;
  }

  async function submit(values: Values) {
    setServerError("");
    const parsed = schema.safeParse(values);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (field === "email" || field === "password") {
          setError(field, { message: issue.message });
        }
      }
      return;
    }
    try {
      await loginAccount(parsed.data);
      await refresh();
      navigate(from, { replace: true });
    } catch (error) {
      if (error instanceof ApiError) {
        const fields = error.fieldErrors();
        if (fields.email) {
          setError("email", { message: fields.email });
        }
        if (fields.password) {
          setError("password", { message: fields.password });
        }
        setServerError(error.message);
      } else {
        setServerError("Could not sign in. Check your connection and try again.");
      }
    }
  }

  return (
    <AuthLayout
      eyebrow="Welcome back"
      title="Log in to keep studying."
      subtitle="Your saved items, collections and progress are waiting."
      footer={
        <>
          New here? <Link to="/register">Create an account</Link>
        </>
      }
    >
      <form className={styles.form} onSubmit={handleSubmit(submit)} noValidate>
        {serverError ? <p className={styles.serverError}>{serverError}</p> : null}
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...register("email")}
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register("password")}
        />
        <div className={styles.row}>
          <Link to="/forgot-password" className={styles.muted}>
            Forgot password?
          </Link>
        </div>
        <div className={styles.actions}>
          <Button type="submit" large full loading={isSubmitting}>
            Log in
          </Button>
        </div>
      </form>
    </AuthLayout>
  );
}
