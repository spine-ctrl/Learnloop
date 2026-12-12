export interface ExploreFilters {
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
  view: "grid" | "list";
}

export const SORT_OPTIONS = [
  ["relevance", "Best match"],
  ["newest", "Newest"],
  ["most_viewed", "Most viewed"],
  ["most_downloaded", "Most downloaded"],
  ["top_rated", "Top rated"],
] as const;

export const LANGUAGE_OPTIONS = [
  "English",
  "Hindi",
  "Bengali",
  "Marathi",
  "Tamil",
  "Telugu",
  "Gujarati",
  "Urdu",
  "Other",
];

export const EMPTY_FILTERS: ExploreFilters = {
  q: "",
  category: "",
  grade: "",
  level: "",
  language: "",
  tag: "",
  fileTypes: [],
  minRating: "",
  sort: "newest",
  page: 1,
  view: "grid",
};

export function filtersFromParams(params: URLSearchParams): ExploreFilters {
  const view = params.get("view") === "list" ? "list" : "grid";
  return {
    q: params.get("q") ?? "",
    category: params.get("category") ?? "",
    grade: params.get("grade") ?? "",
    level: params.get("level") ?? "",
    language: params.get("language") ?? "",
    tag: params.get("tag") ?? "",
    fileTypes: params.getAll("file_type"),
    minRating: params.get("min_rating") ?? "",
    sort: params.get("sort") ?? "newest",
    page: Math.max(1, Number(params.get("page") ?? 1) || 1),
    view,
  };
}

export function paramsFromFilters(filters: ExploreFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.q.trim()) {
    params.set("q", filters.q.trim());
  }
  if (filters.category) {
    params.set("category", filters.category);
  }
  if (filters.grade) {
    params.set("grade", filters.grade);
  }
  if (filters.level) {
    params.set("level", filters.level);
  }
  if (filters.language) {
    params.set("language", filters.language);
  }
  if (filters.tag) {
    params.set("tag", filters.tag);
  }
  for (const fileType of filters.fileTypes) {
    params.append("file_type", fileType);
  }
  if (filters.minRating) {
    params.set("min_rating", filters.minRating);
  }
  if (filters.sort !== "newest") {
    params.set("sort", filters.sort);
  }
  if (filters.page > 1) {
    params.set("page", String(filters.page));
  }
  if (filters.view === "list") {
    params.set("view", "list");
  }
  return params;
}

export interface ActiveFilterChip {
  key: string;
  label: string;
  value?: string;
}

export function activeFilterChips(
  filters: ExploreFilters,
  categoryNames: Record<string, string>,
  levelNames: Record<string, string>,
): ActiveFilterChip[] {
  const chips: ActiveFilterChip[] = [];
  if (filters.q.trim()) {
    chips.push({ key: "q", label: `Search: ${filters.q.trim()}` });
  }
  if (filters.category) {
    chips.push({
      key: "category",
      label: categoryNames[filters.category] ?? filters.category,
    });
  }
  if (filters.grade) {
    chips.push({ key: "grade", label: `Grade ${filters.grade}` });
  }
  if (filters.level) {
    chips.push({
      key: "level",
      label: levelNames[filters.level] ?? filters.level,
    });
  }
  if (filters.language) {
    chips.push({ key: "language", label: filters.language });
  }
  if (filters.tag) {
    chips.push({ key: "tag", label: `#${filters.tag}` });
  }
  for (const fileType of filters.fileTypes) {
    chips.push({
      key: "file_type",
      value: fileType,
      label: fileType.toUpperCase(),
    });
  }
  if (filters.minRating) {
    chips.push({ key: "min_rating", label: `${filters.minRating}+ stars` });
  }
  return chips;
}

export function fileTypeName(value: string): string {
  const names: Record<string, string> = {
    pdf: "PDF",
    docx: "Word",
    pptx: "Slides",
    jpg: "JPG",
    png: "PNG",
    txt: "Text",
    video: "Video",
  };
  return names[value] ?? value.toUpperCase();
}
