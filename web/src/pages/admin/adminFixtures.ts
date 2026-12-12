export type Role = "student" | "moderator" | "admin";

export function me(role: Role) {
  return {
    data: {
      user: {
        id: "viewer-1",
        email: `${role}@learnloop.test`,
        role,
        status: "active",
        email_verified_at: "2026-11-01T10:00:00",
        created_at: "2026-11-01T10:00:00",
      },
      profile: {
        display_name: role === "admin" ? "Arjun Mehta" : "Maya Joshi",
        bio: null,
        grade: 12,
        language: "English",
        board: "CBSE",
        locality: "Pune",
        school: null,
        avatar_tint: "lilac",
      },
      subjects: [],
      onboarding_complete: true,
    },
  };
}

const views = [
  [23, 10],
  [24, 14],
  [25, 8],
  [26, 20],
  [27, 12],
  [28, 6],
  [29, 18],
  [30, 15],
] as const;

const downloadCounts = [3, 4, 2, 6, 3, 1, 5, 4, 7, 5, 2, 8, 3, 4];

export const overview = {
  data: {
    totals: {
      pending_reviews: 2,
      open_reports: 4,
      published_resources: 36,
      contributors: 5,
    },
    views_over_time: [
      ...views.map(([day, count]) => ({
        date: `2026-11-${day}`,
        views: count,
      })),
      ...[1, 2, 3, 4, 5, 6].map((day) => ({
        date: `2026-12-0${day}`,
        views: 20 - day,
      })),
    ],
    downloads_over_time: downloadCounts.map((downloads, index) => ({
      date: index < 8 ? `2026-11-${23 + index}` : `2026-12-0${index - 7}`,
      downloads,
    })),
    top_resources: [
      {
        id: "res-1",
        title: "Python loops from zero",
        views: 702,
        downloads: 213,
      },
      {
        id: "res-2",
        title: "Cell biology revision notes",
        views: 412,
        downloads: 96,
      },
    ],
    top_searches: [
      { query: "algebra", searches: 9 },
      { query: "python", searches: 7 },
    ],
    no_result_searches: [{ query: "quantum", searches: 3 }],
    active_contributors: [
      {
        user_id: "user-nina",
        display_name: "Nina Patel",
        shared: 4,
        views: 1600,
      },
      {
        user_id: "user-ravi",
        display_name: "Ravi Shah",
        shared: 3,
        views: 900,
      },
    ],
  },
};

export const queueItems = [
  {
    id: "res-pending",
    title: "Pending science lab safety sheet",
    owner_id: "user-ravi",
    owner_display_name: "Ravi Shah",
    status: "pending",
    review_note: null,
    created_at: "2026-12-05T09:00:00",
    published_at: null,
  },
  {
    id: "res-poem",
    title: "Pending poem analysis notes",
    owner_id: "user-meera",
    owner_display_name: "Meera Nair",
    status: "pending",
    review_note: null,
    created_at: "2026-12-04T09:00:00",
    published_at: null,
  },
];

export function queuePage(items = queueItems) {
  return {
    data: items,
    meta: {
      page: 1,
      page_size: 8,
      total: items.length,
      total_pages: 1,
    },
  };
}

export function resourceDetail(overrides: Record<string, unknown> = {}) {
  return {
    id: "res-pending",
    owner_id: "user-ravi",
    owner_display_name: "Ravi Shah",
    category: {
      id: "cat-science",
      name: "Science",
      slug: "science",
      tint: "mint",
    },
    title: "Pending science lab safety sheet",
    description: "A draft safety checklist waiting for a first review.",
    grade: 9,
    academic_level: "secondary",
    language: "English",
    board: "CBSE",
    locality: "Pune",
    kind: "file",
    file_type: "pdf",
    original_filename: "lab-safety.pdf",
    size_bytes: 204800,
    status: "pending",
    review_note: null,
    view_count: 0,
    download_count: 0,
    average_rating: 0,
    comment_count: 0,
    created_at: "2026-12-05T09:00:00",
    published_at: null,
    link_url: null,
    preview_available: true,
    warnings: [],
    tags: ["safety"],
    saved: false,
    study_status: "not_studied",
    my_rating: null,
    share_url: null,
    ...overrides,
  };
}

export interface ReportFixture {
  id: string;
  resource_id: string;
  resource_title: string;
  reporter_id: string;
  reporter_display_name: string;
  reason: string;
  details: string | null;
  status: string;
  created_at: string;
  resolved_by: string | null;
  resolved_by_display_name: string | null;
  resolved_at: string | null;
  resolution_note: string | null;
}

export const reports: ReportFixture[] = [
  {
    id: "report-1",
    resource_id: "res-forces",
    resource_title: "Forces and motion problem set",
    reporter_id: "user-ravi",
    reporter_display_name: "Ravi Shah",
    reason: "broken_file",
    details: "The download opens a blank page on my phone.",
    status: "open",
    created_at: "2026-12-05T08:00:00",
    resolved_by: null,
    resolved_by_display_name: null,
    resolved_at: null,
    resolution_note: null,
  },
  {
    id: "report-2",
    resource_id: "res-playlist",
    resource_title: "Focus music for study",
    reporter_id: "user-meera",
    reporter_display_name: "Meera Nair",
    reason: "copyright",
    details: "I think this playlist includes a track that is not licensed.",
    status: "open",
    created_at: "2026-12-04T08:00:00",
    resolved_by: null,
    resolved_by_display_name: null,
    resolved_at: null,
    resolution_note: null,
  },
];

export function reportPage(items = reports) {
  return {
    data: items,
    meta: {
      page: 1,
      page_size: 8,
      total: items.length,
      total_pages: 1,
    },
  };
}

export const resolvedReport: ReportFixture = {
  ...reports[0],
  status: "resolved",
  resolved_by: "viewer-1",
  resolved_by_display_name: "Maya Joshi",
  resolved_at: "2026-12-06T10:00:00",
  resolution_note: "The file was replaced and works now.",
};

export const auditRows = {
  data: [
    {
      id: "audit-1",
      action: "change_role",
      notes: "student -> moderator",
      created_at: "2026-12-06T09:00:00",
      moderator_id: "viewer-1",
      moderator_display_name: "Arjun Mehta",
      resource_id: null,
      report_id: null,
      comment_id: null,
    },
  ],
  meta: { page: 1, page_size: 6, total: 1, total_pages: 1 },
};
