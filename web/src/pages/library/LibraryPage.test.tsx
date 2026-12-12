import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import App from "../../App";
import { AuthProvider } from "../../auth/AuthProvider";
import { ToastProvider } from "../../components/ui/Toast";
import {
  collectionList,
  collectionSummary,
  json,
  me,
  problem404,
  savedAvailable,
  savedPage,
  savedStudied,
  savedUnavailable,
  stats,
} from "./libraryTestData";

interface Options {
  failSavedOnce?: boolean;
  emptyCollections?: boolean;
}

function mockApi(options: Options = {}) {
  const calls: Array<{ url: string; method: string; body: string | null }> = [];
  let savedFailed = false;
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
    if (url.match(/\/me\/saved\/[^/]+\/study-status$/)) {
      return json({ data: { status: "studied", studied_at: "2026-12-06T10:00:00" } });
    }
    if (url.match(/\/me\/saved\/[^/]+$/) && method === "DELETE") {
      return json({ data: { message: "Resource removed from saved items." } });
    }
    if (url.includes("/me/saved")) {
      if (options.failSavedOnce && !savedFailed) {
        savedFailed = true;
        return json(
          {
            type: "about:blank",
            title: "Server error",
            status: 500,
            detail: "Saved items could not load.",
            code: "SERVER_ERROR",
            request_id: "test-request",
          },
          500,
        );
      }
      if (url.includes("study_status=studied")) {
        return json(savedPage([savedStudied]));
      }
      return json(savedPage());
    }
    if (url.match(/\/me\/collections\/[^/]+\/items\/[^/]+/)) {
      return json({ data: { message: "Added." } });
    }
    if (url.match(/\/me\/collections\/[^/]+\/order$/)) {
      return json({ data: { message: "Order updated." } });
    }
    if (url.match(/\/me\/collections\/[^/]+\/share$/)) {
      return json({
        data: { visibility: "public", share_url: "/api/v1/collections/share/token-1" },
      });
    }
    if (url.match(/\/me\/collections\/[^/]+$/) && method === "DELETE") {
      return json({ data: { message: "Collection deleted." } });
    }
    if (url.endsWith("/me/collections") && method === "POST") {
      return json(
        {
          data: {
            ...collectionSummary,
            id: "coll-new",
            name: "New path",
            item_count: 0,
            studied_count: 0,
          },
        },
        201,
      );
    }
    if (url.includes("/me/collections")) {
      return json(options.emptyCollections ? collectionList([]) : collectionList());
    }
    return json(problem404, 404);
  });
  return { fetchMock, calls };
}

function renderLibrary(options: Options = {}) {
  const mock = mockApi(options);
  vi.stubGlobal("fetch", mock.fetchMock);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/library"]}>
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

describe("library page", () => {
  it("shows totals, saved resources and unavailable items", async () => {
    renderLibrary();
    expect(await screen.findByRole("heading", { name: "My Library" })).toBeInTheDocument();
    expect(await screen.findByLabelText("3 saved")).toBeInTheDocument();
    expect(screen.getByLabelText("1 studied")).toBeInTheDocument();
    expect(screen.getByLabelText("2 to study")).toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { name: "Photosynthesis in five diagrams" }),
    ).toBeInTheDocument();
    expect(screen.getByText("No longer available")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Remove Old algebra notes from saved" }),
    ).toBeInTheDocument();
  });

  it("filters the studied tab through the API", async () => {
    const { calls } = renderLibrary();
    await screen.findByRole("heading", { name: "Photosynthesis in five diagrams" });
    fireEvent.click(screen.getByRole("tab", { name: "Studied" }));
    await waitFor(() => {
      expect(
        calls.some(
          (call) => call.url.includes("/me/saved") && call.url.includes("study_status=studied"),
        ),
      ).toBe(true);
    });
    expect(
      await screen.findByRole("heading", { name: "A calm 14-day revision timetable" }),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(
        screen.queryByRole("heading", { name: "Photosynthesis in five diagrams" }),
      ).not.toBeInTheDocument();
    });
  });

  it("removes an unavailable item after confirmation", async () => {
    const { calls } = renderLibrary();
    await screen.findByRole("heading", { name: "Old algebra notes" });
    fireEvent.click(
      screen.getByRole("button", { name: "Remove Old algebra notes from saved" }),
    );
    const dialog = screen.getByRole("dialog", { name: "Remove unavailable item?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Remove" }));
    await waitFor(() => {
      expect(
        calls.some(
          (call) => call.method === "DELETE" && call.url.endsWith("/me/saved/res-3"),
        ),
      ).toBe(true);
    });
    expect(await screen.findByText("Removed from your library.")).toBeInTheDocument();
  });

  it("adds a saved resource to a collection", async () => {
    const { calls } = renderLibrary();
    await screen.findByRole("heading", { name: "Photosynthesis in five diagrams" });
    fireEvent.click(
      screen.getByRole("button", {
        name: "Add Photosynthesis in five diagrams to a collection",
      }),
    );
    const dialog = await screen.findByRole("dialog", { name: "Add to a collection" });
    fireEvent.click(await within(dialog).findByRole("button", { name: /Board revision path/ }));
    await waitFor(() => {
      expect(
        calls.some(
          (call) =>
            call.method === "PUT" &&
            call.url.endsWith("/me/collections/coll-1/items/res-1"),
        ),
      ).toBe(true);
    });
    expect(await screen.findByText("Added to the collection.")).toBeInTheDocument();
  });

  it("creates a collection from the Collections tab", async () => {
    const { calls } = renderLibrary();
    await screen.findByRole("heading", { name: "My Library" });
    fireEvent.click(screen.getByRole("tab", { name: "Collections" }));
    expect(await screen.findByRole("heading", { name: "Board revision path" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "New collection" }));
    const dialog = screen.getByRole("dialog", { name: "New collection" });
    fireEvent.change(within(dialog).getByLabelText("Name"), {
      target: { value: "New path" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Create collection" }));
    await waitFor(() => {
      const create = calls.find(
        (call) => call.method === "POST" && call.url.endsWith("/me/collections"),
      );
      expect(create).toBeTruthy();
      expect(JSON.parse(String(create?.body))).toMatchObject({ name: "New path" });
    });
    expect(await screen.findByText("Collection created.")).toBeInTheDocument();
  });

  it("deletes a collection after confirmation", async () => {
    const { calls } = renderLibrary();
    await screen.findByRole("heading", { name: "My Library" });
    fireEvent.click(screen.getByRole("tab", { name: "Collections" }));
    await screen.findByRole("heading", { name: "Board revision path" });
    fireEvent.click(screen.getByRole("button", { name: "Delete Board revision path" }));
    const dialog = screen.getByRole("dialog", { name: "Delete this collection?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete collection" }));
    await waitFor(() => {
      expect(
        calls.some(
          (call) => call.method === "DELETE" && call.url.endsWith("/me/collections/coll-1"),
        ),
      ).toBe(true);
    });
    expect(
      await screen.findByText("Collection deleted. Saved items were kept."),
    ).toBeInTheDocument();
  });

  it("shows the collections empty state", async () => {
    renderLibrary({ emptyCollections: true });
    await screen.findByRole("heading", { name: "My Library" });
    fireEvent.click(screen.getByRole("tab", { name: "Collections" }));
    expect(
      await screen.findByRole("heading", { name: "No collections yet" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Create your first collection" }),
    ).toBeInTheDocument();
  });

  it("retries when saved resources fail to load", async () => {
    renderLibrary({ failSavedOnce: true });
    expect(
      await screen.findByRole("heading", { name: "Library unavailable" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("heading", { name: "Photosynthesis in five diagrams" }),
    ).toBeInTheDocument();
  });
});

void savedAvailable;
void savedUnavailable;
