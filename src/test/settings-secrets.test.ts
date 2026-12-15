import { describe, expect, it } from "vitest";

import { getSettings } from "@/server/settings";

function clientWith(rows: Array<{ key: string; value: string }>) {
  return {
    execute: async () => ({ rows }),
  } as never;
}

describe("secret settings rows never reach the storefront", () => {
  it("ignores a store_r2 row and returns only public settings", async () => {
    const settings = await getSettings(
      clientWith([
        { key: "store_r2", value: JSON.stringify({ secretAccessKey: "must-not-leak" }) },
        {
          key: "store_branding",
          value: JSON.stringify({ name: "Camptree", logoText: "CAMPTREE" }),
        },
      ]),
    );

    const serialised = JSON.stringify(settings);
    expect(serialised).not.toContain("must-not-leak");
    expect((settings as Record<string, unknown>)["store_r2"]).toBeUndefined();
    expect(settings.store_branding.name).toBe("Camptree");
  });
});
