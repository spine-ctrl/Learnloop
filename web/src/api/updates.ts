import { z } from "zod";

import { apiGet, apiPost } from "./client";

export const updateSchema = z.object({
  type: z.string(),
  title: z.string(),
  date: z.string(),
  resource_id: z.string().nullable(),
  resource_title: z.string().nullable(),
  note: z.string().nullable(),
  body: z.string().nullable(),
  announcement_id: z.string().nullable(),
  level: z.number().nullable(),
});

export type Update = z.infer<typeof updateSchema>;

export type UpdateFilter =
  | "all"
  | "announcement"
  | "review"
  | "moderation"
  | "milestone";

export const UPDATE_FILTERS: Array<{ id: UpdateFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "announcement", label: "Announcements" },
  { id: "review", label: "Reviews" },
  { id: "moderation", label: "Moderation" },
  { id: "milestone", label: "Milestones" },
];

const updatesPageSchema = z.object({
  data: z.array(updateSchema),
  meta: z.object({
    page: z.number(),
    page_size: z.number(),
    total: z.number(),
    total_pages: z.number(),
  }),
});

export type UpdatesPage = z.infer<typeof updatesPageSchema>;

export function getUpdates(
  filter: UpdateFilter,
  page: number,
  pageSize = 8,
  signal?: AbortSignal,
): Promise<UpdatesPage> {
  const type = filter === "all" ? "" : `&type=${encodeURIComponent(filter)}`;
  return apiGet<unknown>(
    `/me/updates?page=${page}&page_size=${pageSize}${type}`,
    signal,
  ).then((body) => updatesPageSchema.parse(body));
}

const countSchema = z.object({ data: z.object({ count: z.number() }) });

export function getUpdateCount(signal?: AbortSignal): Promise<number> {
  return apiGet<unknown>("/me/updates/count", signal).then(
    (body) => countSchema.parse(body).data.count,
  );
}

export function markUpdatesSeen(): Promise<number> {
  return apiPost<unknown>("/me/updates/seen").then(
    (body) => countSchema.parse(body).data.count,
  );
}
