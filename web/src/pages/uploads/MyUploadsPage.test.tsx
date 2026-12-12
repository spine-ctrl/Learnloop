import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import App from "../../App";
import { AuthProvider } from "../../auth/AuthProvider";
import { ToastProvider } from "../../components/ui/Toast";
import {
  categoryList,
  json,
  me,
  meta,
  pendingUpload,
  publishedUpload,
  uploadsPage,
} from "./uploadsTestData";

function api(options: { empty?: boolean; fail?: boolean } = {}) {
  const calls: Array<{ url: string; method: string }> = [];
  let failed = false;
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = String(input);
    const method = init.method ?? "GET";
    calls.push({ url, method });

    if (url.includes("/auth/me")) {
      return json(me);
    }
    if (url.includes("/categories")) {
      return json(categoryList);
    }
    if (url.endsWith("/meta")) {
      return json(meta);
    }
    if (url.includes("/me/uploads")) {
      if (options.fail && !failed) {
        failed = true;
        return json(
          {
            type: "about:blank",
            title: "Server error",
            status: 500,
            detail: "Uploads could not load.",
            code: "SERVER_ERROR",
            request_id: "test-request",
          },
          500,
        );
      }
      if (options.empty) {
        return json(uploadsPage([]));
      }
      const status = new URL(url, "http://test").searchParams.get("status");
      if (status === "published") {
        return json(uploadsPage([publishedUpload]));
      }
      if (status === "rejected") {
        return json(uploadsPage([]));
      }
      return json(uploadsPage([pendingUpload, publishedUpload]));
    }
    if (url.match(/\/resources\/[^/]+$/) && method === "DELETE") {
      return json({ data: { message: "Resource deleted." } });
    }
    return json({ data: [] });
  });
  return { fetchMock, calls };
}

function renderPage(options: { empty?: boolean; fail?: boolean } = {}) {
  const mock = api(options);
  vi.stubGlobal("fetch", mock.fetchMock);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/uploads"]}>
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

describe("my uploads page", () => {
  it("shows pending and published uploads with their status", async () => {
    renderPage();
    expect(await screen.findByText("Photosynthesis revision notes")).toBeInTheDocument();
    expect(screen.getByText("Cell structure flashcards")).toBeInTheDocument();
    expect(screen.getByText("Pending")).toBeInTheDocument();
    expect(screen.getAllByText("Published").length).toBeGreaterThan(0);
  });

  it("requests a status filter when a tab is chosen", async () => {
    const { calls } = renderPage();
    await screen.findByText("Cell structure flashcards");

    fireEvent.click(screen.getByRole("tab", { name: "Published" }));
    await waitFor(() => {
      expect(
        calls.some(
          (call) =>
            call.url.includes("/me/uploads") && call.url.includes("status=published"),
        ),
      ).toBe(true);
    });
    expect(await screen.findByText("Cell structure flashcards")).toBeInTheDocument();
    expect(screen.queryByText("Photosynthesis revision notes")).not.toBeInTheDocument();
  });

  it("shows an empty state for a tab with no uploads", async () => {
    renderPage();
    await screen.findByText("Cell structure flashcards");
    fireEvent.click(screen.getByRole("tab", { name: "Rejected" }));
    expect(
      await screen.findByRole("heading", { name: "Nothing in this tab" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "See all uploads" }),
    ).toBeInTheDocument();
  });

  it("deletes an upload after confirmation", async () => {
    const { calls } = renderPage();
    await screen.findByText("Cell structure flashcards");

    fireEvent.click(
      screen.getByRole("button", { name: "Delete Cell structure flashcards" }),
    );
    expect(
      screen.getByRole("dialog", { name: "Delete this upload?" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Delete upload" }));

    await waitFor(() => {
      expect(
        calls.some(
          (call) => call.method === "DELETE" && call.url.includes("/resources/upload-live"),
        ),
      ).toBe(true);
    });
    expect(await screen.findByText("Upload deleted.")).toBeInTheDocument();
  });

  it("shows a retry state when uploads fail to load", async () => {
    renderPage({ fail: true });
    expect(
      await screen.findByRole("heading", { name: "Uploads unavailable" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Cell structure flashcards")).toBeInTheDocument();
  });

  it("shows the first-upload empty state", async () => {
    renderPage({ empty: true });
    expect(
      await screen.findByRole("heading", { name: "No uploads yet" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Upload your first resource" }),
    ).toHaveAttribute("href", "/upload");
  });
});
