import { z } from "zod";

import { apiDelete, apiGet, apiPatch, apiPost, apiPut } from "./client";

export type CollectionVisibility = "private" | "public";

const metaSchema = z.object({
  page: z.number(),
  page_size: z.number(),
  total: z.number(),
  total_pages: z.number(),
});

export const savedItemSchema = z.object({
  id: z.string(),
  title: z.string(),
  kind: z.string(),
  file_type: z.string().nullable(),
  tint: z.string(),
  saved_at: z.string(),
  study_status: z.string(),
  availability: z.string(),
});

export type SavedItem = z.infer<typeof savedItemSchema>;

export const libraryStatsSchema = z.object({
  saved: z.number(),
  studied: z.number(),
  to_study: z.number(),
});

export type LibraryStats = z.infer<typeof libraryStatsSchema>;

export const collectionSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  visibility: z.string(),
  created_at: z.string(),
  updated_at: z.string(),
  item_count: z.number(),
  studied_count: z.number(),
});

export type CollectionSummary = z.infer<typeof collectionSummarySchema>;

export const collectionItemSchema = z.object({
  resource_id: z.string(),
  title: z.string(),
  kind: z.string(),
  file_type: z.string().nullable(),
  tint: z.string(),
  position: z.number(),
  added_at: z.string(),
  study_status: z.string(),
  availability: z.string(),
});

export type CollectionItem = z.infer<typeof collectionItemSchema>;

export const collectionDetailSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  visibility: z.string(),
  share_url: z.string().nullable(),
  progress: z.object({ total: z.number(), studied: z.number() }),
  items: z.array(collectionItemSchema),
});

export type CollectionDetail = z.infer<typeof collectionDetailSchema>;

export const publicCollectionSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  owner_display_name: z.string(),
  progress: z.object({ total: z.number() }),
  items: z.array(
    collectionItemSchema.pick({
      resource_id: true,
      title: true,
      kind: true,
      file_type: true,
      tint: true,
      availability: true,
    }),
  ),
});

export type PublicCollection = z.infer<typeof publicCollectionSchema>;

const savedListSchema = z.object({
  data: z.array(savedItemSchema),
  meta: metaSchema,
});

const collectionListSchema = z.object({
  data: z.array(collectionSummarySchema),
  meta: metaSchema,
});

export function getSavedItems(
  page: number,
  pageSize = 20,
  studyStatus?: "studied" | "not_studied",
  signal?: AbortSignal,
): Promise<{ items: SavedItem[]; meta: z.infer<typeof metaSchema> }> {
  const params = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
  });
  if (studyStatus) {
    params.set("study_status", studyStatus);
  }
  return apiGet<unknown>(`/me/saved?${params.toString()}`, signal).then((body) => {
    const parsed = savedListSchema.parse(body);
    return { items: parsed.data, meta: parsed.meta };
  });
}

export function getLibraryStats(signal?: AbortSignal): Promise<LibraryStats> {
  return apiGet<unknown>("/me/library/stats", signal).then(
    (body) => z.object({ data: libraryStatsSchema }).parse(body).data,
  );
}

export function unsaveResource(id: string): Promise<void> {
  return apiDelete<unknown>(`/me/saved/${id}`).then(() => undefined);
}

export function getCollections(
  page: number,
  pageSize = 20,
  signal?: AbortSignal,
): Promise<{ items: CollectionSummary[]; meta: z.infer<typeof metaSchema> }> {
  const params = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
  });
  return apiGet<unknown>(`/me/collections?${params.toString()}`, signal).then((body) => {
    const parsed = collectionListSchema.parse(body);
    return { items: parsed.data, meta: parsed.meta };
  });
}

export interface CollectionInput {
  name: string;
  description: string;
  visibility: CollectionVisibility;
}

export function createCollection(input: CollectionInput): Promise<CollectionSummary> {
  return apiPost<unknown>("/me/collections", {
    name: input.name.trim(),
    description: input.description.trim() || null,
    visibility: input.visibility,
  }).then((body) => z.object({ data: collectionSummarySchema }).parse(body).data);
}

export function getCollection(
  id: string,
  signal?: AbortSignal,
): Promise<CollectionDetail> {
  return apiGet<unknown>(`/me/collections/${id}`, signal).then(
    (body) => z.object({ data: collectionDetailSchema }).parse(body).data,
  );
}

export function updateCollection(
  id: string,
  input: Partial<CollectionInput>,
): Promise<CollectionDetail> {
  return apiPatch<unknown>(`/me/collections/${id}`, {
    ...input,
    name: input.name?.trim(),
    description:
      input.description === undefined ? undefined : input.description.trim() || null,
  }).then((body) => z.object({ data: collectionDetailSchema }).parse(body).data);
}

export function deleteCollection(id: string): Promise<void> {
  return apiDelete<unknown>(`/me/collections/${id}`).then(() => undefined);
}

export function addCollectionItem(collectionId: string, resourceId: string): Promise<void> {
  return apiPut<unknown>(
    `/me/collections/${collectionId}/items/${resourceId}`,
  ).then(() => undefined);
}

export function removeCollectionItem(
  collectionId: string,
  resourceId: string,
): Promise<void> {
  return apiDelete<unknown>(
    `/me/collections/${collectionId}/items/${resourceId}`,
  ).then(() => undefined);
}

export function reorderCollection(
  collectionId: string,
  resourceIds: string[],
): Promise<void> {
  return apiPut<unknown>(`/me/collections/${collectionId}/order`, {
    resource_ids: resourceIds,
  }).then(() => undefined);
}

export function shareCollection(
  id: string,
): Promise<{ visibility: string; share_url: string | null }> {
  return apiPost<unknown>(`/me/collections/${id}/share`).then(
    (body) =>
      z
        .object({
          data: z.object({
            visibility: z.string(),
            share_url: z.string().nullable(),
          }),
        })
        .parse(body).data,
  );
}

export function unshareCollection(id: string): Promise<void> {
  return apiDelete<unknown>(`/me/collections/${id}/share`).then(() => undefined);
}

export function getSharedCollection(
  token: string,
  signal?: AbortSignal,
): Promise<PublicCollection> {
  return apiGet<unknown>(`/collections/share/${token}`, signal).then(
    (body) => z.object({ data: publicCollectionSchema }).parse(body).data,
  );
}
