export const me = {
  data: {
    user: {
      id: "viewer-1",
      email: "student@learnloop.test",
      role: "student",
      status: "active",
      email_verified_at: "2026-11-01T10:00:00",
      created_at: "2026-11-01T10:00:00",
    },
    profile: {
      display_name: "Priya Raman",
      bio: null,
      grade: 10,
      language: "English",
      board: "CBSE",
      locality: "Pune",
      school: null,
      avatar_tint: "mint",
    },
    subjects: [],
    onboarding_complete: true,
  },
};

const categories = [
  {
    id: "cat-science",
    name: "Science",
    slug: "science",
    description: null,
    icon: "flask",
    tint: "mint",
    sort_order: 1,
    active: true,
    published_count: 4,
  },
  {
    id: "cat-maths",
    name: "Mathematics",
    slug: "mathematics",
    description: null,
    icon: "math",
    tint: "sky",
    sort_order: 2,
    active: true,
    published_count: 3,
  },
];

export const categoryList = {
  data: categories,
  meta: { page: 1, page_size: 50, total: 2, total_pages: 1 },
};

export const meta = {
  data: {
    max_upload_bytes: 20971520,
    file_types: ["docx", "jpg", "pdf", "png", "pptx", "txt", "video"],
    video_hosts: ["youtube.com", "www.youtube.com", "youtu.be", "vimeo.com"],
    grades: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    levels: {
      primary: "Grades 1 to 5",
      middle: "Grades 6 to 8",
      secondary: "Grades 9 to 10",
      senior_secondary: "Grades 11 to 12",
    },
    categories: categories.map(({ id, name, slug, tint }) => ({ id, name, slug, tint })),
    capabilities: {},
  },
};

export function resource(overrides: Record<string, unknown> = {}) {
  return {
    id: "upload-1",
    owner_id: "viewer-1",
    owner_display_name: "Priya Raman",
    category: {
      id: "cat-science",
      name: "Science",
      slug: "science",
      tint: "mint",
    },
    title: "Photosynthesis revision notes",
    description: "A one-page summary of light and dark reactions with diagrams.",
    grade: 10,
    academic_level: "secondary",
    language: "English",
    board: "CBSE",
    locality: "Pune",
    kind: "file",
    file_type: "pdf",
    original_filename: "photosynthesis-notes.pdf",
    size_bytes: 204800,
    status: "pending",
    review_note: null,
    view_count: 0,
    download_count: 0,
    average_rating: 0,
    comment_count: 0,
    created_at: "2026-12-06T10:00:00",
    published_at: null,
    link_url: null,
    preview_available: true,
    warnings: [],
    tags: ["biology"],
    ...overrides,
  };
}

export const publishedUpload = resource({
  id: "upload-live",
  title: "Cell structure flashcards",
  status: "published",
  published_at: "2026-12-01T10:00:00",
  view_count: 12,
  download_count: 3,
});

export const pendingUpload = resource();

export function uploadsPage(items = [pendingUpload, publishedUpload]) {
  return {
    data: items,
    meta: {
      page: 1,
      page_size: 12,
      total: items.length,
      total_pages: 1,
    },
  };
}

export const similarSearch = {
  data: [resource({ id: "existing-1", title: "Photosynthesis revision notes" })],
  meta: { page: 1, page_size: 5, total: 1, total_pages: 1 },
};

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export const problem404 = {
  type: "about:blank",
  title: "Not Found",
  status: 404,
  detail: "No such resource.",
  code: "not_found",
  request_id: "test-request",
};
