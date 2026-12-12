import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import App from "../../App";
import { AuthProvider } from "../../auth/AuthProvider";
import { ToastProvider } from "../../components/ui/Toast";

const me = {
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

const announcement = {
  type: "announcement",
  title: "Library maintenance on Sunday",
  date: "2026-12-05",
  resource_id: null,
  resource_title: null,
  note: null,
  body: "Downloads pause for an hour while we upgrade storage.",
  announcement_id: "ann-1",
  level: null,
};

const review = {
  type: "review",
  title: "Changes requested on your upload",
  date: "2026-12-04",
  resource_id: "res-9",
  resource_title: "Photosynthesis notes",
  note: "Please add citations for the diagrams.",
  body: null,
  announcement_id: null,
  level: null,
};

function updatesPage(items = [announcement, review]) {
  return {
    data: items,
    meta: { page: 1, page_size: 8, total: items.length, total_pages: 1 },
  };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const problem500 = {
  type: "about:blank",
  title: "Server error",
  status: 500,
  detail: "Updates could not load.",
  code: "SERVER_ERROR",
  request_id: "test-request",
};

function mockApi(options: { failUpdatesOnce?: boolean } = {}) {
  const calls: Array<{ url: string; method: string }> = [];
  let failed = false;
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = String(input);
    const method = init.method ?? "GET";
    calls.push({ url, method });

    if (url.includes("/auth/csrf")) {
      return json({ data: { csrf_token: "test-token" } });
    }
    if (url.includes("/auth/me")) {
      return json(me);
    }
    if (url.includes("/me/updates/count")) {
      return json({ data: { count: 2 } });
    }
    if (url.includes("/me/updates/seen")) {
      return json({ data: { count: 0 } });
    }
    if (url.includes("/me/updates")) {
      if (options.failUpdatesOnce && !failed) {
        failed = true;
        return json(problem500, 500);
      }
      if (url.includes("type=announcement")) {
        return json(updatesPage([announcement]));
      }
      if (url.includes("type=review")) {
        return json(updatesPage([]));
      }
      return json(updatesPage());
    }
    return json({ data: { count: 0 } });
  });
  return { fetchMock, calls };
}

function renderUpdates(options: { failUpdatesOnce?: boolean } = {}) {
  const mock = mockApi(options);
  vi.stubGlobal("fetch", mock.fetchMock);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/updates"]}>
        <AuthProvider>
          <ToastProvider>
            <App />
          </ToastProvider>
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { ...view, ...mock };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("updates page", () => {
  it("shows the timeline and marks updates as seen", async () => {
    const { calls } = renderUpdates();
    expect(await screen.findByRole("heading", { name: "Updates" })).toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { name: "Library maintenance on Sunday" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Changes requested on your upload" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Announcement")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Open resource/ }),
    ).toHaveAttribute("href", "/resources/res-9");
    await waitFor(() => {
      expect(
        calls.some(
          (call) => call.method === "POST" && call.url.endsWith("/me/updates/seen"),
        ),
      ).toBe(true);
    });
  });

  it("filters the feed by update type through the API", async () => {
    const { calls } = renderUpdates();
    await screen.findByRole("heading", { name: "Library maintenance on Sunday" });
    fireEvent.click(screen.getByRole("tab", { name: "Announcements" }));
    await waitFor(() => {
      expect(
        calls.some(
          (call) => call.url.includes("/me/updates") && call.url.includes("type=announcement"),
        ),
      ).toBe(true);
    });
    expect(
      await screen.findByRole("heading", { name: "Library maintenance on Sunday" }),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(
        screen.queryByRole("heading", { name: "Changes requested on your upload" }),
      ).not.toBeInTheDocument();
    });
  });

  it("shows a filter-specific empty state", async () => {
    renderUpdates();
    await screen.findByRole("heading", { name: "Library maintenance on Sunday" });
    fireEvent.click(screen.getByRole("tab", { name: "Reviews" }));
    expect(
      await screen.findByRole("heading", { name: "No review outcomes" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "See all updates" })).toBeInTheDocument();
  });

  it("retries when the feed fails to load", async () => {
    renderUpdates({ failUpdatesOnce: true });
    expect(
      await screen.findByRole("heading", { name: "Updates unavailable" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("heading", { name: "Library maintenance on Sunday" }),
    ).toBeInTheDocument();
  });
});
