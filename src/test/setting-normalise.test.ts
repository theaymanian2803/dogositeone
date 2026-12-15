import { describe, expect, it } from "vitest";

import { normaliseSetting } from "@/lib/setting-normalise";
import { defaultStoreSettings } from "@/lib/store-settings";
import { DEFAULT_ACCENT, DEFAULT_INK } from "@/lib/theme";

describe("normaliseSetting", () => {
  it("stores the sanitised theme, not the raw admin fields", () => {
    const value = normaliseSetting("store_theme", {
      displayFont: "Space Grotesk",
      bodyFont: "Not A Font",
      accent: "coral",
      ink: "#f7f7f7",
    }) as Record<string, string>;

    expect(value).toEqual({
      displayFont: "Space Grotesk",
      bodyFont: "Poppins",
      accent: DEFAULT_ACCENT,
      ink: DEFAULT_INK,
    });
  });

  it("trims branding fields and keeps the announcement slots separate", () => {
    const value = normaliseSetting("store_branding", {
      name: "  PetPals ",
      logoText: " PetPals ",
      logoUrl: " /logo.svg ",
      announcement: " Left ",
      announcementRight: " Right ",
    }) as Record<string, string>;

    expect(value).toEqual({
      name: "PetPals",
      logoText: "PetPals",
      logoUrl: "/logo.svg",
      announcement: "Left",
      announcementRight: "Right",
    });
  });

  it("rejects a footer that is not an array so nothing is silently discarded", () => {
    expect(() =>
      normaliseSetting("store_footer", { socials: { label: "x" }, companyLinks: [] }),
    ).toThrow(/Social links must be a JSON array/);
  });

  it("rejects footer entries without a label or a link", () => {
    expect(() =>
      normaliseSetting("store_footer", { socials: [{ label: "Instagram" }], companyLinks: [] }),
    ).toThrow(/Social links item 1 needs both a label and a link/);
  });

  it("stores the navigation flag as a real boolean only", () => {
    expect(normaliseSetting("store_megamenu", { enabled: "yes" })).toEqual({
      enabled: true,
      panelWidth: "fit",
      items: [],
    });
    expect(normaliseSetting("store_megamenu", { enabled: 0 })).toEqual({
      enabled: false,
      panelWidth: "fit",
      items: [],
    });
  });

  it("defaults the public demo on and normalizes its settings", () => {
    expect(defaultStoreSettings.store_demo).toEqual({
      enabled: true,
      purchaseUrl: "",
      hostingUrl: "",
    });
    expect(
      normaliseSetting("store_demo", {
        enabled: false,
        purchaseUrl: " https://shop.example/buy ",
        hostingUrl: " https://shop.example/host ",
      }),
    ).toEqual({
      enabled: false,
      purchaseUrl: "https://shop.example/buy",
      hostingUrl: "https://shop.example/host",
    });
  });

  it("keeps the uppercase navigation on by default and clamps the sizes", () => {
    const header = normaliseSetting("store_header", {
      navSize: 999,
      navTracking: 5,
      navUppercase: undefined,
    }) as Record<string, unknown>;

    expect(header["navUppercase"]).toBe(true);
    expect(header["sticky"]).toBe(true);
    expect(header["navSize"]).toBe(22);
    expect(header["navTracking"]).toBe(0.3);
  });

  it("rejects a header colour that is not hex instead of silently resetting it", () => {
    expect(() => normaliseSetting("store_header", { background: "not-a-colour" })).toThrow(
      /Header background must be a hex colour/,
    );
    expect(() => normaliseSetting("store_header", { text: "white" })).toThrow(
      /Navigation text must be a hex colour/,
    );
  });

  it("accepts hex without a hash and expands shorthand", () => {
    const header = normaliseSetting("store_header", {
      background: "123456",
      text: "#ABC",
    }) as Record<string, string>;

    expect(header["background"]).toBe("#123456");
    expect(header["text"]).toBe("#aabbcc");
  });

  it("drops mega items with an unsafe link and columns with no links", () => {
    const menu = normaliseSetting("store_megamenu", {
      items: [
        { id: "bad", label: "Bad", href: "javascript:alert(1)", columns: [], featured: [] },
        {
          id: "shop",
          label: "Shop",
          href: "/shop",
          columns: [{ title: "Empty", links: [] }],
          featured: [],
        },
      ],
    }) as { items: Array<Record<string, unknown>> };

    expect(menu.items).toHaveLength(1);
    expect(menu.items[0]?.["id"]).toBe("shop");
    expect(menu.items[0]?.["columns"]).toEqual([]);
  });
});
