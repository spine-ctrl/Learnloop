import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  auditRows,
  json,
  problem,
  renderAdmin,
  reportPage,
  reports,
  resolvedReport,
} from "./adminTestData";

afterEach(() => {
  vi.unstubAllGlobals();
});

function reportHandler(items = reports) {
  return (url: string, method: string) => {
    if (method === "GET" && url.includes("/admin/reports")) {
      return json(reportPage(items));
    }
    if (method === "GET" && url.includes("/admin/audit")) {
      return json(auditRows);
    }
    if (method === "PATCH") {
      return json({ data: resolvedReport });
    }
    if (method === "POST") {
      return json({ data: {} });
    }
    return undefined;
  };
}

describe("reports inbox", () => {
  it("lists reports with their reason and reporter", async () => {
    renderAdmin("/admin/reports", "moderator", reportHandler());

    expect(
      await screen.findByRole("heading", { name: "Reports inbox" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("link", { name: "Forces and motion problem set" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Ravi Shah/)).toBeInTheDocument();
    expect(screen.getByText(/Broken File/)).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Recent audit actions" }),
    ).not.toBeInTheDocument();
  });

  it("shows the audit trail only to admins", async () => {
    renderAdmin("/admin/reports", "admin", reportHandler());
    expect(
      await screen.findByRole("heading", { name: "Recent audit actions" }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Change Role")).toBeInTheDocument();
    expect(screen.getByText("student -> moderator")).toBeInTheDocument();
  });

  it("filters reports by status", async () => {
    const { calls } = renderAdmin("/admin/reports", "moderator", reportHandler());
    await screen.findByRole("link", { name: "Forces and motion problem set" });
    fireEvent.click(screen.getByRole("tab", { name: "Reviewing" }));
    await waitFor(() => {
      expect(
        calls.some(
          (call) =>
            call.method === "GET" &&
            call.url.includes("/admin/reports") &&
            call.url.includes("status=reviewing"),
        ),
      ).toBe(true);
    });
  });

  it("shows the empty state when the inbox has no open reports", async () => {
    renderAdmin("/admin/reports", "moderator", (url) =>
      url.includes("/admin/reports") ? json(reportPage([])) : undefined,
    );
    expect(await screen.findByText("No open reports")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "See all reports" }),
    ).toBeInTheDocument();
  });

  it("shows an error and retries the inbox", async () => {
    let attempts = 0;
    renderAdmin("/admin/reports", "moderator", (url) => {
      if (!url.includes("/admin/reports")) {
        return undefined;
      }
      attempts += 1;
      return attempts === 1 ? problem("Reports could not load.") : json(reportPage());
    });
    expect(await screen.findByText("Reports unavailable")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("link", { name: "Forces and motion problem set" }),
    ).toBeInTheDocument();
  });

  it("resolves a report and sends its note", async () => {
    const { calls } = renderAdmin("/admin/reports", "moderator", reportHandler());

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Review Forces and motion problem set",
      }),
    );
    const dialog = await screen.findByRole("dialog", { name: "Report decision" });
    fireEvent.change(
      within(dialog).getByLabelText("Decision note or resource reason"),
      { target: { value: "The contributor uploaded a working file." } },
    );
    fireEvent.click(within(dialog).getByRole("button", { name: "Resolve" }));

    await waitFor(() => {
      const call = calls.find(
        (item) =>
          item.method === "PATCH" &&
          item.url.includes("/admin/reports/report-1"),
      );
      expect(call).toBeTruthy();
      expect(call?.body).toContain("resolved");
      expect(call?.body).toContain("working file");
    });
    expect(await screen.findByText("Report resolved.")).toBeInTheDocument();
  });

  it("requires a note before dismissing a report", async () => {
    const { calls } = renderAdmin("/admin/reports", "moderator", reportHandler());

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Review Forces and motion problem set",
      }),
    );
    const dialog = await screen.findByRole("dialog", { name: "Report decision" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Dismiss" }));

    expect(
      within(dialog).getByText("A dismissal needs a note explaining why."),
    ).toBeInTheDocument();
    expect(calls.some((call) => call.method === "PATCH")).toBe(false);

    fireEvent.change(
      within(dialog).getByLabelText("Decision note or resource reason"),
      { target: { value: "The file opens correctly on desktop." } },
    );
    fireEvent.click(within(dialog).getByRole("button", { name: "Dismiss" }));

    await waitFor(() => {
      const call = calls.find(
        (item) =>
          item.method === "PATCH" &&
          item.url.includes("/admin/reports/report-1"),
      );
      expect(call?.body).toContain("dismissed");
    });
  });

  it("hides a reported resource with the typed reason", async () => {
    const { calls } = renderAdmin("/admin/reports", "moderator", reportHandler());

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Review Forces and motion problem set",
      }),
    );
    const dialog = await screen.findByRole("dialog", { name: "Report decision" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Hide resource" }));
    expect(
      within(dialog).getByText("Add a reason before changing the resource."),
    ).toBeInTheDocument();

    fireEvent.change(
      within(dialog).getByLabelText("Decision note or resource reason"),
      { target: { value: "File is unusable until replaced." } },
    );
    fireEvent.click(within(dialog).getByRole("button", { name: "Hide resource" }));

    await waitFor(() => {
      const call = calls.find(
        (item) =>
          item.method === "POST" &&
          item.url.includes("/admin/resources/res-forces/hide"),
      );
      expect(call).toBeTruthy();
      expect(call?.body).toContain("unusable");
    });
    expect(
      await screen.findByText("“Forces and motion problem set” is hidden."),
    ).toBeInTheDocument();
  });

  it("shows the stored decision on resolved reports", async () => {
    renderAdmin("/admin/reports", "moderator", reportHandler([resolvedReport]));
    expect(await screen.findByText("The file was replaced and works now.")).toBeInTheDocument();
    expect(
      screen.getByText(
        (_, node) =>
          node?.tagName === "P" &&
          Boolean(node.textContent?.includes("Resolved by Maya Joshi")),
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Review Forces and motion problem set" }),
    ).not.toBeInTheDocument();
  });
});
