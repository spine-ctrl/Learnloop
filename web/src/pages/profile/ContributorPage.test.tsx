import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ContributorPage } from "./ContributorPage";

const profile = {
  data: {
    id: "user-2",
    display_name: "Ravi Menon",
    bio: "Science teacher sharing diagrams and revision notes.",
    grade: 10,
    avatar_tint: "lilac",
    main_subject: "Science",
    published_count: 2,
    joined_at: "2026-08-14T09:00:00",
  },
};

const resource = {
  id: "resource-1",
  owner_id: "user-2",
  owner_display_name: "Ravi Menon",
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

function resourcesPage(items = [resource]) {
  return {
    data: items,
    meta: { page: 1, page_size: 6, total: items.length, total_pages: 1 },
  };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const missing = {
  type: "about:blank",
  title: "Not Found",
  status: 404,
  detail: "No such contributor.",
  code: "NOT_FOUND",
  request_id: "test-request",
};

function mockApi(options: { missing?: boolean; empty?: boolean; failResourcesOnce?: boolean } = {}) {
  const calls: string[] = [];
  let failed = false;
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    calls.push(url);
    if (url.includes("/resources")) {
      if (options.missing) {
        return json(missing, 404);
      }
      if (options.failResourcesOnce && !failed) {
        failed = true;
        return json({ ...missing, status: 500, detail: "Could not load." }, 500);
      }
      return json(resourcesPage(options.empty ? [] : [resource]));
    }
    if (url.includes("/users/user-2")) {
      return options.missing ? json(missing, 404) : json(profile);
    }
    return json(missing, 404);
  });
  return { fetchMock, calls };
}

function renderProfile(options: { missing?: boolean; empty?: boolean; failResourcesOnce?: boolean } = {}) {
  const mock = mockApi(options);
  vi.stubGlobal("fetch", mock.fetchMock);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/users/user-2"]}>
        <Routes>
          <Route path="/users/:id" element={<ContributorPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { ...view, ...mock };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("contributor profile", () => {
  it("shows the public profile and published resources", async () => {
    renderProfile();
    expect(
      await screen.findByRole("heading", { name: "Ravi Menon" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Science teacher sharing diagrams and revision notes."),
    ).toBeInTheDocument();
    expect(screen.getByText("Science")).toBeInTheDocument();
    expect(screen.getByText("Grade 10")).toBeInTheDocument();
    expect(screen.getByText("2 resources")).toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { name: "Photosynthesis revision notes" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Photosynthesis revision notes" }),
    ).toHaveAttribute("href", "/resources/resource-1");
  });

  it("shows a locked state for a missing contributor", async () => {
    renderProfile({ missing: true });
    expect(
      await screen.findByRole("heading", { name: "Contributor not found" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Back to Explore/ })).toHaveAttribute(
      "href",
      "/explore",
    );
  });

  it("shows an empty state when nothing is published", async () => {
    renderProfile({ empty: true });
    await screen.findByRole("heading", { name: "Ravi Menon" });
    expect(
      await screen.findByRole("heading", { name: "No published resources yet" }),
    ).toBeInTheDocument();
  });

  it("retries when resources fail to load", async () => {
    renderProfile({ failResourcesOnce: true });
    await screen.findByRole("heading", { name: "Ravi Menon" });
    expect(
      await screen.findByRole("heading", { name: "Resources unavailable" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("heading", { name: "Photosynthesis revision notes" }),
    ).toBeInTheDocument();
  });
});
