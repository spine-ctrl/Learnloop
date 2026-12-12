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

export const stats = {
  data: { saved: 3, studied: 1, to_study: 2 },
};

export const savedAvailable = {
  id: "res-1",
  title: "Photosynthesis in five diagrams",
  kind: "file",
  file_type: "pdf",
  tint: "sky",
  saved_at: "2026-12-05T10:00:00",
  study_status: "studied",
  availability: "available",
};

export const savedStudied = {
  id: "res-2",
  title: "A calm 14-day revision timetable",
  kind: "link",
  file_type: null,
  tint: "mint",
  saved_at: "2026-12-04T10:00:00",
  study_status: "studied",
  availability: "available",
};

export const savedUnavailable = {
  id: "res-3",
  title: "Old algebra notes",
  kind: "file",
  file_type: "pdf",
  tint: "peach",
  saved_at: "2026-12-03T10:00:00",
  study_status: "not_studied",
  availability: "unavailable",
};

export function savedPage(items = [savedAvailable, savedStudied, savedUnavailable]) {
  return {
    data: items,
    meta: { page: 1, page_size: 20, total: items.length, total_pages: 1 },
  };
}

export const collectionSummary = {
  id: "coll-1",
  name: "Board revision path",
  description: "A week of science and maths revision.",
  visibility: "private",
  created_at: "2026-12-01T10:00:00",
  updated_at: "2026-12-02T10:00:00",
  item_count: 2,
  studied_count: 1,
};

export const collectionSecond = {
  id: "coll-2",
  name: "Video warm-ups",
  description: null,
  visibility: "public",
  created_at: "2026-12-01T09:00:00",
  updated_at: "2026-12-01T09:00:00",
  item_count: 0,
  studied_count: 0,
};

export function collectionList(items = [collectionSummary, collectionSecond]) {
  return {
    data: items,
    meta: { page: 1, page_size: 50, total: items.length, total_pages: 1 },
  };
}

export const pathItems = [
  {
    resource_id: "res-1",
    title: "Photosynthesis in five diagrams",
    kind: "file",
    file_type: "pdf",
    tint: "sky",
    position: 0,
    added_at: "2026-12-01T10:00:00",
    study_status: "studied",
    availability: "available",
  },
  {
    resource_id: "res-2",
    title: "Trigonometry without the panic",
    kind: "file",
    file_type: "pdf",
    tint: "butter",
    position: 1,
    added_at: "2026-12-01T10:01:00",
    study_status: "not_studied",
    availability: "available",
  },
];

export function collectionDetail(overrides: Record<string, unknown> = {}) {
  return {
    id: "coll-1",
    name: "Board revision path",
    description: "A week of science and maths revision.",
    visibility: "private",
    share_url: null,
    progress: { total: 2, studied: 1 },
    items: pathItems,
    ...overrides,
  };
}

export const sharedCollection = {
  id: "coll-1",
  name: "Board revision path",
  description: "A week of science and maths revision.",
  owner_display_name: "Priya Raman",
  progress: { total: 2 },
  items: pathItems.map(
    ({ position: _position, added_at: _addedAt, study_status: _study, ...item }) => item,
  ),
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
  detail: "No such collection.",
  code: "not_found",
  request_id: "test-request",
};
