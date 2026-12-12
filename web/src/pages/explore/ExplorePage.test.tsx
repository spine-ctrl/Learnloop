import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AuthProvider } from "../../auth/AuthProvider";
import { ToastProvider } from "../../components/ui/Toast";
import { ExplorePage } from "./ExplorePage";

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

const meta = {
  data: {
    max_upload_bytes: 20971520,
    file_types: ["pdf", "docx", "pptx", "jpg", "png", "txt"],
    video_hosts: ["youtube.com"],
    grades: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    levels: {
      primary: "Primary",
      middle: "Middle school",
      secondary: "Secondary",
      senior_secondary: "Senior secondary",
    },
    categories: [
      { id: "category-1", name: "Science", slug: "science", tint: "mint" },
      { id: "category-2", name: "Mathematics", slug: "mathematics", tint: "sky" },
    ],
    capabilities: {},
  },
};

const resource = {
  id: "resource-1",
  owner_id: "user-2",
  owner_display_name: "Ravi Shah",
  category: { id: "category-1", name: "Science", slug: "science", tint: "mint" },
  title: "Photosynthesis revision notes",
  description: "A clear two-page summary with diagrams.",
  grade: 9,
  academic_level: "secondary",
  language: "English",
  board: null,
  locality: null,
  kind: "file",
  file_type: "pdf",
  original_filename: "photosynthesis.pdf",
  size_bytes: 49000,
  status: "published",
  review_note: null,
  view_count: 120,
  download_count: 34,
  average_rating: 4.6,
  comment_count: 2,
  created_at: "2026-11-01T10:00:00",
  published_at: "2026-11-02T10:00:00",
  link_url: null,
  preview_available: true,
  warnings: [],
  tags: ["biology"],
};

const results = {
  data: [resource],
  meta: { page: 1, page_size: 20, total: 1, total_pages: 1 },
};

const emptyResults = {
  data: [],
  meta: { page: 1, page_size: 20, total: 0, total_pages: 0 },
};

function renderExplore(path = "/explore") {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <AuthProvider>
          <ToastProvider>
            <ExplorePage />
          </ToastProvider>
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function mockApi(options: {
  search?: unknown;
  searchStatus?: number;
  pending?: boolean;
  capture?: string[];
}) {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    options.capture?.push(url);
    if (url.includes("/auth/me")) {
      return jsonResponse(problem, 401);
    }
    if (url.includes("/meta")) {
      return jsonResponse(meta);
    }
    if (url.includes("/resources?")) {
      if (options.pending) {
        return new Promise<Response>(() => undefined);
      }
      return jsonResponse(options.search ?? results, options.searchStatus ?? 200);
    }
    return jsonResponse(problem, 404);
  });
}

describe("Explore page", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders URL-synced filters and real search results", async () => {
    const capture: string[] = [];
    vi.stubGlobal(
      "fetch",
      mockApi({
        capture,
      }),
    );
    renderExplore("/explore?category=science&file_type=pdf&q=photosynthesis");

    expect(
      await screen.findByRole("heading", { name: "Photosynthesis revision notes" }),
    ).toBeInTheDocument();
    expect(screen.getByText("1 resource for “photosynthesis”")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remove filter Science" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remove filter PDF" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remove filter Search: photosynthesis" })).toBeInTheDocument();

    const requested = capture.find((url) => url.includes("/resources?"));
    expect(requested).toContain("category=science");
    expect(requested).toContain("file_type=pdf");
    expect(requested).toContain("q=photosynthesis");
  });

  it("shows a loading skeleton while search is in flight", () => {
    vi.stubGlobal("fetch", mockApi({ pending: true }));
    renderExplore();

    expect(screen.getByLabelText("Loading resources")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Finding resources" })).toBeInTheDocument();
  });

  it("shows an error with retry when search fails", async () => {
    vi.stubGlobal("fetch", mockApi({ searchStatus: 500 }));
    renderExplore();

    expect(await screen.findByText("Explore is unavailable")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("asks for a resource from the no-results state", async () => {
    vi.stubGlobal("fetch", mockApi({ search: emptyResults }));
    renderExplore("/explore?q=moon%20notes");

    expect(await screen.findByText("No resources match yet")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Ask for this resource" }));

    expect(screen.getByRole("dialog", { name: "Send feedback" })).toBeInTheDocument();
    expect(
      screen.getByDisplayValue("Please add a resource about “moon notes”. I could not find one on Explore."),
    ).toBeInTheDocument();
  });

  it("removes a filter chip and resets to page one", async () => {
    const capture: string[] = [];
    vi.stubGlobal("fetch", mockApi({ capture }));
    renderExplore("/explore?category=science&page=2");

    await screen.findByRole("heading", { name: "Photosynthesis revision notes" });
    fireEvent.click(screen.getByRole("button", { name: "Remove filter Science" }));

    await waitFor(() => {
      const lastSearch = [...capture].reverse().find((url) => url.includes("/resources?"));
      expect(lastSearch).not.toContain("category=science");
      expect(lastSearch).not.toContain("page=2");
    });
  });

  it("submits a search and keeps one-character queries out of the URL", async () => {
    const capture: string[] = [];
    vi.stubGlobal("fetch", mockApi({ capture }));
    renderExplore();

    const input = screen.getByRole("textbox", { name: "Search resources" });
    fireEvent.change(input, { target: { value: "p" } });
    fireEvent.submit(input.closest("form") as HTMLFormElement);

    expect(screen.getByText("Use at least 2 characters to search.")).toBeInTheDocument();
    await waitFor(() => {
      expect(capture.some((url) => url.includes("/resources?") && url.includes("q=p&"))).toBe(
        false,
      );
    });

    fireEvent.change(input, { target: { value: "photosynthesis" } });
    fireEvent.submit(input.closest("form") as HTMLFormElement);

    await waitFor(() => {
      const lastSearch = [...capture].reverse().find((url) => url.includes("/resources?"));
      expect(lastSearch).toContain("q=photosynthesis");
    });
  });

  it("moves to the next page and switches to list view", async () => {
    const capture: string[] = [];
    const paged = {
      ...results,
      meta: { page: 1, page_size: 20, total: 25, total_pages: 2 },
    };
    vi.stubGlobal("fetch", mockApi({ capture, search: paged }));
    renderExplore();

    await screen.findByText("Page 1 of 2");
    fireEvent.click(screen.getByRole("button", { name: /Next/ }));

    await waitFor(() => {
      const lastSearch = [...capture].reverse().find((url) => url.includes("/resources?"));
      expect(lastSearch).toContain("page=2");
    });

    fireEvent.click(screen.getByRole("button", { name: "List view" }));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "List view" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
    });
  });
});
