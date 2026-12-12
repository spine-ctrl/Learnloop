import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { vi } from "vitest";

import App from "../../App";
import { AuthProvider } from "../../auth/AuthProvider";
import { ToastProvider } from "../../components/ui/Toast";

export const me = {
  data: {
    user: {
      id: "viewer-1",
      email: "student@learnloop.test",
      role: "student",
      status: "active",
      email_verified_at: "2026-11-01T10:00:00",
      created_at: "2026-11-01T10:00:00",
    },
    profile: {
      display_name: "Priya Raman",
      bio: "Revision notes and diagrams.",
      grade: 10,
      language: "English",
      board: "CBSE",
      locality: "Pune",
      school: null,
      avatar_tint: "mint",
    },
    subjects: [
      { id: "cat-1", name: "Science", slug: "science", tint: "mint" },
    ],
    onboarding_complete: true,
  },
};

const categories = {
  data: [
    {
      id: "cat-1",
      name: "Science",
      slug: "science",
      description: null,
      icon: null,
      tint: "mint",
      sort_order: 1,
      active: true,
      published_count: 4,
    },
    {
      id: "cat-2",
      name: "Mathematics",
      slug: "mathematics",
      description: null,
      icon: null,
      tint: "sky",
      sort_order: 2,
      active: true,
      published_count: 3,
    },
  ],
  meta: { page: 1, page_size: 50, total: 2, total_pages: 1 },
};

const sessionCurrent = {
  id: "s1",
  client_type: "web",
  user_agent: "Firefox on Linux",
  created_at: "2026-11-20T10:00:00",
  last_used_at: "2026-12-01T10:00:00",
  expires_at: "2026-12-20T10:00:00",
  current: true,
};

const sessionOther = {
  id: "s2",
  client_type: "android",
  user_agent: "Pixel 7",
  created_at: "2026-11-10T10:00:00",
  last_used_at: null,
  expires_at: "2026-11-17T10:00:00",
  current: false,
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const problem500 = {
  type: "about:blank",
  title: "Server error",
  status: 500,
  detail: "Sessions could not load.",
  code: "SERVER_ERROR",
  request_id: "test-request",
};

export function mockApi(
  options: { failSessionsOnce?: boolean; emptySessions?: boolean } = {},
) {
  const calls: Array<{ url: string; method: string; body: string | null }> = [];
  let sessionsFailed = false;
  let deleted = false;
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = String(input);
    const method = init.method ?? "GET";
    calls.push({ url, method, body: init.body ? String(init.body) : null });

    if (url.includes("/auth/csrf")) {
      return json({ data: { csrf_token: "test-token" } });
    }
    if (method === "DELETE" && url.endsWith("/auth/account")) {
      deleted = true;
      return json({ data: { message: "Account deleted." } });
    }
    if (url.includes("/auth/me/subjects")) {
      return json({ data: { message: "Subjects updated." } });
    }
    if (url.includes("/auth/me")) {
      if (deleted) {
        return json({ ...problem500, status: 401, code: "UNAUTHENTICATED" }, 401);
      }
      if (method === "PATCH") {
        return json({ data: { message: "Profile updated." } });
      }
      return json(me);
    }
    if (url.includes("/me/updates/count")) {
      return json({ data: { count: 0 } });
    }
    if (url.includes("/categories")) {
      return json(categories);
    }
    if (url.includes("/auth/sessions/revoke-all")) {
      return json({ data: { message: "Other sessions revoked." } });
    }
    if (url.match(/\/auth\/sessions\/[^/]+$/) && method === "DELETE") {
      return json({ data: { message: "Session revoked." } });
    }
    if (url.includes("/auth/sessions")) {
      if (options.failSessionsOnce && !sessionsFailed) {
        sessionsFailed = true;
        return json(problem500, 500);
      }
      const data = options.emptySessions ? [] : [sessionCurrent, sessionOther];
      return json({ data });
    }
    if (url.includes("/auth/password/change")) {
      return json({ data: { message: "Password changed." } });
    }
    if (url.includes("/auth/export")) {
      return json({ data: { user: { id: "viewer-1" }, saved_items: [] } });
    }
    if (method === "GET" && url.includes("/resources/recent")) {
      return json({ data: [], meta: { page: 1, page_size: 4, total: 0, total_pages: 1 } });
    }
    return json({ data: { message: "Saved." } });
  });
  return { fetchMock, calls };
}

export function renderSettings(
  options: { failSessionsOnce?: boolean; emptySessions?: boolean } = {},
) {
  const mock = mockApi(options);
  vi.stubGlobal("fetch", mock.fetchMock);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/settings"]}>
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
