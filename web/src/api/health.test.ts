import { afterEach, describe, expect, it, vi } from "vitest";

import { getHealth } from "./health";

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

describe("health API client", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("parses a valid health response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse({ data: { status: "ok", database: "connected" } }),
      ),
    );

    await expect(getHealth()).resolves.toEqual({
      data: { status: "ok", database: "connected" },
    });
  });

  it("rejects a response with the wrong shape", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse({ data: { status: "ok" } })),
    );

    await expect(getHealth()).rejects.toThrow();
  });
});
