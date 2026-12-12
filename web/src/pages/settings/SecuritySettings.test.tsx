import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { renderSettings } from "./settingsTestUtils";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("security settings", () => {
  it("lists sessions and signs out another device", async () => {
    const { calls } = renderSettings();
    fireEvent.click(await screen.findByRole("tab", { name: "Security" }));
    expect(await screen.findByText("This device")).toBeInTheDocument();
    expect(screen.getByText("Pixel 7")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Sign out Android session" }));
    await waitFor(() => {
      expect(
        calls.some(
          (call) => call.method === "DELETE" && call.url.endsWith("/auth/sessions/s2"),
        ),
      ).toBe(true);
    });
    expect(await screen.findByText("Session signed out.")).toBeInTheDocument();
  });

  it("validates and changes the password", async () => {
    const { calls } = renderSettings();
    fireEvent.click(await screen.findByRole("tab", { name: "Security" }));
    fireEvent.change(await screen.findByLabelText("Current password"), {
      target: { value: "OldPass123!" },
    });
    fireEvent.change(screen.getByLabelText("New password"), {
      target: { value: "NewPass123!" },
    });
    fireEvent.change(screen.getByLabelText("Confirm new password"), {
      target: { value: "Mismatch1!" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Change password" }));
    expect(await screen.findByText("Passwords do not match.")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Confirm new password"), {
      target: { value: "NewPass123!" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Change password" }));
    await waitFor(() => {
      expect(
        calls.some(
          (call) =>
            call.method === "POST" && call.url.endsWith("/auth/password/change"),
        ),
      ).toBe(true);
    });
    expect(await screen.findByText("Password changed.")).toBeInTheDocument();
  });

  it("shows session loading errors with retry", async () => {
    renderSettings({ failSessionsOnce: true });
    fireEvent.click(await screen.findByRole("tab", { name: "Security" }));
    expect(
      await screen.findByRole("heading", { name: "Sessions unavailable" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("This device")).toBeInTheDocument();
  });

  it("shows an empty session state", async () => {
    renderSettings({ emptySessions: true });
    fireEvent.click(await screen.findByRole("tab", { name: "Security" }));
    expect(
      await screen.findByRole("heading", { name: "No active sessions" }),
    ).toBeInTheDocument();
  });
});
