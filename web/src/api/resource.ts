import { z } from "zod";

import { apiDelete, apiGet, apiPost, apiPut } from "./client";
import { resourceSchema } from "./resources";

export const resourceDetailSchema = resourceSchema.extend({
  saved: z.boolean().optional().default(false),
  study_status: z.string().optional().default("not_studied"),
  my_rating: z.number().nullable().optional().default(null),
  share_url: z.string().nullable().optional(),
});

export type ResourceDetail = z.infer<typeof resourceDetailSchema>;

const detailResponse = z.object({ data: resourceDetailSchema });

export function getResource(id: string, signal?: AbortSignal): Promise<ResourceDetail> {
  return apiGet<unknown>(`/resources/${id}`, signal).then(
    (body) => detailResponse.parse(body).data,
  );
}

export function recordView(id: string): Promise<{ counted: boolean; view_count: number }> {
  return apiPost<unknown>(`/resources/${id}/view`).then((body) =>
    z
      .object({
        data: z.object({ counted: z.boolean(), view_count: z.number() }),
      })
      .parse(body).data,
  );
}

export const signedFileSchema = z.object({
  url: z.string(),
  filename: z.string(),
  expires_at: z.string(),
});

export type SignedFile = z.infer<typeof signedFileSchema>;

export function getPreview(id: string, signal?: AbortSignal): Promise<SignedFile> {
  return apiGet<unknown>(`/resources/${id}/preview`, signal).then(
    (body) => z.object({ data: signedFileSchema }).parse(body).data,
  );
}

export function getDownload(id: string): Promise<SignedFile> {
  return apiGet<unknown>(`/resources/${id}/download`).then(
    (body) => z.object({ data: signedFileSchema }).parse(body).data,
  );
}

export const reviewSchema = z.object({
  user_id: z.string(),
  display_name: z.string(),
  rating: z.number(),
  review: z.string().nullable(),
  created_at: z.string(),
});

export type Review = z.infer<typeof reviewSchema>;

const ratingSummarySchema = z.object({
  count: z.number(),
  average: z.number(),
  reviews: z.array(reviewSchema),
});

export interface RatingSummary {
  count: number;
  average: number;
  reviews: Review[];
  totalPages: number;
}

export function getRatings(
  id: string,
  page = 1,
  pageSize = 50,
  signal?: AbortSignal,
): Promise<RatingSummary> {
  return apiGet<unknown>(
    `/resources/${id}/ratings?page=${page}&page_size=${pageSize}`,
    signal,
  ).then((body) => {
    const parsed = z
      .object({
        data: ratingSummarySchema,
        meta: z.object({
          page: z.number(),
          page_size: z.number(),
          total: z.number(),
          total_pages: z.number(),
        }),
      })
      .parse(body);
    return { ...parsed.data, totalPages: parsed.meta.total_pages };
  });
}

const myRatingSchema = z.object({
  rating: z.number(),
  review: z.string().nullable(),
  average: z.number(),
  count: z.number(),
});

export function setRating(id: string, rating: number, review: string) {
  return apiPut<unknown>(`/resources/${id}/rating`, { rating, review }).then(
    (body) => z.object({ data: myRatingSchema }).parse(body).data,
  );
}

export function deleteRating(id: string): Promise<void> {
  return apiDelete<unknown>(`/resources/${id}/rating`).then(() => undefined);
}

export const commentSchema = z.object({
  id: z.string(),
  user_id: z.string(),
  display_name: z.string(),
  body: z.string(),
  created_at: z.string(),
  updated_at: z.string(),
});

export type ResourceComment = z.infer<typeof commentSchema>;

export function getComments(
  id: string,
  signal?: AbortSignal,
): Promise<ResourceComment[]> {
  return apiGet<unknown>(
    `/resources/${id}/comments?page=1&page_size=50`,
    signal,
  ).then((body) =>
    z
      .object({ data: z.array(commentSchema) })
      .parse(body)
      .data,
  );
}

export function addComment(id: string, body: string): Promise<ResourceComment> {
  return apiPost<unknown>(`/resources/${id}/comments`, { body }).then(
    (response) => z.object({ data: commentSchema }).parse(response).data,
  );
}

export const REPORT_REASONS = [
  ["broken_file", "Broken file"],
  ["copyright", "Copyright"],
  ["inappropriate", "Inappropriate"],
  ["spam", "Spam"],
  ["duplicate", "Duplicate"],
  ["other", "Something else"],
] as const;

export function reportResource(
  id: string,
  reason: string,
  details: string,
): Promise<void> {
  return apiPost<unknown>(`/resources/${id}/reports`, { reason, details }).then(
    () => undefined,
  );
}

export function saveResource(id: string): Promise<void> {
  return apiPut<unknown>(`/me/saved/${id}`).then(() => undefined);
}

export function unsaveResource(id: string): Promise<void> {
  return apiDelete<unknown>(`/me/saved/${id}`).then(() => undefined);
}

export function setStudyStatus(
  id: string,
  status: "studied" | "not_studied",
): Promise<{ status: string; studied_at: string | null }> {
  return apiPut<unknown>(`/me/saved/${id}/study-status`, { status }).then(
    (body) =>
      z
        .object({
          data: z.object({
            status: z.string(),
            studied_at: z.string().nullable(),
          }),
        })
        .parse(body).data,
  );
}
