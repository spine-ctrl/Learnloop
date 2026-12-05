import { useForm } from "react-hook-form";
import { Link, useSearchParams } from "react-router-dom";
import { useState } from "react";
import { z } from "zod";

import { resetPassword } from "../../api/auth";
import { ApiError } from "../../api/client";
import { Button } from "../../components/ui/Button";
import { TextField } from "../../components/ui/Field";
import { AuthLayout } from "./AuthLayout";
import styles from "./forms.module.css";

const schema = z
  .object({
    token: z.string().min(20, "Paste the full reset token."),
    password: z.string().min(8, "Use at least 8 characters.").max(128),
    confirm_password: z.string(),
  })
  .refine((values) => values.password === values.confirm_password, {
    path: ["confirm_password"],
    message: "Passwords do not match.",
  });

type Values = z.infer<typeof schema>;

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const [serverError, setServerError] = useState("");
  const [done, setDone] = useState("");
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    defaultValues: {
      token: params.get("token") ?? "",
      password: "",
      confirm_password: "",
    },
  });

  async function submit(values: Values) {
    setServerError("");
    const parsed = schema.safeParse(values);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (field === "token" || field === "password" || field === "confirm_password") {
          setError(field, { message: issue.message });
        }
      }
      return;
    }
    try {
      setDone(await resetPassword(parsed.data.token, parsed.data.password));
    } catch (error) {
      if (error instanceof ApiError) {
        setServerError(error.message);
      } else {
        setServerError("Could not reset the password. Try again.");
      }
    }
  }

  return (
    <AuthLayout
      eyebrow="Password reset"
      title="Choose a new password."
      subtitle="Reset tokens work once and expire quickly."
      footer={
        <>
          Need a new link? <Link to="/forgot-password">Request another</Link>
        </>
      }
    >
      {done ? (
        <>
          <p className={styles.success}>{done}</p>
          <Link to="/login">Log in with your new password</Link>
        </>
      ) : (
        <form className={styles.form} onSubmit={handleSubmit(submit)} noValidate>
          {serverError ? <p className={styles.serverError}>{serverError}</p> : null}
          <TextField
            label="Reset token"
            hint="Paste the token from the reset link or the API console."
            error={errors.token?.message}
            {...register("token")}
          />
          <TextField
            label="New password"
            type="password"
            autoComplete="new-password"
            error={errors.password?.message}
            {...register("password")}
          />
          <TextField
            label="Confirm new password"
            type="password"
            autoComplete="new-password"
            error={errors.confirm_password?.message}
            {...register("confirm_password")}
          />
          <div className={styles.actions}>
            <Button type="submit" large full loading={isSubmitting}>
              Reset password
            </Button>
          </div>
        </form>
      )}
    </AuthLayout>
  );
}
