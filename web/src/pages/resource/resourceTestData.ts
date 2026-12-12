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

export const resource = {
  id: "resource-1",
  owner_id: "owner-1",
  owner_display_name: "Ravi Menon",
  category: {
    id: "category-1",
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
  status: "published",
  review_note: null,
  view_count: 12,
  download_count: 3,
  average_rating: 4.5,
  comment_count: 1,
  created_at: "2026-11-20T10:00:00",
  published_at: "2026-11-21T10:00:00",
  link_url: null,
  preview_available: true,
  warnings: [],
  tags: ["biology", "photosynthesis"],
  saved: false,
  study_status: "not_studied",
  my_rating: null,
  share_url: "/resources/resource-1",
};

export const reviews = {
  data: {
    count: 2,
    average: 4.5,
    reviews: [
      {
        user_id: "learner-2",
        display_name: "Meera Das",
        rating: 5,
        review: "The diagrams made the light reactions click for me.",
        created_at: "2026-11-22T10:00:00",
      },
    ],
  },
  meta: { page: 1, page_size: 50, total: 2, total_pages: 1 },
};

export const comments = {
  data: [
    {
      id: "comment-1",
      user_id: "learner-2",
      display_name: "Meera Das",
      body: "Does this cover the Calvin cycle too?",
      created_at: "2026-11-23T10:00:00",
      updated_at: "2026-11-23T10:00:00",
    },
  ],
  meta: { page: 1, page_size: 50, total: 1, total_pages: 1 },
};

export const related = {
  data: [
    resource,
    {
      ...resource,
      id: "resource-2",
      title: "Cell structure flashcards",
      description: "Quick cards for organelles.",
      view_count: 4,
      download_count: 1,
      average_rating: 4,
    },
  ],
  meta: { page: 1, page_size: 6, total: 2, total_pages: 1 },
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

export const problem401 = {
  type: "about:blank",
  title: "Unauthorized",
  status: 401,
  detail: "Sign in to continue.",
  code: "unauthenticated",
  request_id: "test-request",
};
