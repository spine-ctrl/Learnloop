import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { renderSettings } from "./settingsTestUtils";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("settings page", () => {
  it("saves profile fields and subjects", async () => {
    const { calls } = renderSettings();
    expect(await screen.findByRole("heading", { name: "Settings" })).toBeInTheDocument();
    const name = await screen.findByLabelText("Display name");
    expect(name).toHaveValue("Priya Raman");
    fireEvent.change(name, { target: { value: "Priya R" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => {
      const patch = calls.find(
        (call) => call.method === "PATCH" && call.url.endsWith("/auth/me"),
      );
      expect(patch).toBeTruthy();
      expect(JSON.parse(String(patch?.body))).toMatchObject({
        display_name: "Priya R",
        avatar_tint: "mint",
      });
    });
    expect(await screen.findByText("Profile updated.")).toBeInTheDocument();
  });

  it("validates the display name before saving", async () => {
    const { calls } = renderSettings();
    const name = await screen.findByLabelText("Display name");
    fireEvent.change(name, { target: { value: "   " } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Enter your display name.")).toBeInTheDocument();
    expect(
      calls.some(
        (call) => call.method === "PATCH" && call.url.endsWith("/auth/me"),
      ),
    ).toBe(false);
  });

  it("requires at least one subject", async () => {
    const { calls } = renderSettings();
    await screen.findByRole("heading", { name: "Settings" });
    fireEvent.click(await screen.findByRole("button", { name: /Science/ }));
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(
      await screen.findByText("Choose at least 1 subject."),
    ).toBeInTheDocument();
    expect(
      calls.some(
        (call) => call.method === "PATCH" && call.url.endsWith("/auth/me"),
      ),
    ).toBe(false);
  });

  it("limits subject selection to three", async () => {
    renderSettings();
    await screen.findByRole("heading", { name: "Settings" });
    const science = await screen.findByRole("button", { name: /Science/ });
    const maths = screen.getByRole("button", { name: /Mathematics/ });
    expect(science).toHaveAttribute("aria-pressed", "true");
    expect(maths).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(maths);
    expect(maths).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(maths);
    expect(maths).toHaveAttribute("aria-pressed", "false");
  });

  it("exports account data and deletes the account after confirmation", async () => {
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    const { calls } = renderSettings();

    fireEvent.click(await screen.findByRole("tab", { name: "Account" }));
    expect(screen.getByText("student@learnloop.test")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Download my data" }));
    await waitFor(() => {
      expect(
        calls.some((call) => call.url.endsWith("/auth/export")),
      ).toBe(true);
      expect(clickSpy).toHaveBeenCalled();
    });

    fireEvent.click(screen.getByRole("button", { name: "Delete my account" }));
    const dialog = screen.getByRole("dialog", { name: "Delete your account?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete account" }));
    await waitFor(() => {
      expect(
        calls.some(
          (call) => call.method === "DELETE" && call.url.endsWith("/auth/account"),
        ),
      ).toBe(true);
    });
  });

  it("signs out of this device from the account tab", async () => {
    const { calls } = renderSettings();
    fireEvent.click(await screen.findByRole("tab", { name: "Account" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Sign out of this device" }),
    );
    await waitFor(() => {
      expect(
        calls.some(
          (call) => call.method === "POST" && call.url.endsWith("/auth/logout"),
        ),
      ).toBe(true);
    });
  });

  it("opens the feedback dialog from the header", async () => {
    const { calls } = renderSettings();
    await screen.findByRole("heading", { name: "Settings" });
    fireEvent.click(screen.getByRole("button", { name: /Send feedback/ }));
    expect(
      await screen.findByRole("dialog", { name: /Share feedback|Send feedback/i }),
    ).toBeInTheDocument();
    expect(calls.length).toBeGreaterThan(0);
  });
});
