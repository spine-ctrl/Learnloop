import { z } from "zod";

import { apiGet } from "./client";
import { resourceSchema, type PageMeta, type Resource } from "./resources";

export const publicProfileSchema = z.object({
  id: z.string(),
  display_name: z.string(),
  bio: z.string().nullable(),
  grade: z.number().nullable(),
  avatar_tint: z.string(),
  main_subject: z.string().nullable(),
  published_count: z.number(),
  joined_at: z.string(),
});

export type PublicProfile = z.infer<typeof publicProfileSchema>;

const profileResponseSchema = z.object({ data: publicProfileSchema });

const resourcesResponseSchema = z.object({
  data: z.array(resourceSchema),
  meta: z.object({
    page: z.number(),
    page_size: z.number(),
    total: z.number(),
    total_pages: z.number(),
  }),
});

export function getPublicProfile(
  userId: string,
  signal?: AbortSignal,
): Promise<PublicProfile> {
  return apiGet<unknown>(`/users/${userId}`, signal).then(
    (body) => profileResponseSchema.parse(body).data,
  );
}

export function getUserResources(
  userId: string,
  page: number,
  pageSize = 6,
  signal?: AbortSignal,
): Promise<{ items: Resource[]; meta: PageMeta }> {
  return apiGet<unknown>(
    `/users/${userId}/resources?page=${page}&page_size=${pageSize}`,
    signal,
  ).then((body) => {
    const parsed = resourcesResponseSchema.parse(body);
    return { items: parsed.data, meta: parsed.meta };
  });
}
