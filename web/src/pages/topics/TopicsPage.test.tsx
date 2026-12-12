import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { TopicsPage } from "./TopicsPage";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const categories = {
  data: [
    {
      id: "category-1",
      name: "Science",
      slug: "science",
      description: "Living things, matter and energy.",
      icon: "atom",
      tint: "mint",
      sort_order: 1,
      active: true,
      published_count: 12,
    },
    {
      id: "category-2",
      name: "Other",
      slug: "other",
      description: null,
      icon: "category",
      tint: "lilac",
      sort_order: 2,
      active: true,
      published_count: 1,
    },
  ],
  meta: { page: 1, page_size: 20, total: 2, total_pages: 1 },
};

function renderTopics() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <TopicsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("Topics page", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("links each subject to Explore filtered by category", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse(categories)));
    renderTopics();

    expect(await screen.findByRole("heading", { name: "Science" })).toBeInTheDocument();
    expect(screen.getByText("12 resources")).toBeInTheDocument();
    expect(screen.getByText("1 resource")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Explore Science" })).toHaveAttribute(
      "href",
      "/explore?category=science",
    );
  });

  it("shows a loading state before subjects arrive", () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise<Response>(() => undefined)),
    );
    renderTopics();

    expect(screen.getByLabelText("Loading topics")).toBeInTheDocument();
  });

  it("shows an error state with retry", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse({ detail: "Down" }, 500)));
    renderTopics();

    expect(await screen.findByText("Topics are unavailable")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("shows an empty state when no subjects exist", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse({ ...categories, data: [], meta: { ...categories.meta, total: 0 } })),
    );
    renderTopics();

    expect(await screen.findByText("No subjects yet")).toBeInTheDocument();
  });
});
