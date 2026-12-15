import { describe, expect, it } from "vitest";

import {
  DEFAULT_ACCENT,
  DEFAULT_INK,
  contrastRatio,
  normaliseTheme,
  readableInk,
  sanitizeFont,
  sanitizeHex,
  themeCssVariables,
} from "@/lib/theme";

describe("theme sanitisation", () => {
  it("accepts three- and six-digit hex and lowercases it", () => {
    expect(sanitizeHex("#ABC", DEFAULT_ACCENT)).toBe("#abc");
    expect(sanitizeHex(" #12AB34 ", DEFAULT_ACCENT)).toBe("#12ab34");
  });

  it("rejects names, malformed values and injection payloads", () => {
    for (const value of ["red", "#12345", "rgb(0,0,0)", "#fff;}</style><script>", 42, null]) {
      expect(sanitizeHex(value, DEFAULT_ACCENT)).toBe(DEFAULT_ACCENT);
    }
  });

  it("only allows families from the theme allowlist", () => {
    expect(sanitizeFont("Space Grotesk", "Poppins")).toBe("Space Grotesk");
    expect(sanitizeFont("Comic Sans", "Poppins")).toBe("Poppins");
    expect(sanitizeFont(null, "Poppins")).toBe("Poppins");
  });
});

describe("theme contrast guard", () => {
  it("keeps an ink that is readable on white", () => {
    expect(readableInk("#171717")).toBe("#171717");
  });

  it("falls back to the shipped ink when the value is too pale", () => {
    expect(readableInk("#fefefe")).toBe(DEFAULT_INK);
  });

  it("measures the WCAG ratio against the white canvas", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 0);
  });

  it("normalises a stored theme before it is rendered", () => {
    expect(
      normaliseTheme({
        displayFont: "Fraunces",
        bodyFont: "not-a-font",
        accent: "coral",
        ink: "#eeeeee",
      }),
    ).toEqual({
      displayFont: "Fraunces",
      bodyFont: "Poppins",
      accent: DEFAULT_ACCENT,
      ink: DEFAULT_INK,
    });
  });
});

describe("themeCssVariables", () => {
  it("writes the sanitised accent, ink and fonts", () => {
    const css = themeCssVariables({
      displayFont: "Space Grotesk",
      bodyFont: "Inter",
      accent: "#6B6636",
      ink: "#2A1416",
    });

    expect(css).toContain("--hot-pink:#6b6636");
    expect(css).toContain("--app-ink:#2a1416");
    expect(css).toContain('--app-font-display:"Space Grotesk",sans-serif');
    expect(css).toContain('--app-font-sans:"Inter",sans-serif');
  });

  it("never lets a malicious accent reach the style tag", () => {
    const css = themeCssVariables({ accent: "#fff;}</style><script>alert(1)</script>" });

    expect(css).not.toContain("<script>");
    expect(css).not.toContain("</style>");
    expect(css).toContain(`--hot-pink:${DEFAULT_ACCENT}`);
  });
});
