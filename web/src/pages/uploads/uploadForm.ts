import type { DiscoveryMeta } from "../../api/discovery";
import type { UploadFields, UploadSource } from "../../api/uploads";

export interface UploadValues {
  title: string;
  description: string;
  category_id: string;
  grade: number | null;
  language: string;
  board: string;
  locality: string;
  tagsText: string;
  kind: "file" | "link";
  file: File | null;
  external_url: string;
}

export type UploadErrors = Partial<
  Record<
    "title" | "description" | "category_id" | "grade" | "language" | "board" | "locality" | "tags" | "file" | "external_url",
    string
  >
>;

export const LANGUAGES = [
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

export const EMPTY_UPLOAD: UploadValues = {
  title: "",
  description: "",
  category_id: "",
  grade: null,
  language: "English",
  board: "",
  locality: "",
  tagsText: "",
  kind: "file",
  file: null,
  external_url: "",
};

export function parseTags(value: string): string[] {
  const tags: string[] = [];
  for (const part of value.split(",")) {
    const slug = part
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40);
    if (slug && !tags.includes(slug)) {
      tags.push(slug);
    }
  }
  return tags;
}

export function validateDetails(values: UploadValues): UploadErrors {
  const errors: UploadErrors = {};
  const title = values.title.trim();
  const description = values.description.trim();
  if (title.length < 3 || title.length > 140) {
    errors.title = "Use a title with 3 to 140 characters.";
  }
  if (description.length < 20 || description.length > 5000) {
    errors.description = "Describe the resource in 20 to 5,000 characters.";
  }
  if (!values.category_id) {
    errors.category_id = "Choose a subject.";
  }
  if (values.grade === null || values.grade < 1 || values.grade > 12) {
    errors.grade = "Choose a grade from 1 to 12.";
  }
  if (!values.language.trim() || values.language.trim().length > 40) {
    errors.language = "Choose a language.";
  }
  if (values.board.trim().length > 80) {
    errors.board = "Use at most 80 characters.";
  }
  if (values.locality.trim().length > 80) {
    errors.locality = "Use at most 80 characters.";
  }
  if (parseTags(values.tagsText).length > 8) {
    errors.tags = "Use at most 8 tags.";
  }
  return errors;
}

const ALIASES: Record<string, string> = { jpeg: "jpg" };

export function validateSource(
  values: UploadValues,
  meta: DiscoveryMeta,
): UploadErrors {
  const errors: UploadErrors = {};
  if (values.kind === "file") {
    if (!values.file) {
      errors.file = "Choose a file to upload.";
      return errors;
    }
    const name = values.file.name;
    const suffix = name.split(".").pop()?.toLowerCase() ?? "";
    const fileType = ALIASES[suffix] ?? suffix;
    const allowed = meta.file_types.filter((item) => item !== "video");
    if (!allowed.includes(fileType)) {
      errors.file = `Use one of these file types: ${allowed.join(", ")}.`;
    } else if (values.file.size > meta.max_upload_bytes) {
      errors.file = `Files must be ${formatLimit(meta.max_upload_bytes)} or smaller.`;
    } else if (values.file.size === 0) {
      errors.file = "That file is empty. Choose another one.";
    }
    return errors;
  }

  const url = values.external_url.trim();
  if (!url) {
    errors.external_url = "Paste a video link.";
    return errors;
  }
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") {
      errors.external_url = "Use an https link.";
    } else if (!meta.video_hosts.includes(parsed.hostname.toLowerCase())) {
      errors.external_url = `Use a link from ${meta.video_hosts.join(", ")}.`;
    }
  } catch {
    errors.external_url = "Enter a full video URL, including https://.";
  }
  return errors;
}

export function toFields(values: UploadValues): UploadFields {
  return {
    title: values.title.trim(),
    description: values.description.trim(),
    category_id: values.category_id,
    grade: values.grade ?? 1,
    language: values.language.trim(),
    board: values.board.trim(),
    locality: values.locality.trim(),
    tags: parseTags(values.tagsText),
  };
}

export function toSource(values: UploadValues): UploadSource | null {
  if (values.kind === "file") {
    return values.file ? { kind: "file", file: values.file } : null;
  }
  return values.external_url.trim()
    ? { kind: "link", external_url: values.external_url.trim() }
    : null;
}

export function formatLimit(bytes: number): string {
  return `${Math.round(bytes / (1024 * 1024))} MiB`;
}

export function statusLabel(status: string): string {
  if (status === "needs_changes") {
    return "Needs changes";
  }
  return status.charAt(0).toUpperCase() + status.slice(1);
}
