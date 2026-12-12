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
  resource,
  similarSearch,
  uploadsPage,
} from "./uploadsTestData";

function api(options: { unverified?: boolean; serverError?: boolean } = {}) {
  const calls: Array<{ url: string; method: string; body: BodyInit | null }> = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = String(input);
    const method = init.method ?? "GET";
    calls.push({ url, method, body: init.body ?? null });

    if (url.includes("/auth/me")) {
      const body = structuredClone(me);
      if (options.unverified) {
        body.data.user.email_verified_at = null as unknown as string;
      }
      return json(body);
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
    if (url.includes("/resources?")) {
      return json(similarSearch);
    }
    if (url.match(/\/resources\/upload-1$/)) {
      return json({ data: resource() });
    }
    if (url.endsWith("/resources") && method === "POST") {
      if (options.serverError) {
        return json(
          {
            type: "about:blank",
            title: "Validation failed",
            status: 422,
            detail: "Check the highlighted fields.",
            code: "VALIDATION_FAILED",
            request_id: "test-request",
            errors: [{ field: "title", message: "That title is blocked." }],
          },
          422,
        );
      }
      return json({ data: resource() }, 201);
    }
    if (url.includes("/me/uploads")) {
      return json(uploadsPage());
    }
    return json(problem404, 404);
  });
  return { fetchMock, calls };
}

function renderPage(options: { unverified?: boolean; serverError?: boolean } = {}) {
  const mock = api(options);
  vi.stubGlobal("fetch", mock.fetchMock);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/upload"]}>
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

function fillDetails() {
  fireEvent.change(screen.getByLabelText("Title"), {
    target: { value: "Photosynthesis revision notes" },
  });
  fireEvent.change(screen.getByLabelText("Description"), {
    target: {
      value: "A one-page summary of light and dark reactions with clear diagrams.",
    },
  });
  fireEvent.change(screen.getByLabelText("Subject"), {
    target: { value: "cat-science" },
  });
  fireEvent.change(screen.getByLabelText("Grade"), {
    target: { value: "10" },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("upload page", () => {
  it("requires a verified email", async () => {
    renderPage({ unverified: true });
    expect(
      await screen.findByRole("heading", { name: "Verify your email to upload" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Verify email" })).toHaveAttribute(
      "href",
      "/verify-email",
    );
  });

  it("validates each step before moving on", async () => {
    renderPage();
    await screen.findByRole("heading", { name: "Tell learners what this is" });

    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByText("Use a title with 3 to 140 characters.")).toBeInTheDocument();
    expect(
      screen.getByText("Describe the resource in 20 to 5,000 characters."),
    ).toBeInTheDocument();
    expect(screen.getByText("Choose a subject.")).toBeInTheDocument();
    expect(screen.getByText("Choose a grade from 1 to 12.")).toBeInTheDocument();

    fillDetails();
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(
      await screen.findByRole("heading", { name: "Add the file or video" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByText("Choose a file to upload.")).toBeInTheDocument();
  });

  it("warns about a similar existing title without blocking the upload", async () => {
    renderPage();
    await screen.findByRole("heading", { name: "Tell learners what this is" });

    fireEvent.change(screen.getByLabelText("Title"), {
      target: { value: "Photosynthesis revision notes" },
    });

    const warning = await screen.findByText(
      "A resource with a very similar title already exists.",
    );
    expect(warning).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Photosynthesis revision notes" })).toHaveAttribute(
      "href",
      "/resources/existing-1",
    );
    expect(screen.getByRole("button", { name: "Continue" })).toBeEnabled();
  });

  it("uploads a file and shows the pending outcome", async () => {
    const { calls } = renderPage();
    await screen.findByRole("heading", { name: "Tell learners what this is" });
    fillDetails();
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    const file = new File(["%PDF-1.4\n"], "notes.pdf", {
      type: "application/pdf",
    });
    fireEvent.change(screen.getByLabelText("Resource file"), {
      target: { files: [file] },
    });
    expect(await screen.findByText("notes.pdf")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    expect(
      await screen.findByRole("heading", { name: "Check before you send it" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Grade 10")).toBeInTheDocument();
    expect(screen.getByText("Science")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Upload resource" }));
    await waitFor(() => {
      const upload = calls.find(
        (call) => call.method === "POST" && call.url.endsWith("/resources"),
      );
      expect(upload).toBeTruthy();
      expect(upload?.body).toBeInstanceOf(FormData);
      const form = upload?.body as FormData;
      expect(form.get("title")).toBe("Photosynthesis revision notes");
      expect(form.get("grade")).toBe("10");
    });
    expect(
      await screen.findByRole("heading", { name: "Sent for review" }),
    ).toBeInTheDocument();
  });

  it("accepts an allowed video link", async () => {
    const { calls } = renderPage();
    await screen.findByRole("heading", { name: "Tell learners what this is" });
    fillDetails();
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    fireEvent.click(screen.getByRole("button", { name: "Add a video link" }));
    fireEvent.change(screen.getByLabelText("Video URL"), {
      target: { value: "https://www.youtube.com/watch?v=abc123" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    fireEvent.click(screen.getByRole("button", { name: "Upload resource" }));

    await waitFor(() => {
      const upload = calls.find(
        (call) => call.method === "POST" && call.url.endsWith("/resources"),
      );
      expect(JSON.parse(String(upload?.body))).toMatchObject({
        external_url: "https://www.youtube.com/watch?v=abc123",
        title: "Photosynthesis revision notes",
      });
    });
  });

  it("shows a server field error and returns to the details step", async () => {
    renderPage({ serverError: true });
    await screen.findByRole("heading", { name: "Tell learners what this is" });
    fillDetails();
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    const file = new File(["%PDF-1.4\n"], "notes.pdf", {
      type: "application/pdf",
    });
    fireEvent.change(screen.getByLabelText("Resource file"), {
      target: { files: [file] },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    fireEvent.click(screen.getByRole("button", { name: "Upload resource" }));

    expect(await screen.findByText("That title is blocked.")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Tell learners what this is" }),
    ).toBeInTheDocument();
  });
});
