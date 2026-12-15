import { describe, expect, it } from "vitest";

import { brandCardStyles } from "@/components/site/brand-card-style";
import { DEFAULT_BRAND_DESIGN, cleanBrandInput, resetBrandLook } from "@/lib/brand-design";
import type { Brand } from "@/lib/storefront";

function brand(overrides: Partial<Brand> = {}): Brand {
  return {
    id: "brand-test",
    name: "Atlas",
    logoUrl: null,
    productCount: 0,
    ...DEFAULT_BRAND_DESIGN,
    ...overrides,
  };
}

describe("cleanBrandInput", () => {
  it("trims the name and falls back to the shipped design", () => {
    const result = cleanBrandInput({ name: "  Atlas  " });
    expect(result.name).toBe("Atlas");
    expect(result.logoUrl).toBeNull();
    expect(result.design).toEqual(DEFAULT_BRAND_DESIGN);
  });

  it("rejects an empty name", () => {
    expect(() => cleanBrandInput({ name: "   " })).toThrow("Brand name is required.");
  });

  it("clamps the overlay to 0-90", () => {
    expect(cleanBrandInput({ name: "A", cardOverlay: 500 }).design.cardOverlay).toBe(90);
    expect(cleanBrandInput({ name: "A", cardOverlay: -3 }).design.cardOverlay).toBe(0);
    expect(cleanBrandInput({ name: "A", cardOverlay: 62.4 }).design.cardOverlay).toBe(62);
  });

  it("accepts only hex colours and lowercases them", () => {
    expect(cleanBrandInput({ name: "A", cardBackground: "red" }).design.cardBackground).toBeNull();
    expect(cleanBrandInput({ name: "A", cardBackground: "#FFF" }).design.cardBackground).toBe(
      "#fff",
    );
    expect(cleanBrandInput({ name: "A", cardTextColor: "#12AB34" }).design.cardTextColor).toBe(
      "#12ab34",
    );
    expect(
      cleanBrandInput({ name: "A", cardBandColor: "rgb(1,2,3)" }).design.cardBandColor,
    ).toBeNull();
  });

  it("falls back on an unknown layout, alignment or position", () => {
    const design = cleanBrandInput({
      name: "A",
      cardLayout: "grid",
      cardAlign: "justify",
      cardTextPosition: "middle",
    }).design;
    expect(design.cardLayout).toBe("stacked");
    expect(design.cardAlign).toBe("center");
    expect(design.cardTextPosition).toBe("bottom");
  });

  it("drops an unsafe cover image", () => {
    expect(cleanBrandInput({ name: "A", coverUrl: "javascript:1" }).design.coverUrl).toBeNull();
    expect(cleanBrandInput({ name: "A", coverUrl: "/api/media/abc" }).design.coverUrl).toBe(
      "/api/media/abc",
    );
  });

  it("keeps a blank link blank and rejects an unsafe one", () => {
    expect(cleanBrandInput({ name: "A", linkUrl: "" }).design.linkUrl).toBe("");
    expect(cleanBrandInput({ name: "A", linkUrl: "javascript:alert(1)" }).design.linkUrl).toBe(
      "/shop",
    );
    expect(cleanBrandInput({ name: "A", linkUrl: "/shop?q=atlas" }).design.linkUrl).toBe(
      "/shop?q=atlas",
    );
  });

  it("clamps the tagline to 140 characters", () => {
    expect(cleanBrandInput({ name: "A", tagline: "x".repeat(200) }).design.tagline).toHaveLength(
      140,
    );
    expect(cleanBrandInput({ name: "A", tagline: "  Hand-cut  " }).design.tagline).toBe("Hand-cut");
  });
});

describe("brandCardStyles", () => {
  it("picks readable ink for a buyer-chosen background", () => {
    expect(brandCardStyles(brand({ cardBackground: "#0b0b0b" })).title.color).toBe("#ffffff");
    expect(brandCardStyles(brand({ cardBackground: "#fafafa" })).title.color).toBe("#111111");
  });

  it("lets an explicit text colour win", () => {
    const styles = brandCardStyles(brand({ cardBackground: "#0b0b0b", cardTextColor: "#123456" }));
    expect(styles.title.color).toBe("#123456");
  });

  it("leaves the title inheriting the theme when nothing is set", () => {
    expect(brandCardStyles(brand()).title.color).toBeUndefined();
  });

  it("defaults overlay text to white over a photo", () => {
    expect(
      brandCardStyles(brand({ cardLayout: "overlay", coverUrl: "/products/a.jpg" })).title.color,
    ).toBe("#ffffff");
  });

  it("keeps overlay text on theme ink when there is no photo to sit on", () => {
    expect(brandCardStyles(brand({ cardLayout: "overlay" })).title.color).toBeUndefined();
    expect(
      brandCardStyles(brand({ cardLayout: "overlay", cardBackground: "#fafafa" })).title.color,
    ).toBe("#111111");
  });

  it("treats the logo as the card image when no card photo is set", () => {
    expect(
      brandCardStyles(brand({ cardLayout: "overlay", logoUrl: "/products/a.jpg" })).title.color,
    ).toBe("#ffffff");
  });

  it("follows the section background when the card has no colour of its own", () => {
    expect(brandCardStyles(brand(), "#1a1a1a").title.color).toBe("#ffffff");
    expect(brandCardStyles(brand(), "#fafafa").title.color).toBe("#111111");
    // A card colour of its own always wins over the section.
    expect(brandCardStyles(brand({ cardBackground: "#fafafa" }), "#1a1a1a").title.color).toBe(
      "#111111",
    );
  });

  it("resets only the card look, keeping the brand's content", () => {
    const current = {
      ...DEFAULT_BRAND_DESIGN,
      tagline: "Hand-cut",
      coverUrl: "/c.jpg",
      linkUrl: "/shop?q=x",
      cardLayout: "banded" as const,
      cardBackground: "#123456",
      cardTextColor: "#fff",
      cardMutedColor: "#eee",
      cardBandColor: "#000",
      cardOverlay: 80,
      cardAlign: "left" as const,
      cardTextPosition: "top" as const,
    };

    expect(resetBrandLook(current)).toEqual({
      ...DEFAULT_BRAND_DESIGN,
      tagline: "Hand-cut",
      coverUrl: "/c.jpg",
      linkUrl: "/shop?q=x",
    });
  });

  it("reads the band colour, not the card colour, for banded titles", () => {
    expect(
      brandCardStyles(brand({ cardLayout: "banded", cardBandColor: "#0d2a25" })).title.color,
    ).toBe("#ffffff");
    expect(
      brandCardStyles(brand({ cardLayout: "banded", cardBandColor: "#f7f2e8" })).title.color,
    ).toBe("#111111");
  });

  it("scales the scrim from the stored overlay", () => {
    expect(brandCardStyles(brand()).scrim.opacity).toBe(0.35);
    expect(brandCardStyles(brand({ cardOverlay: 60 })).scrim.opacity).toBe(0.6);
  });

  it("falls the band back to the card background", () => {
    expect(brandCardStyles(brand({ cardBackground: "#222222" })).band.backgroundColor).toBe(
      "#222222",
    );
    expect(
      brandCardStyles(brand({ cardBackground: "#222222", cardBandColor: "#ffffff" })).band
        .backgroundColor,
    ).toBe("#ffffff");
  });

  it("never paints a literal grey when no colour is set", () => {
    expect(brandCardStyles(brand()).card.backgroundColor).toBeUndefined();
    expect(brandCardStyles(brand()).band.backgroundColor).toBeUndefined();
  });
});
