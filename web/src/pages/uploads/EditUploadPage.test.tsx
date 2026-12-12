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
  problem404,
  publishedUpload,
} from "./uploadsTestData";

function api(options: { missing?: boolean; owner?: string } = {}) {
  const calls: Array<{ url: string; method: string; body: BodyInit | null }> = [];
  let current: Record<string, unknown> = {
    ...publishedUpload,
    saved: false,
    study_status: "not_studied",
    my_rating: null,
    share_url: "/resources/upload-live",
  };
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = String(input);
    const method = init.method ?? "GET";
    calls.push({ url, method, body: init.body ?? null });

    if (url.includes("/auth/me")) {
      return json(me);
    }
    if (url.includes("/auth/csrf")) {
      return json({ data: { csrf_token: "test-token" } });
    }
    if (url.includes("/categories")) {
      return json(categoryList);
    }
    if (url.endsWith("/meta")) {
      return json(meta);
    }
    if (url.match(/\/resources\/upload-live$/) && method === "PATCH") {
      current = {
        ...publishedUpload,
        status: "pending",
        published_at: null,
        review_note: null,
        warnings: ["A resource with a very similar title already exists."],
        saved: false,
        study_status: "not_studied",
        my_rating: null,
      };
      return json({
        data: {
          ...publishedUpload,
          status: "pending",
          warnings: ["A resource with a very similar title already exists."],
        },
      });
    }
    if (url.match(/\/resources\/upload-live$/)) {
      if (options.missing) {
        return json(problem404, 404);
      }
      if (options.owner) {
        return json({ data: { ...current, owner_id: options.owner } });
      }
      return json({ data: current });
    }
    return json(problem404, 404);
  });
  return { fetchMock, calls };
}

function renderPage(options: { missing?: boolean; owner?: string } = {}) {
  const mock = api(options);
  vi.stubGlobal("fetch", mock.fetchMock);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/uploads/upload-live/edit"]}>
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

describe("edit upload page", () => {
  it("prefills the current details", async () => {
    renderPage();
    expect(
      await screen.findByRole("heading", { name: "Cell structure flashcards" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toHaveValue("Cell structure flashcards");
    expect(screen.getByLabelText("Subject")).toHaveValue("cat-science");
    expect(screen.getByLabelText("Grade")).toHaveValue("10");
  });

  it("warns that replacing a published file restarts review", async () => {
    renderPage();
    await screen.findByRole("heading", { name: "Cell structure flashcards" });

    const file = new File(["%PDF-1.7\n"], "new-notes.pdf", {
      type: "application/pdf",
    });
    fireEvent.change(screen.getByLabelText("Resource file"), {
      target: { files: [file] },
    });

    expect(
      await screen.findByText(
        "Replacing the file sends this resource back for review.",
      ),
    ).toBeInTheDocument();
  });

  it("saves metadata and file, then shows the pending outcome", async () => {
    const { calls } = renderPage();
    await screen.findByRole("heading", { name: "Cell structure flashcards" });

    fireEvent.change(screen.getByLabelText("Title"), {
      target: { value: "Cell structure flashcards v2" },
    });
    const file = new File(["%PDF-1.7\n"], "new-notes.pdf", {
      type: "application/pdf",
    });
    fireEvent.change(screen.getByLabelText("Resource file"), {
      target: { files: [file] },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      const patch = calls.find(
        (call) => call.method === "PATCH" && call.url.endsWith("/resources/upload-live"),
      );
      expect(patch).toBeTruthy();
      const form = patch?.body as FormData;
      expect(form.get("title")).toBe("Cell structure flashcards v2");
      expect((form.get("file") as File).name).toBe("new-notes.pdf");
    });
    expect(
      await screen.findByRole("heading", { name: "Sent for review" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("A resource with a very similar title already exists."),
    ).toBeInTheDocument();
  });

  it("locks the form when the upload belongs to someone else", async () => {
    renderPage({ owner: "another-user" });
    expect(
      await screen.findByRole("heading", { name: "This upload is not yours to edit" }),
    ).toBeInTheDocument();
  });

  it("shows a locked state for a missing upload", async () => {
    renderPage({ missing: true });
    expect(
      await screen.findByRole("heading", { name: "Upload not available" }),
    ).toBeInTheDocument();
  });

  it("validates empty details before saving", async () => {
    renderPage();
    await screen.findByRole("heading", { name: "Cell structure flashcards" });
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "ab" } });
    fireEvent.change(screen.getByLabelText("Description"), {
      target: { value: "short" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(screen.getByText("Use a title with 3 to 140 characters.")).toBeInTheDocument();
    expect(
      screen.getByText("Describe the resource in 20 to 5,000 characters."),
    ).toBeInTheDocument();
  });
});
