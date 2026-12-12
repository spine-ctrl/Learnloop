import { z } from "zod";

import { apiGet, apiPatch, apiPost } from "./client";
import type { PageMeta } from "./resources";

const dayCountSchema = z.object({
  date: z.string(),
  views: z.number().optional(),
  downloads: z.number().optional(),
});

const overviewSchema = z.object({
  totals: z.object({
    pending_reviews: z.number(),
    open_reports: z.number(),
    published_resources: z.number(),
    contributors: z.number(),
  }),
  views_over_time: z.array(dayCountSchema),
  downloads_over_time: z.array(dayCountSchema),
  top_resources: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      views: z.number(),
      downloads: z.number(),
    }),
  ),
  top_searches: z.array(z.object({ query: z.string(), searches: z.number() })),
  no_result_searches: z.array(
    z.object({ query: z.string(), searches: z.number() }),
  ),
  active_contributors: z.array(
    z.object({
      user_id: z.string(),
      display_name: z.string(),
      shared: z.number(),
      views: z.number(),
    }),
  ),
});

export type AdminOverview = z.infer<typeof overviewSchema>;

export function getAdminOverview(signal?: AbortSignal): Promise<AdminOverview> {
  return apiGet<unknown>("/admin/overview", signal).then(
    (body) => z.object({ data: overviewSchema }).parse(body).data,
  );
}

export const QUEUE_STATUSES = [
  ["all", "All"],
  ["pending", "Pending"],
  ["needs_changes", "Needs changes"],
  ["rejected", "Rejected"],
  ["hidden", "Hidden"],
] as const;

export type QueueStatusTab = (typeof QUEUE_STATUSES)[number][0];

const queueItemSchema = z.object({
  id: z.string(),
  title: z.string(),
  owner_id: z.string(),
  owner_display_name: z.string(),
  status: z.string(),
  review_note: z.string().nullable(),
  created_at: z.string(),
  published_at: z.string().nullable(),
});

export type QueueItem = z.infer<typeof queueItemSchema>;

const queueSchema = z.object({
  data: z.array(queueItemSchema),
  meta: z.object({
    page: z.number(),
    page_size: z.number(),
    total: z.number(),
    total_pages: z.number(),
  }),
});

export interface QueuePage {
  items: QueueItem[];
  meta: PageMeta;
}

export function getModerationQueue(
  status: QueueStatusTab,
  page: number,
  pageSize = 8,
  signal?: AbortSignal,
): Promise<QueuePage> {
  const params = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
  });
  if (status !== "all") {
    params.set("status", status);
  }
  return apiGet<unknown>(
    `/admin/moderation?${params.toString()}`,
    signal,
  ).then((body) => {
    const parsed = queueSchema.parse(body);
    return { items: parsed.data, meta: parsed.meta };
  });
}

export function approveResource(id: string): Promise<void> {
  return apiPost<unknown>(`/admin/resources/${id}/approve`).then(() => undefined);
}

export function rejectResource(
  id: string,
  reason: string,
  note: string,
): Promise<void> {
  return apiPost<unknown>(`/admin/resources/${id}/reject`, {
    reason: reason || undefined,
    note,
  }).then(() => undefined);
}

export function requestResourceChanges(id: string, note: string): Promise<void> {
  return apiPost<unknown>(`/admin/resources/${id}/request-changes`, {
    note,
  }).then(() => undefined);
}

export const REPORT_FILTERS = [
  ["open", "Open"],
  ["reviewing", "Reviewing"],
  ["resolved", "Resolved"],
  ["dismissed", "Dismissed"],
  ["all", "All"],
] as const;

export type ReportStatusTab = (typeof REPORT_FILTERS)[number][0];

const reportSchema = z.object({
  id: z.string(),
  resource_id: z.string(),
  resource_title: z.string(),
  reporter_id: z.string(),
  reporter_display_name: z.string(),
  reason: z.string(),
  details: z.string().nullable(),
  status: z.string(),
  created_at: z.string(),
  resolved_by: z.string().nullable(),
  resolved_by_display_name: z.string().nullable(),
  resolved_at: z.string().nullable(),
  resolution_note: z.string().nullable(),
});

export type AdminReport = z.infer<typeof reportSchema>;

const reportListSchema = z.object({
  data: z.array(reportSchema),
  meta: z.object({
    page: z.number(),
    page_size: z.number(),
    total: z.number(),
    total_pages: z.number(),
  }),
});

export interface ReportPage {
  items: AdminReport[];
  meta: PageMeta;
}

export function getReports(
  status: ReportStatusTab,
  page: number,
  pageSize = 8,
  signal?: AbortSignal,
): Promise<ReportPage> {
  const params = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
  });
  if (status !== "all") {
    params.set("status", status);
  }
  return apiGet<unknown>(`/admin/reports?${params.toString()}`, signal).then(
    (body) => {
      const parsed = reportListSchema.parse(body);
      return { items: parsed.data, meta: parsed.meta };
    },
  );
}

export function decideReport(
  id: string,
  status: "resolved" | "dismissed",
  note: string,
): Promise<AdminReport> {
  return apiPatch<unknown>(`/admin/reports/${id}`, {
    status,
    note: note.trim() || undefined,
  }).then((body) => z.object({ data: reportSchema }).parse(body).data);
}

export function hideResource(id: string, reason: string): Promise<void> {
  return apiPost<unknown>(`/admin/resources/${id}/hide`, { reason }).then(
    () => undefined,
  );
}

export function removeResource(id: string, reason: string): Promise<void> {
  return apiPost<unknown>(`/admin/resources/${id}/remove`, { reason }).then(
    () => undefined,
  );
}

const auditItemSchema = z.object({
  id: z.string(),
  action: z.string(),
  notes: z.string().nullable(),
  created_at: z.string(),
  moderator_id: z.string().nullable(),
  moderator_display_name: z.string().nullable(),
  resource_id: z.string().nullable(),
  report_id: z.string().nullable(),
  comment_id: z.string().nullable(),
});

export type AuditItem = z.infer<typeof auditItemSchema>;

export function getRecentAudit(
  pageSize = 6,
  signal?: AbortSignal,
): Promise<AuditItem[]> {
  return apiGet<unknown>(
    `/admin/audit?page=1&page_size=${pageSize}`,
    signal,
  ).then((body) => z.object({ data: z.array(auditItemSchema) }).parse(body).data);
}
