import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import App from "../../App";
import { AuthProvider } from "../../auth/AuthProvider";
import { ToastProvider } from "../../components/ui/Toast";
import { json, problem404, sharedCollection } from "./libraryTestData";

function mockApi(options: { missing?: boolean } = {}) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes("/auth/me")) {
      return json(
        {
          type: "about:blank",
          title: "Unauthorized",
          status: 401,
          detail: "Sign in first.",
          code: "UNAUTHENTICATED",
          request_id: "test-request",
        },
        401,
      );
    }
    if (url.includes("/collections/share/")) {
      return options.missing ? json(problem404, 404) : json({ data: sharedCollection });
    }
    return json(problem404, 404);
  });
  return fetchMock;
}

function renderShare(options: { missing?: boolean } = {}) {
  vi.stubGlobal("fetch", mockApi(options));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/collections/share/token-1"]}>
        <AuthProvider>
          <ToastProvider>
            <App />
          </ToastProvider>
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("public collection page", () => {
  it("shows a shared path to guests without edit controls", async () => {
    renderShare();
    expect(
      await screen.findByRole("heading", { name: "Board revision path" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Shared by")).toBeInTheDocument();
    expect(screen.getByText("Priya Raman")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Photosynthesis in five diagrams" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Reorder/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Remove / })).not.toBeInTheDocument();
  });

  it("copies the current link", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    renderShare();
    await screen.findByRole("heading", { name: "Board revision path" });
    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    expect(await screen.findByText("Link copied.")).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith(window.location.href);
  });

  it("shows a locked state when the share link is dead", async () => {
    renderShare({ missing: true });
    expect(
      await screen.findByRole("heading", { name: "This study path is not available" }),
    ).toBeInTheDocument();
  });
});
