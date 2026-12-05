import { z } from "zod";

import { apiGet } from "./client";

export const resourceSchema = z.object({
  id: z.string(),
  owner_id: z.string(),
  owner_display_name: z.string().nullable(),
  category: z.object({
    id: z.string(),
    name: z.string(),
    slug: z.string(),
    tint: z.string(),
  }),
  title: z.string(),
  description: z.string().nullable(),
  grade: z.number().nullable(),
  academic_level: z.string().nullable(),
  language: z.string().nullable(),
  board: z.string().nullable(),
  locality: z.string().nullable(),
  kind: z.string(),
  file_type: z.string().nullable(),
  original_filename: z.string().nullable(),
  size_bytes: z.number().nullable(),
  status: z.string(),
  review_note: z.string().nullable(),
  view_count: z.number(),
  download_count: z.number(),
  average_rating: z.number(),
  comment_count: z.number(),
  created_at: z.string(),
  published_at: z.string().nullable(),
  link_url: z.string().nullable(),
  preview_available: z.boolean(),
  warnings: z.array(z.string()),
  tags: z.array(z.string()),
});

export type Resource = z.infer<typeof resourceSchema>;

export interface PageMeta {
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
}

const resourceListSchema = z.object({
  data: z.array(resourceSchema),
  meta: z.object({
    page: z.number(),
    page_size: z.number(),
    total: z.number(),
    total_pages: z.number(),
  }),
});

export function getMyUploads(limit = 5, signal?: AbortSignal): Promise<Resource[]> {
  return apiGet<unknown>(`/me/uploads?page=1&page_size=${limit}`, signal).then(
    (body) => resourceListSchema.parse(body).data,
  );
}

export function getRecentResources(limit = 4, signal?: AbortSignal): Promise<Resource[]> {
  return apiGet<unknown>(`/resources/recent?limit=${limit}`, signal).then(
    (body) => resourceListSchema.parse(body).data,
  );
}
