import { useForm } from "react-hook-form";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useState } from "react";
import { z } from "zod";

import { registerAccount } from "../../api/auth";
import { ApiError } from "../../api/client";
import { useAuth } from "../../auth/AuthProvider";
import { Button } from "../../components/ui/Button";
import { TextField } from "../../components/ui/Field";
import { AuthLayout } from "./AuthLayout";
import styles from "./forms.module.css";

const schema = z
  .object({
    display_name: z.string().trim().min(1, "Enter your name.").max(80),
    email: z.string().email("Enter a valid email address."),
    password: z.string().min(8, "Use at least 8 characters.").max(128),
    confirm_password: z.string(),
  })
  .refine((values) => values.password === values.confirm_password, {
    path: ["confirm_password"],
    message: "Passwords do not match.",
  });

type Values = z.infer<typeof schema>;

export function RegisterPage() {
  const { status, refresh } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState("");
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    defaultValues: { display_name: "", email: "", password: "", confirm_password: "" },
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
        if (
          field === "display_name" ||
          field === "email" ||
          field === "password" ||
          field === "confirm_password"
        ) {
          setError(field, { message: issue.message });
        }
      }
      return;
    }
    try {
      await registerAccount({
        display_name: parsed.data.display_name,
        email: parsed.data.email,
        password: parsed.data.password,
      });
      void refresh();
      navigate(`/verify-email?email=${encodeURIComponent(parsed.data.email)}`, {
        replace: true,
      });
    } catch (error) {
      if (error instanceof ApiError) {
        const fields = error.fieldErrors();
        for (const field of ["email", "password", "display_name"] as const) {
          if (fields[field]) {
            setError(field, { message: fields[field] });
          }
        }
        setServerError(error.message);
      } else {
        setServerError("Could not create your account. Try again in a moment.");
      }
    }
  }

  return (
    <AuthLayout
      eyebrow="Create account"
      title="Start with one useful resource."
      subtitle="A verified account lets you save, upload and join the study loop."
      footer={
        <>
          Already have an account? <Link to="/login">Log in</Link>
        </>
      }
    >
      <form className={styles.form} onSubmit={handleSubmit(submit)} noValidate>
        {serverError ? <p className={styles.serverError}>{serverError}</p> : null}
        <TextField
          label="Display name"
          autoComplete="name"
          error={errors.display_name?.message}
          {...register("display_name")}
        />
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
          autoComplete="new-password"
          hint="At least 8 characters."
          error={errors.password?.message}
          {...register("password")}
        />
        <TextField
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          error={errors.confirm_password?.message}
          {...register("confirm_password")}
        />
        <p className={styles.muted}>
          By continuing you agree to the <Link to="/terms">terms</Link> and{" "}
          <Link to="/guidelines">guidelines</Link>.
        </p>
        <div className={styles.actions}>
          <Button type="submit" large full loading={isSubmitting}>
            Create account
          </Button>
        </div>
      </form>
    </AuthLayout>
  );
}
