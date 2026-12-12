import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  json,
  problem,
  queueItems,
  queuePage,
  renderAdmin,
  resourceDetail,
} from "./adminTestData";

afterEach(() => {
  vi.unstubAllGlobals();
});

function queueHandler(itemStatus = "pending") {
  return (url: string, method: string) => {
    if (method === "GET" && url.includes("/admin/moderation")) {
      return json(
        queuePage(
          queueItems.map((item) => ({ ...item, status: itemStatus })),
        ),
      );
    }
    if (method === "GET" && url.includes("/resources/")) {
      return json({ data: resourceDetail() });
    }
    if (method === "POST") {
      return json({ data: {} });
    }
    return undefined;
  };
}

describe("moderation queue", () => {
  it("lists uploads and filters by status", async () => {
    const { calls } = renderAdmin(
      "/admin/moderation",
      "moderator",
      queueHandler(),
    );

    expect(
      await screen.findByRole("heading", { name: "Moderation queue" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText("Pending science lab safety sheet"),
    ).toBeInTheDocument();
    expect(screen.getByText("Pending poem analysis notes")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Rejected" }));
    await waitFor(() => {
      expect(
        calls.some(
          (call) =>
            call.method === "GET" &&
            call.url.includes("/admin/moderation") &&
            call.url.includes("status=rejected"),
        ),
      ).toBe(true);
    });
  });

  it("shows the empty state when the queue has no rows", async () => {
    renderAdmin("/admin/moderation", "moderator", (url) =>
      url.includes("/admin/moderation") ? json(queuePage([])) : undefined,
    );
    expect(await screen.findByText("No uploads waiting")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "See the whole queue" }),
    ).toBeInTheDocument();
  });

  it("shows a skeleton while the queue loads", async () => {
    renderAdmin(
      "/admin/moderation",
      "moderator",
      () => new Promise<Response>(() => undefined),
    );
    expect(
      await screen.findByLabelText("Loading moderation queue"),
    ).toBeInTheDocument();
  });

  it("shows an error with a working retry", async () => {
    let attempts = 0;
    renderAdmin("/admin/moderation", "moderator", (url) => {
      if (!url.includes("/admin/moderation")) {
        return undefined;
      }
      attempts += 1;
      return attempts === 1 ? problem("Queue could not load.") : json(queuePage());
    });

    expect(await screen.findByText("Queue unavailable")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByText("Pending science lab safety sheet"),
    ).toBeInTheDocument();
  });

  it("opens the checklist and approves a reviewed upload", async () => {
    const { calls } = renderAdmin(
      "/admin/moderation",
      "moderator",
      queueHandler(),
    );

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Review Pending science lab safety sheet",
      }),
    );

    const dialog = await screen.findByRole("dialog", { name: "Review upload" });
    expect(
      await within(dialog).findByText("A draft safety checklist waiting for a first review."),
    ).toBeInTheDocument();

    const approve = within(dialog).getByRole("button", { name: "Approve" });
    expect(approve).toBeDisabled();

    for (const label of [
      "The title matches what the resource contains.",
      "The description is clear and written in the contributor's own words.",
      "I opened the file or link and it works.",
      "It is appropriate for the chosen grade.",
    ]) {
      fireEvent.click(within(dialog).getByLabelText(label));
    }
    expect(approve).toBeEnabled();
    fireEvent.click(approve);

    await waitFor(() => {
      expect(
        calls.some(
          (call) =>
            call.method === "POST" &&
            call.url.includes("/admin/resources/res-pending/approve"),
        ),
      ).toBe(true);
    });
    expect(
      await screen.findByText("“Pending science lab safety sheet” is published."),
    ).toBeInTheDocument();
  });

  it("requires a note before rejecting an upload", async () => {
    const { calls } = renderAdmin(
      "/admin/moderation",
      "moderator",
      queueHandler(),
    );

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Review Pending science lab safety sheet",
      }),
    );
    const dialog = await screen.findByRole("dialog", { name: "Review upload" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Reject" }));

    expect(
      within(dialog).getByText(
        "Add a short note so the contributor knows what to do next.",
      ),
    ).toBeInTheDocument();
    expect(
      calls.some((call) => call.url.includes("/reject")),
    ).toBe(false);

    fireEvent.change(
      within(dialog).getByLabelText("Note to the contributor"),
      { target: { value: "Please add the source for this worksheet." } },
    );
    fireEvent.click(within(dialog).getByRole("button", { name: "Reject" }));

    await waitFor(() => {
      expect(
        calls.some(
          (call) =>
            call.method === "POST" &&
            call.url.includes("/admin/resources/res-pending/reject"),
        ),
      ).toBe(true);
    });
  });
});
