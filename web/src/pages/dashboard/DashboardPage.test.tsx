import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AuthProvider } from "../../auth/AuthProvider";
import { DashboardPage } from "./DashboardPage";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function pendingResponse(): Promise<Response> {
  return new Promise<Response>(() => undefined);
}

const problem = {
  type: "about:blank",
  title: "Server error",
  status: 500,
  detail: "Dashboard request failed.",
  code: "server_error",
  request_id: "test-request",
};

const me = {
  data: {
    user: {
      id: "user-1",
      email: "aisha@example.test",
      role: "student",
      status: "active",
      email_verified_at: "2026-11-01T10:00:00",
      created_at: "2026-11-01T10:00:00",
    },
    profile: {
      display_name: "Aisha Khan",
      bio: null,
      grade: 9,
      language: "English",
      board: null,
      locality: null,
      school: null,
      avatar_tint: "mint",
    },
    subjects: [],
    onboarding_complete: true,
  },
};

const longName = "A".repeat(80);
const greeting = `Good morning, ${longName}`;

const dashboard = {
  data: {
    greeting,
    search_suggestion: "Search physics notes",
    stats: { saved: 12345, studied: 7, to_study: 3 },
    subject_progress: [{ category: "Science", tint: "mint", saved: 3, studied: 2 }],
    continue_studying: [
      {
        id: "resource-2",
        title: "Newest opened resource",
        last_opened_at: "2026-12-02T09:00:00",
        saved: false,
        tint: "sky",
      },
    ],
    uploads: { published: 2, pending: 1, needs_changes: 1, rejected: 1 },
    impact: {
      level: 2,
      level_label: "L2",
      approved_uploads: 3,
      next_level_at: 5,
      percent_to_next: 60,
    },
    weekly_views: [
      { week: "W1", views: 2 },
      { week: "W2", views: 5 },
      { week: "W3", views: 1 },
      { week: "W4", views: 4 },
      { week: "W5", views: 6 },
    ],
    updates: [
      {
        type: "review",
        title: "Changes requested on your upload",
        date: "2026-12-01",
        resource_id: "resource-1",
        resource_title: "Cell Biology Notes",
        note: "Please add citations.",
        body: null,
        announcement_id: null,
        level: null,
      },
    ],
    top_contributors: [
      {
        user_id: "user-2",
        display_name: longName,
        main_subject: "Science",
        grade: 10,
        shared: 4,
      },
    ],
  },
};

const upload = {
  id: "resource-1",
  owner_id: "user-1",
  owner_display_name: "Aisha Khan",
  category: { id: "category-1", name: "Science", slug: "science", tint: "mint" },
  title: "Cell Biology Notes",
  description: "Revision notes for cells.",
  grade: 10,
  academic_level: null,
  language: "English",
  board: null,
  locality: null,
  kind: "link",
  file_type: null,
  original_filename: null,
  size_bytes: null,
  status: "published",
  review_note: null,
  view_count: 42,
  download_count: 3,
  average_rating: 0,
  comment_count: 0,
  created_at: "2026-11-20T10:00:00",
  published_at: "2026-11-20T10:00:00",
  link_url: "https://example.test/cells",
  preview_available: false,
  warnings: [],
  tags: [],
};

const uploadList = {
  data: [upload],
  meta: { page: 1, page_size: 5, total: 1, total_pages: 1 },
};

const emptyUploadList = {
  data: [],
  meta: { page: 1, page_size: 5, total: 0, total_pages: 0 },
};

type Handler = () => Response | Promise<Response>;

function createFetch(handlers: { dashboard: Handler; uploads?: Handler }) {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes("/auth/me")) {
      return jsonResponse(me);
    }
    if (url.includes("/me/dashboard")) {
      return handlers.dashboard();
    }
    if (url.includes("/me/uploads")) {
      return handlers.uploads ? handlers.uploads() : jsonResponse(emptyUploadList);
    }
    return jsonResponse(problem, 404);
  });
}

function renderDashboard() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/dashboard"]}>
        <AuthProvider>
          <DashboardPage />
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("dashboard states", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shows the section-shaped skeleton while the dashboard loads", async () => {
    vi.stubGlobal("fetch", createFetch({ dashboard: pendingResponse }));
    renderDashboard();

    expect(
      await screen.findByRole("status", { name: "Loading dashboard" }),
    ).toBeInTheDocument();
  });

  it("shows a skeleton while the recent uploads load", async () => {
    vi.stubGlobal(
      "fetch",
      createFetch({
        dashboard: () => jsonResponse(dashboard),
        uploads: pendingResponse,
      }),
    );
    renderDashboard();

    expect(
      await screen.findByRole("status", { name: "Loading your recent uploads" }),
    ).toBeInTheDocument();
  });

  it("shows a dashboard error and retries successfully", async () => {
    let attempts = 0;
    vi.stubGlobal(
      "fetch",
      createFetch({
        dashboard: () => {
          attempts += 1;
          return attempts === 1 ? jsonResponse(problem, 500) : jsonResponse(dashboard);
        },
      }),
    );
    renderDashboard();

    expect(
      await screen.findByRole("heading", { name: "Dashboard unavailable" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("heading", { name: greeting })).toBeInTheDocument();
    expect(attempts).toBe(2);
  });

  it("renders populated data, W1 to W5 labels and long unbroken names", async () => {
    vi.stubGlobal(
      "fetch",
      createFetch({
        dashboard: () => jsonResponse(dashboard),
        uploads: () => jsonResponse(uploadList),
      }),
    );
    renderDashboard();

    expect(await screen.findByRole("heading", { name: greeting })).toBeInTheDocument();
    expect(
      screen.getByLabelText(`${new Intl.NumberFormat().format(12345)} saved`),
    ).toBeInTheDocument();
    expect(screen.getByText("2 of 3 studied")).toBeInTheDocument();
    expect(screen.getByText("Newest opened resource")).toBeInTheDocument();
    expect(await screen.findByText("Cell Biology Notes")).toBeInTheDocument();
    expect(screen.getByText("1 rejected")).toBeInTheDocument();
    expect(
      screen.getByText("2 more approved uploads to reach the next level."),
    ).toBeInTheDocument();
    expect(screen.getByText(longName)).toBeInTheDocument();
    for (const week of ["W1", "W2", "W3", "W4", "W5"]) {
      expect(screen.getByText(week)).toBeInTheDocument();
    }
  });

  it("shows an uploads error instead of the empty state and retries", async () => {
    let attempts = 0;
    vi.stubGlobal(
      "fetch",
      createFetch({
        dashboard: () => jsonResponse(dashboard),
        uploads: () => {
          attempts += 1;
          return attempts === 1 ? jsonResponse(problem, 500) : jsonResponse(uploadList);
        },
      }),
    );
    renderDashboard();

    expect(
      await screen.findByText(/Recent uploads could not load/),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Nothing uploaded yet/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(await screen.findByText("Cell Biology Notes")).toBeInTheDocument();
    expect(attempts).toBe(2);
  });
});
