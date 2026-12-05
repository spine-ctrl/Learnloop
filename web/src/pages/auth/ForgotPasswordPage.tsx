import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { useState } from "react";
import { z } from "zod";

import { forgotPassword } from "../../api/auth";
import { ApiError } from "../../api/client";
import { Button } from "../../components/ui/Button";
import { TextField } from "../../components/ui/Field";
import { AuthLayout } from "./AuthLayout";
import styles from "./forms.module.css";

const schema = z.object({
  email: z.string().email("Enter a valid email address."),
});

type Values = z.infer<typeof schema>;

export function ForgotPasswordPage() {
  const [serverError, setServerError] = useState("");
  const [sent, setSent] = useState("");
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ defaultValues: { email: "" } });

  async function submit(values: Values) {
    setServerError("");
    const parsed = schema.safeParse(values);
    if (!parsed.success) {
      setError("email", { message: parsed.error.issues[0]?.message });
      return;
    }
    try {
      const message = await forgotPassword(parsed.data.email);
      setSent(message);
    } catch (error) {
      if (error instanceof ApiError) {
        setServerError(error.message);
      } else {
        setServerError("Could not send the reset link. Try again.");
      }
    }
  }

  return (
    <AuthLayout
      eyebrow="Password help"
      title="Reset your password."
      subtitle="Enter your email and we will send a one-use reset link if the account exists."
      footer={
        <>
          Remembered it? <Link to="/login">Back to log in</Link>
        </>
      }
    >
      {sent ? (
        <>
          <p className={styles.success}>{sent}</p>
          <p className={styles.muted}>
            In local development the reset token is printed in the API console.
          </p>
          <Link to="/reset-password">I have a reset token</Link>
        </>
      ) : (
        <form className={styles.form} onSubmit={handleSubmit(submit)} noValidate>
          {serverError ? <p className={styles.serverError}>{serverError}</p> : null}
          <TextField
            label="Email"
            type="email"
            autoComplete="email"
            error={errors.email?.message}
            {...register("email")}
          />
          <div className={styles.actions}>
            <Button type="submit" large full loading={isSubmitting}>
              Send reset link
            </Button>
          </div>
        </form>
      )}
    </AuthLayout>
  );
}
