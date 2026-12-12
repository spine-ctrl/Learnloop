import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import App from "./App";
import { AuthProvider } from "./auth/AuthProvider";
import { ToastProvider } from "./components/ui/Toast";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const problem = {
  type: "about:blank",
  title: "Unauthorized",
  status: 401,
  detail: "Sign in to continue.",
  code: "unauthenticated",
  request_id: "test-request",
};

const categoryList = {
  data: [
    {
      id: "category-1",
      name: "Mathematics",
      slug: "mathematics",
      description: "Numbers and algebra.",
      icon: "math",
      tint: "sky",
      sort_order: 1,
      active: true,
      published_count: 3,
    },
  ],
  meta: { page: 1, page_size: 20, total: 1, total_pages: 1 },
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

const dashboard = {
  data: {
    greeting: "Good morning, Aisha",
    search_suggestion: "Search physics notes",
    stats: { saved: 0, studied: 0, to_study: 0 },
    subject_progress: [],
    continue_studying: [],
    uploads: { published: 0, pending: 0, needs_changes: 0, rejected: 0 },
    impact: {
      level: 0,
      level_label: "L0",
      approved_uploads: 0,
      next_level_at: 1,
      percent_to_next: 0,
    },
    weekly_views: [{ week: "2026-11-23", views: 0 }],
    updates: [],
    top_contributors: [],
  },
};

const uploadList = {
  data: [],
  meta: { page: 1, page_size: 5, total: 0, total_pages: 0 },
};

function apiFetch(signedIn: boolean, categories = categoryList) {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes("/auth/csrf")) {
      return jsonResponse({ data: { csrf_token: "test-token" } });
    }
    if (url.endsWith("/auth/logout")) {
      return new Response(null, { status: 204 });
    }
    if (url.includes("/auth/me")) {
      return signedIn ? jsonResponse(me) : jsonResponse(problem, 401);
    }
    if (url.includes("/categories")) {
      return jsonResponse(categories);
    }
    if (url.includes("/me/dashboard")) {
      return jsonResponse(dashboard);
    }
    if (url.includes("/me/uploads")) {
      return jsonResponse(uploadList);
    }
    return jsonResponse(problem, 404);
  });
}

function renderApp(path = "/") {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <AuthProvider>
          <ToastProvider>
            <App />
          </ToastProvider>
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("LearnLoop routes", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders the public home page with real subject data", async () => {
    vi.stubGlobal("fetch", apiFetch(false));
    renderApp("/");

    expect(
      screen.getByRole("heading", { name: "Find the notes that move you forward." }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Mathematics")).toBeInTheDocument();
    expect(screen.getByText("3 resources")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Create account" })).toBeInTheDocument();
  });

  it("uses singular copy when a subject has one published resource", async () => {
    const oneResource = {
      ...categoryList,
      data: [{ ...categoryList.data[0], published_count: 1 }],
    };
    vi.stubGlobal("fetch", apiFetch(false, oneResource));
    renderApp("/");

    expect(await screen.findByText("1 resource")).toBeInTheDocument();
    expect(screen.getByText("published resource")).toBeInTheDocument();
  });

  it("sends signed-out visitors from the dashboard to log in", async () => {
    vi.stubGlobal("fetch", apiFetch(false));
    renderApp("/dashboard");

    expect(
      await screen.findByRole("heading", { name: "Log in to keep studying." }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Log in" })).toBeInTheDocument();
  });

  it("lets a signed-in learner sign out from the account menu", async () => {
    const fetchMock = apiFetch(true);
    vi.stubGlobal("fetch", fetchMock);
    renderApp("/dashboard");

    await screen.findByRole("heading", { name: /Good morning/ });
    fireEvent.click(screen.getByRole("button", { name: "Open account menu" }));
    expect(
      screen.getByRole("menuitem", { name: "Settings" }),
    ).toHaveAttribute("href", "/settings");

    fireEvent.click(screen.getByRole("menuitem", { name: "Sign out" }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("/auth/logout"),
        expect.objectContaining({ method: "POST" }),
      );
    });
  });

  it("renders the dashboard with honest empty states", async () => {
    vi.stubGlobal("fetch", apiFetch(true));
    renderApp("/dashboard");

    expect(
      await screen.findByRole("heading", { name: "Good morning, Aisha" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Saved")).toBeInTheDocument();
    expect(
      screen.getByText("Save a resource to start tracking studied items by subject."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Contributors appear once resources are published."),
    ).toBeInTheDocument();
    expect(screen.getByText("Review outcomes and announcements will appear here.")).toBeInTheDocument();
  });
});
