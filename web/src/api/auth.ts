import { z } from "zod";

import { apiGet, apiPatch, apiPost, apiPut, resetCsrfToken } from "./client";

export const categoryBriefSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  tint: z.string(),
});

export const meSchema = z.object({
  data: z.object({
    user: z.object({
      id: z.string(),
      email: z.string(),
      role: z.enum(["student", "moderator", "admin"]),
      status: z.string(),
      email_verified_at: z.string().nullable(),
      created_at: z.string(),
    }),
    profile: z.object({
      display_name: z.string(),
      bio: z.string().nullable(),
      grade: z.number().nullable(),
      language: z.string().nullable(),
      board: z.string().nullable(),
      locality: z.string().nullable(),
      school: z.string().nullable(),
      avatar_tint: z.string(),
    }),
    subjects: z.array(categoryBriefSchema),
    onboarding_complete: z.boolean(),
  }),
});

export type Me = z.infer<typeof meSchema>["data"];
export type CategoryBrief = z.infer<typeof categoryBriefSchema>;

export const messageSchema = z.object({ data: z.object({ message: z.string() }) });

export function getMe(signal?: AbortSignal): Promise<Me> {
  return apiGet<unknown>("/auth/me", signal).then((body) => meSchema.parse(body).data);
}

export function registerAccount(input: {
  email: string;
  password: string;
  display_name: string;
}): Promise<string> {
  return apiPost<unknown>("/auth/register", input).then(
    (body) => messageSchema.parse(body).data.message,
  );
}

export async function loginAccount(input: {
  email: string;
  password: string;
}): Promise<void> {
  await apiPost("/auth/login", input);
  resetCsrfToken();
}

export async function logoutAccount(): Promise<void> {
  await apiPost("/auth/logout");
  resetCsrfToken();
}

export function verifyEmail(token: string): Promise<string> {
  return apiPost<unknown>("/auth/email/verify", { token }).then(
    (body) => messageSchema.parse(body).data.message,
  );
}

export function resendVerification(): Promise<string> {
  return apiPost<unknown>("/auth/email/resend").then(
    (body) => messageSchema.parse(body).data.message,
  );
}

export function forgotPassword(email: string): Promise<string> {
  return apiPost<unknown>("/auth/password/forgot", { email }).then(
    (body) => messageSchema.parse(body).data.message,
  );
}

export function resetPassword(token: string, password: string): Promise<string> {
  return apiPost<unknown>("/auth/password/reset", { token, password }).then(
    (body) => messageSchema.parse(body).data.message,
  );
}

export interface ProfileInput {
  display_name?: string;
  bio?: string | null;
  grade?: number | null;
  language?: string | null;
  board?: string | null;
  locality?: string | null;
  school?: string | null;
  avatar_tint?: string;
}

export function updateProfile(input: ProfileInput): Promise<string> {
  return apiPatch<unknown>("/auth/me", input).then(
    (body) => messageSchema.parse(body).data.message,
  );
}

export function saveSubjects(categoryIds: string[]): Promise<string> {
  return apiPut<unknown>("/auth/me/subjects", { category_ids: categoryIds }).then(
    (body) => messageSchema.parse(body).data.message,
  );
}
