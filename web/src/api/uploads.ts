import { z } from "zod";

import { apiDelete, apiGet, apiPatch, apiPost, apiUpload } from "./client";
import { resourceSchema, type PageMeta, type Resource } from "./resources";
import { getSearchResults } from "./search";

export const UPLOAD_STATUSES = [
  ["all", "All"],
  ["published", "Published"],
  ["pending", "Pending review"],
  ["needs_changes", "Needs changes"],
  ["rejected", "Rejected"],
  ["hidden", "Hidden"],
] as const;

export type UploadStatusTab = (typeof UPLOAD_STATUSES)[number][0];

export interface UploadFields {
  title: string;
  description: string;
  category_id: string;
  grade: number;
  language: string;
  board: string;
  locality: string;
  tags: string[];
}

export type UploadSource =
  | { kind: "file"; file: File }
  | { kind: "link"; external_url: string };

const uploadListSchema = z.object({
  data: z.array(resourceSchema),
  meta: z.object({
    page: z.number(),
    page_size: z.number(),
    total: z.number(),
    total_pages: z.number(),
  }),
});

export function getUploadsPage(
  status: UploadStatusTab,
  page: number,
  pageSize = 12,
  signal?: AbortSignal,
): Promise<{ items: Resource[]; meta: PageMeta }> {
  const params = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
  });
  if (status !== "all") {
    params.set("status", status);
  }
  return apiGet<unknown>(`/me/uploads?${params.toString()}`, signal).then((body) => {
    const parsed = uploadListSchema.parse(body);
    return { items: parsed.data, meta: parsed.meta };
  });
}

function appendFields(form: FormData, fields: UploadFields): void {
  form.set("title", fields.title.trim());
  form.set("description", fields.description.trim());
  form.set("category_id", fields.category_id);
  form.set("grade", String(fields.grade));
  form.set("language", fields.language.trim());
  form.set("board", fields.board.trim());
  form.set("locality", fields.locality.trim());
  for (const tag of fields.tags) {
    form.append("tags", tag);
  }
}

export function createUpload(
  fields: UploadFields,
  source: UploadSource,
): Promise<Resource> {
  if (source.kind === "link") {
    return apiPost<unknown>("/resources", {
      ...fields,
      external_url: source.external_url.trim(),
    }).then((body) => z.object({ data: resourceSchema }).parse(body).data);
  }
  const form = new FormData();
  appendFields(form, fields);
  form.set("file", source.file, source.file.name);
  return apiUpload<unknown>("POST", "/resources", form).then(
    (body) => z.object({ data: resourceSchema }).parse(body).data,
  );
}

export function updateUpload(
  id: string,
  fields: UploadFields,
  source?: UploadSource,
): Promise<Resource> {
  if (source?.kind === "link") {
    return apiPatch<unknown>(`/resources/${id}`, {
      ...fields,
      external_url: source.external_url.trim(),
    }).then((body) => z.object({ data: resourceSchema }).parse(body).data);
  }
  const form = new FormData();
  appendFields(form, fields);
  if (source?.kind === "file") {
    form.set("file", source.file, source.file.name);
  }
  return apiUpload<unknown>("PATCH", `/resources/${id}`, form).then(
    (body) => z.object({ data: resourceSchema }).parse(body).data,
  );
}

export function deleteUpload(id: string): Promise<void> {
  return apiDelete<unknown>(`/resources/${id}`).then(() => undefined);
}

export function findSimilarTitles(
  title: string,
  signal?: AbortSignal,
): Promise<Resource[]> {
  if (title.trim().length < 3) {
    return Promise.resolve([]);
  }
  return getSearchResults(
    {
      q: title.trim(),
      category: "",
      grade: "",
      level: "",
      language: "",
      tag: "",
      fileTypes: [],
      minRating: "",
      sort: "relevance",
      page: 1,
      pageSize: 5,
    },
    signal,
  ).then((result) => result.items);
}

export function titleLooksSimilar(a: string, b: string): boolean {
  const left = normalizeTitle(a);
  const right = normalizeTitle(b);
  if (!left || !right) {
    return false;
  }
  if (left === right) {
    return true;
  }
  const leftWords = new Set(left.split(" "));
  const rightWords = new Set(right.split(" "));
  const shared = [...leftWords].filter((word) => rightWords.has(word)).length;
  const smaller = Math.min(leftWords.size, rightWords.size);
  return smaller > 0 && shared / smaller >= 0.8;
}

function normalizeTitle(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
