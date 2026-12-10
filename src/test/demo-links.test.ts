// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

const { getDb, ensureDatabase, getSettings, demoTourEnabled } = vi.hoisted(() => ({
  getDb: vi.fn(),
  ensureDatabase: vi.fn(),
  getSettings: vi.fn(),
  demoTourEnabled: vi.fn(),
}));

vi.mock("@/server/db", () => ({ getDb, ensureDatabase }));
vi.mock("@/server/settings", () => ({ getSettings, demoTourEnabled }));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const builder = {
      validator: () => builder,
      handler: (handler: (...args: never[]) => unknown) => handler,
    };
    return builder;
  },
}));

import { demoLinksFn } from "@/lib/admin-api";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

getDb.mockResolvedValue({});

describe("demo settings and sales links", () => {
  it("derives default sales URLs from the configured product and sales base", async () => {
    vi.stubEnv("DEMO_SALES_BASE", "https://www.unccode.site");
    vi.stubEnv("LICENSE_PRODUCT", "petpals123");
    getSettings.mockResolvedValue({ store_demo: { purchaseUrl: "", hostingUrl: "" } });

    await expect(demoLinksFn()).resolves.toEqual({
      purchaseUrl: "https://www.unccode.site/store/petpals123",
      hostingUrl: "https://www.unccode.site/hosting",
    });
  });

  it("prefers explicit saved sales URLs", async () => {
    getSettings.mockResolvedValue({
      store_demo: {
        purchaseUrl: "https://shop.example/buy",
        hostingUrl: "https://shop.example/host",
      },
    });

    await expect(demoLinksFn()).resolves.toEqual({
      purchaseUrl: "https://shop.example/buy",
      hostingUrl: "https://shop.example/host",
    });
  });
});
