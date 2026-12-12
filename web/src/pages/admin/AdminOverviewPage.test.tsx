import { fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  json,
  overview,
  problem,
  renderAdmin,
} from "./adminTestData";

afterEach(() => {
  vi.unstubAllGlobals();
});

function overviewHandler() {
  return (url: string) =>
    url.includes("/admin/overview") ? json(overview) : undefined;
}

describe("admin overview", () => {
  it("shows workload tiles, the chart and the top lists", async () => {
    const { calls } = renderAdmin("/admin", "admin", overviewHandler());

    expect(
      await screen.findByRole("heading", { name: "Admin overview" }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Pending reviews")).toBeInTheDocument();
    expect(screen.getByText("Open reports")).toBeInTheDocument();
    expect(screen.getByText("Published resources")).toBeInTheDocument();
    expect(screen.getByText("Contributors")).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: /Views and downloads/ }),
    ).toBeInTheDocument();
    expect(screen.getByText("Python loops from zero")).toBeInTheDocument();
    expect(screen.getByText("algebra")).toBeInTheDocument();
    expect(screen.getByText("quantum")).toBeInTheDocument();
    expect(screen.getByText("Nina Patel")).toBeInTheDocument();
    expect(
      calls.some((call) => call.url.includes("/admin/overview")),
    ).toBe(true);
  });

  it("shows loading skeletons while the overview is fetched", async () => {
    renderAdmin(
      "/admin",
      "admin",
      () => new Promise<Response>(() => undefined),
    );
    expect(
      await screen.findByLabelText("Loading admin overview"),
    ).toBeInTheDocument();
  });

  it("shows empty copy when the lists have no rows", async () => {
    const empty = {
      data: {
        ...overview.data,
        top_resources: [],
        top_searches: [],
        no_result_searches: [],
        active_contributors: [],
      },
    };
    renderAdmin("/admin", "moderator", (url) =>
      url.includes("/admin/overview") ? json(empty) : undefined,
    );
    expect(
      await screen.findByText("No published resources yet."),
    ).toBeInTheDocument();
    expect(screen.getByText("No searches recorded yet.")).toBeInTheDocument();
    expect(screen.getByText("No empty searches in this window.")).toBeInTheDocument();
    expect(screen.getByText("No published contributors yet.")).toBeInTheDocument();
  });

  it("lets a failed overview retry", async () => {
    let failed = false;
    renderAdmin("/admin", "moderator", (url) => {
      if (!url.includes("/admin/overview")) {
        return undefined;
      }
      if (!failed) {
        failed = true;
        return problem("Overview could not load.");
      }
      return json(overview);
    });

    expect(await screen.findByText("Overview unavailable")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Python loops from zero")).toBeInTheDocument();
  });

  it("locks the admin area for students", async () => {
    const { calls } = renderAdmin("/admin", "student", overviewHandler());
    expect(
      await screen.findByRole("heading", { name: "Staff only" }),
    ).toBeInTheDocument();
    expect(
      calls.some((call) => call.url.includes("/admin/overview")),
    ).toBe(false);
  });
});
