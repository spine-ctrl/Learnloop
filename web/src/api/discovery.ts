import { z } from "zod";

import { apiGet } from "./client";

export const categorySchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  description: z.string().nullable(),
  icon: z.string().nullable(),
  tint: z.string(),
  sort_order: z.number(),
  active: z.boolean(),
  published_count: z.number(),
});

export type Category = z.infer<typeof categorySchema>;

const categoryListSchema = z.object({
  data: z.array(categorySchema),
  meta: z.object({
    page: z.number(),
    page_size: z.number(),
    total: z.number(),
    total_pages: z.number(),
  }),
});

export function getCategories(active?: boolean, signal?: AbortSignal): Promise<Category[]> {
  const query = active === undefined ? "" : `?active=${active ? "true" : "false"}`;
  return apiGet<unknown>(`/categories${query}`, signal).then(
    (body) => categoryListSchema.parse(body).data,
  );
}

export const discoveryMetaSchema = z.object({
  data: z.object({
    max_upload_bytes: z.number(),
    file_types: z.array(z.string()),
    video_hosts: z.array(z.string()),
    grades: z.array(z.number()),
    levels: z.record(z.string(), z.string()),
    categories: z.array(
      z.object({
        id: z.string(),
        name: z.string(),
        slug: z.string(),
        tint: z.string(),
      }),
    ),
    capabilities: z.record(z.string(), z.unknown()),
  }),
});

export type DiscoveryMeta = z.infer<typeof discoveryMetaSchema>["data"];

export function getDiscoveryMeta(signal?: AbortSignal): Promise<DiscoveryMeta> {
  return apiGet<unknown>("/meta", signal).then((body) => discoveryMetaSchema.parse(body).data);
}
