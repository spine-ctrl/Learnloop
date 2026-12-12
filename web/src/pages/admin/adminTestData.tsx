import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { vi } from "vitest";

import App from "../../App";
import { AuthProvider } from "../../auth/AuthProvider";
import { ToastProvider } from "../../components/ui/Toast";
import { me, type Role } from "./adminFixtures";

export {
  auditRows,
  me,
  overview,
  queueItems,
  queuePage,
  reportPage,
  reports,
  resolvedReport,
  resourceDetail,
} from "./adminFixtures";
export type { Role } from "./adminFixtures";

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export function problem(detail = "Server error"): Response {
  return json(
    {
      type: "about:blank",
      title: "Server error",
      status: 500,
      detail,
      code: "SERVER_ERROR",
      request_id: "test-request",
    },
    500,
  );
}

export type Handler = (
  url: string,
  method: string,
  init: RequestInit,
) => Response | Promise<Response> | undefined;

export function renderAdmin(path: string, role: Role, handler: Handler) {
  const calls: Array<{ url: string; method: string; body: string | null }> = [];
  const fetchMock = vi.fn(
    async (input: RequestInfo | URL, init: RequestInit = {}) => {
      const url = String(input);
      const method = (init.method ?? "GET").toUpperCase();
      calls.push({ url, method, body: init.body ? String(init.body) : null });

      if (url.includes("/auth/csrf")) {
        return json({ data: { csrf_token: "test-token" } });
      }
      if (url.includes("/auth/me")) {
        return json(me(role));
      }
      if (url.includes("/me/updates/count")) {
        return json({ data: { count: 0 } });
      }
      const custom = handler(url, method, init);
      if (custom) {
        return custom;
      }
      return json({ data: [] });
    },
  );
  vi.stubGlobal("fetch", fetchMock);

  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <AuthProvider>
          <ToastProvider>
            <App />
          </ToastProvider>
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { ...view, calls, fetchMock };
}
