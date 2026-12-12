import { z } from "zod";

import { apiDelete, apiGet, apiPost } from "./client";

export const sessionSchema = z.object({
  id: z.string(),
  client_type: z.string(),
  user_agent: z.string().nullable(),
  created_at: z.string(),
  last_used_at: z.string().nullable(),
  expires_at: z.string(),
  current: z.boolean(),
});

export type AccountSession = z.infer<typeof sessionSchema>;

const sessionListSchema = z.object({ data: z.array(sessionSchema) });

export function getSessions(signal?: AbortSignal): Promise<AccountSession[]> {
  return apiGet<unknown>("/auth/sessions", signal).then(
    (body) => sessionListSchema.parse(body).data,
  );
}

export function revokeSession(sessionId: string): Promise<void> {
  return apiDelete<unknown>(`/auth/sessions/${sessionId}`).then(() => undefined);
}

export function revokeOtherSessions(): Promise<void> {
  return apiPost<unknown>("/auth/sessions/revoke-all").then(() => undefined);
}

export function changePassword(input: {
  current_password: string;
  new_password: string;
}): Promise<void> {
  return apiPost<unknown>("/auth/password/change", input).then(() => undefined);
}

export function exportAccountData(): Promise<unknown> {
  return apiGet<unknown>("/auth/export");
}

export function deleteAccount(): Promise<void> {
  return apiDelete<unknown>("/auth/account").then(() => undefined);
}
