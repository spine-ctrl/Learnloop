import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import App from "../../App";
import { AuthProvider } from "../../auth/AuthProvider";
import { ToastProvider } from "../../components/ui/Toast";
import {
  comments,
  json,
  me,
  problem401,
  problem404,
  related,
  resource,
  reviews,
} from "./resourceTestData";

interface Options {
  signedIn?: boolean;
  empty?: boolean;
  detailStatus?: number;
  failFirst?: boolean;
}

function api(options: Options = {}) {
  const calls: Array<{ url: string; method: string; body: string | null }> = [];
  let detailCalls = 0;

  const fetchMock = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = String(input);
    const method = init.method ?? "GET";
    calls.push({ url, method, body: typeof init.body === "string" ? init.body : null });

    if (url.includes("/auth/me")) {
      return options.signedIn ? json(me) : json(problem401, 401);
    }
    if (url.includes("/auth/csrf")) {
      return json({ data: { csrf_token: "test-token" } });
    }
    if (url.includes("/resources/resource-1/preview")) {
      return json({
        data: {
          url: "/api/v1/files/preview.pdf?signature=test",
          filename: "photosynthesis-notes.pdf",
          expires_at: "2026-12-06T10:00:00",
        },
      });
    }
    if (url.includes("/resources/resource-1/ratings")) {
      return json(options.empty ? { data: { count: 0, average: 0, reviews: [] }, meta: { page: 1, page_size: 50, total: 0, total_pages: 0 } } : reviews);
    }
    if (url.includes("/resources/resource-1/comments")) {
      if (method === "POST") {
        const body = JSON.parse(String(init.body));
        return json({
          data: {
            id: "comment-2",
            user_id: "viewer-1",
            display_name: "Priya Raman",
            body: body.body,
            created_at: "2026-12-06T10:00:00",
            updated_at: "2026-12-06T10:00:00",
          },
        });
      }
      return json(options.empty ? { data: [], meta: { page: 1, page_size: 50, total: 0, total_pages: 0 } } : comments);
    }
    if (url.includes("/resources/resource-1/rating") && method === "PUT") {
      return json({
        data: {
          rating: 4,
          review: "Clear diagrams.",
          average: 4.5,
          count: 2,
        },
      });
    }
    if (url.includes("/resources/resource-1/reports")) {
      return json({
        data: {
          id: "report-1",
          resource_id: "resource-1",
          reporter_id: "viewer-1",
          reason: "copyright",
          details: "This looks copied.",
          status: "open",
          created_at: "2026-12-06T10:00:00",
        },
      });
    }
    if (url.includes("/me/saved/resource-1/study-status")) {
      return json({
        data: { status: "studied", studied_at: "2026-12-06T10:00:00" },
      });
    }
    if (url.includes("/me/saved/resource-1")) {
      return json({ data: { message: "Saved." } });
    }
    if (url.includes("/resources/resource-1/view")) {
      return json({ data: { counted: true, view_count: 13 } });
    }
    if (url.match(/\/resources\/resource-1$/)) {
      detailCalls += 1;
      if (options.failFirst && detailCalls === 1) {
        return json(
          {
            ...problem404,
            status: 500,
            title: "Server Error",
            detail: "The server could not load this resource.",
            code: "server_error",
          },
          500,
        );
      }
      return json({ data: { ...resource, my_rating: options.signedIn ? null : null } });
    }
    if (url.includes("/resources?")) {
      return json(options.empty ? { ...related, data: [resource] } : related);
    }
    return json(problem404, 404);
  });

  return { fetchMock, calls };
}

function renderPage(options: Options = {}) {
  const apiMock = api(options);
  vi.stubGlobal("fetch", apiMock.fetchMock);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/resources/resource-1"]}>
        <AuthProvider>
          <ToastProvider>
            <App />
          </ToastProvider>
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { ...view, ...apiMock };
}

function lastCall(calls: Array<{ url: string; method: string; body: string | null }>, part: string) {
  return [...calls].reverse().find((call) => call.url.includes(part));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("resource page", () => {
  it("shows the preview, contributor, details and related resources", async () => {
    renderPage();

    expect(screen.getByLabelText("Loading resource")).toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { name: "Photosynthesis revision notes" }),
    ).toBeInTheDocument();
    expect(screen.getByTitle("Preview of Photosynthesis revision notes")).toBeInTheDocument();
    expect(screen.getAllByText("Ravi Menon").length).toBeGreaterThan(0);
    expect(screen.getByText("CBSE")).toBeInTheDocument();
    expect(screen.getByText(/200 KB/)).toBeInTheDocument();
    expect(await screen.findByText("Cell structure flashcards")).toBeInTheDocument();
    expect(
      await screen.findByText("The diagrams made the light reactions click for me."),
    ).toBeInTheDocument();
  });

  it("prompts guests to sign in for saved, studied and rating actions", async () => {
    renderPage();
    await screen.findByRole("heading", { name: "Photosynthesis revision notes" });

    expect(
      screen.getByText("Sign in to rate this resource and leave a review."),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save resource" }));

    expect(
      screen.getByRole("dialog", { name: "Sign in to save this resource" }),
    ).toBeInTheDocument();
    expect(
      within(
        screen.getByRole("dialog", { name: "Sign in to save this resource" }),
      ).getByRole("link", { name: "Log in" }),
    ).toBeInTheDocument();
  });

  it("saves, marks studied, rates and reports for a signed-in learner", async () => {
    const { calls } = renderPage({ signedIn: true });
    await screen.findByRole("heading", { name: "Photosynthesis revision notes" });

    fireEvent.click(screen.getByRole("button", { name: "Save resource" }));
    expect(
      await screen.findByRole("button", { name: "Remove from saved" }),
    ).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(screen.getByRole("button", { name: "Mark as studied" }));
    await waitFor(() => {
      expect(lastCall(calls, "/study-status")?.body).toContain('"studied"');
    });
    expect(
      await screen.findByRole("button", { name: "Mark as not studied" }),
    ).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(screen.getByRole("button", { name: "4 stars" }));
    fireEvent.change(screen.getByLabelText("Write a review (optional)"), {
      target: { value: "Clear diagrams." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save rating" }));
    await waitFor(() => {
      const body =
        calls.find(
          (call) => call.method === "PUT" && call.url.includes("/rating"),
        )?.body ?? "";
      expect(body).toContain('"rating":4');
      expect(body).toContain("Clear diagrams.");
    });

    fireEvent.click(screen.getByRole("button", { name: "Report resource" }));
    await screen.findByRole("dialog", { name: "Report this resource" });
    fireEvent.click(screen.getByRole("radio", { name: "Copyright" }));
    fireEvent.change(screen.getByLabelText("Add a note (optional)"), {
      target: { value: "This looks copied." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send report" }));
    await waitFor(() => {
      expect(lastCall(calls, "/reports")?.body).toContain('"reason":"copyright"');
    });
  });

  it("posts a comment and shows empty review and comment states", async () => {
    const { calls } = renderPage({ signedIn: true, empty: true });
    await screen.findByRole("heading", { name: "Photosynthesis revision notes" });

    expect(await screen.findByText("No written reviews yet")).toBeInTheDocument();
    expect(await screen.findByText("No comments yet")).toBeInTheDocument();
    expect(await screen.findByText(/No related resources yet/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Add a comment"), {
      target: { value: "Does this cover the Calvin cycle?" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Post comment" }));
    await waitFor(() => {
      expect(
        calls.find(
          (call) => call.method === "POST" && call.url.includes("/comments"),
        )?.body,
      ).toContain("Calvin cycle");
    });
  });

  it("shows a locked state when the resource is not available", async () => {
    const { fetchMock } = api();
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).includes("/resources/resource-1")) {
        return json(problem404, 404);
      }
      return fetchMock(input, init);
    }));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={["/resources/resource-1"]}>
          <AuthProvider>
            <ToastProvider>
              <App />
            </ToastProvider>
          </AuthProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(
      await screen.findByRole("heading", { name: "This resource is not available" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to Explore" })).toBeInTheDocument();
  });

  it("retries after a server error", async () => {
    renderPage({ failFirst: true });
    const error = await screen.findByRole("heading", { name: "Resource unavailable" });
    expect(error).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("heading", { name: "Photosynthesis revision notes" }),
    ).toBeInTheDocument();
  });
});
