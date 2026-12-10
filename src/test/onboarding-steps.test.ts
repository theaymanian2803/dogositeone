import { describe, expect, it, vi } from "vitest";

import {
  ONBOARDING_KEY,
  ONBOARDING_RESTART_EVENT,
  TOUR_STEPS,
  restartOnboarding,
  tourSteps,
} from "@/lib/onboarding";

describe("tourSteps", () => {
  it("always puts the licensing card last in demo mode", () => {
    const steps = tourSteps({ demo: true, writeAllowed: true });
    expect(steps.at(-1)?.id).toBe("activate");
    expect(steps).toHaveLength(TOUR_STEPS.length);
  });

  it("removes the licensing card for an already-writable regular install", () => {
    expect(
      tourSteps({ demo: false, writeAllowed: true }).some((step) => step.panel === "license"),
    ).toBe(false);
  });

  it("keeps the licensing card last when a regular install is read-only", () => {
    expect(tourSteps({ demo: false, writeAllowed: false }).at(-1)?.id).toBe("activate");
  });
});

describe("restartOnboarding", () => {
  it("clears the onboarding flag and dispatches a restart event", () => {
    localStorage.setItem(ONBOARDING_KEY, "1");
    const listener = vi.fn();
    window.addEventListener(ONBOARDING_RESTART_EVENT, listener);

    restartOnboarding();

    expect(localStorage.getItem(ONBOARDING_KEY)).toBeNull();
    expect(listener).toHaveBeenCalledOnce();
    window.removeEventListener(ONBOARDING_RESTART_EVENT, listener);
  });
});
