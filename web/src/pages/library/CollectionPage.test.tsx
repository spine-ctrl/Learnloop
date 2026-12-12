import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import App from "../../App";
import { AuthProvider } from "../../auth/AuthProvider";
import { ToastProvider } from "../../components/ui/Toast";
import {
  collectionDetail,
  collectionList,
  collectionSummary,
  json,
  me,
  problem404,
  stats,
} from "./libraryTestData";

interface Options {
  detail?: Record<string, unknown>;
  failOnce?: boolean;
  missing?: boolean;
}

function mockApi(options: Options = {}) {
  const calls: Array<{ url: string; method: string; body: string | null }> = [];
  let failed = false;
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = String(input);
    const method = init.method ?? "GET";
    calls.push({ url, method, body: init.body ? String(init.body) : null });

    if (url.includes("/auth/me")) {
      return json(me);
    }
    if (url.includes("/auth/csrf")) {
      return json({ data: { csrf_token: "test-token" } });
    }
    if (url.includes("/me/library/stats")) {
      return json(stats);
    }
    if (url.match(/\/me\/collections\/[^/]+\/items\/[^/]+$/) && method === "DELETE") {
      return json({ data: { message: "Resource removed from the collection." } });
    }
    if (url.match(/\/me\/collections\/[^/]+\/order$/)) {
      return json({ data: { message: "Collection order updated." } });
    }
    if (url.match(/\/me\/collections\/[^/]+\/share$/)) {
      if (method === "DELETE") {
        return json({ data: { message: "Share link revoked." } });
      }
      return json({
        data: { visibility: "public", share_url: "/api/v1/collections/share/token-1" },
      });
    }
    if (url.match(/\/me\/saved\/[^/]+\/study-status$/)) {
      return json({ data: { status: "studied", studied_at: "2026-12-06T10:00:00" } });
    }
    if (url.match(/\/me\/collections\/[^/]+$/) && method === "PATCH") {
      return json({ data: collectionDetail() });
    }
    if (url.match(/\/me\/collections\/[^/]+$/) && method === "DELETE") {
      return json({ data: { message: "Collection deleted." } });
    }
    if (url.match(/\/me\/collections\/[^/]+$/)) {
      if (options.missing) {
        return json(problem404, 404);
      }
      if (options.failOnce && !failed) {
        failed = true;
        return json(
          {
            type: "about:blank",
            title: "Server error",
            status: 500,
            detail: "Collection could not load.",
            code: "SERVER_ERROR",
            request_id: "test-request",
          },
          500,
        );
      }
      return json({ data: collectionDetail(options.detail) });
    }
    if (url.includes("/me/collections")) {
      return json(collectionList([collectionSummary]));
    }
    if (url.includes("/me/saved")) {
      return json({
        data: [],
        meta: { page: 1, page_size: 20, total: 0, total_pages: 0 },
      });
    }
    return json(problem404, 404);
  });
  return { fetchMock, calls };
}

function renderCollection(options: Options = {}) {
  const mock = mockApi(options);
  vi.stubGlobal("fetch", mock.fetchMock);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/collections/coll-1"]}>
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

describe("collection study path", () => {
  it("shows the path, numbered cards and progress", async () => {
    renderCollection();
    expect(await screen.findByRole("heading", { name: "Board revision path" })).toBeInTheDocument();
    expect(screen.getByText("1 of 2 studied")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Photosynthesis in five diagrams" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Trigonometry without the panic" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Private")).toBeInTheDocument();
  });

  it("reorders the path with the keyboard and saves the order", async () => {
    const { calls } = renderCollection();
    await screen.findByRole("heading", { name: "Photosynthesis in five diagrams" });
    fireEvent.keyDown(
      screen.getByRole("button", { name: "Reorder Photosynthesis in five diagrams" }),
      { key: "ArrowDown" },
    );
    await waitFor(() => {
      const order = calls.find(
        (call) => call.method === "PUT" && call.url.endsWith("/me/collections/coll-1/order"),
      );
      expect(order).toBeTruthy();
      expect(JSON.parse(String(order?.body))).toEqual({
        resource_ids: ["res-2", "res-1"],
      });
    });
  });

  it("toggles study status from a path card", async () => {
    const { calls } = renderCollection();
    await screen.findByRole("heading", { name: "Trigonometry without the panic" });
    fireEvent.click(
      screen.getByRole("button", { name: "Mark Trigonometry without the panic as studied" }),
    );
    await waitFor(() => {
      const toggle = calls.find(
        (call) => call.method === "PUT" && call.url.endsWith("/me/saved/res-2/study-status"),
      );
      expect(toggle).toBeTruthy();
      expect(JSON.parse(String(toggle?.body))).toEqual({ status: "studied" });
    });
    expect(await screen.findByText("1 of 2 studied")).toBeInTheDocument();
  });

  it("removes an item from the path", async () => {
    const { calls } = renderCollection();
    await screen.findByRole("heading", { name: "Trigonometry without the panic" });
    fireEvent.click(
      screen.getByRole("button", { name: "Remove Trigonometry without the panic from this collection" }),
    );
    await waitFor(() => {
      expect(
        calls.some(
          (call) =>
            call.method === "DELETE" &&
            call.url.endsWith("/me/collections/coll-1/items/res-2"),
        ),
      ).toBe(true);
    });
    expect(await screen.findByText("Removed from the study path.")).toBeInTheDocument();
  });

  it("makes a private path public and copies the web link", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    const { calls } = renderCollection({
      detail: { visibility: "public", share_url: "/api/v1/collections/share/token-1" },
    });
    await screen.findByRole("heading", { name: "Board revision path" });
    expect(screen.getByText("Public link")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(
        `${window.location.origin}/collections/share/token-1`,
      );
    });
    expect(await screen.findByText("Link copied.")).toBeInTheDocument();
    expect(calls.length).toBeGreaterThan(0);
  });

  it("turns sharing on for a private path", async () => {
    const { calls } = renderCollection();
    await screen.findByRole("heading", { name: "Board revision path" });
    fireEvent.click(screen.getByRole("button", { name: "Make public" }));
    await waitFor(() => {
      expect(
        calls.some(
          (call) =>
            call.method === "POST" && call.url.endsWith("/me/collections/coll-1/share"),
        ),
      ).toBe(true);
    });
    expect(
      await screen.findByText("Collection is public. Copy the link to share it."),
    ).toBeInTheDocument();
  });

  it("deletes the collection after confirmation", async () => {
    const { calls } = renderCollection();
    await screen.findByRole("heading", { name: "Board revision path" });
    fireEvent.click(screen.getByRole("button", { name: "Delete collection" }));
    const dialog = screen.getByRole("dialog", { name: "Delete this collection?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete collection" }));
    await waitFor(() => {
      expect(
        calls.some(
          (call) => call.method === "DELETE" && call.url.endsWith("/me/collections/coll-1"),
        ),
      ).toBe(true);
    });
    expect(await screen.findByText("Collection deleted.")).toBeInTheDocument();
  });

  it("shows a locked state when the collection is missing", async () => {
    renderCollection({ missing: true });
    expect(
      await screen.findByRole("heading", { name: "Collection not available" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to My Library" })).toBeInTheDocument();
  });

  it("retries after a load failure", async () => {
    renderCollection({ failOnce: true });
    expect(
      await screen.findByRole("heading", { name: "Collection unavailable" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("heading", { name: "Board revision path" }),
    ).toBeInTheDocument();
  });
});
