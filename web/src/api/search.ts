import { z } from "zod";

import { apiGet } from "./client";
import { resourceSchema, type PageMeta, type Resource } from "./resources";

export interface SearchFilters {
  q: string;
  category: string;
  grade: string;
  level: string;
  language: string;
  tag: string;
  fileTypes: string[];
  minRating: string;
  sort: string;
  page: number;
  pageSize?: number;
}

export interface SearchResult {
  items: Resource[];
  meta: PageMeta;
}

const searchListSchema = z.object({
  data: z.array(resourceSchema),
  meta: z.object({
    page: z.number(),
    page_size: z.number(),
    total: z.number(),
    total_pages: z.number(),
  }),
});

const FILTER_KEYS: Array<[keyof SearchFilters, string]> = [
  ["q", "q"],
  ["category", "category"],
  ["grade", "grade"],
  ["level", "level"],
  ["language", "language"],
  ["tag", "tag"],
  ["minRating", "min_rating"],
  ["sort", "sort"],
];

export function searchQuery(filters: SearchFilters): string {
  const params = new URLSearchParams();
  for (const [key, name] of FILTER_KEYS) {
    const value = String(filters[key] ?? "").trim();
    if (value) {
      params.set(name, value);
    }
  }
  for (const fileType of filters.fileTypes) {
    if (fileType) {
      params.append("file_type", fileType);
    }
  }
  params.set("page", String(Math.max(1, filters.page)));
  params.set("page_size", String(filters.pageSize ?? 20));
  return params.toString();
}

export function getSearchResults(
  filters: SearchFilters,
  signal?: AbortSignal,
): Promise<SearchResult> {
  return apiGet<unknown>(`/resources?${searchQuery(filters)}`, signal).then((body) => {
    const parsed = searchListSchema.parse(body);
    return { items: parsed.data, meta: parsed.meta };
  });
}
