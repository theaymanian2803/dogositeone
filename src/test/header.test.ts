import { describe, expect, it } from "vitest";

import { headerCssVars } from "@/lib/header";
import { defaultStoreSettings, type StoreHeader } from "@/lib/store-settings";
import { DEFAULT_INK, contrastRatio } from "@/lib/theme";

function header(overrides: Partial<StoreHeader> = {}): StoreHeader {
  return { ...defaultStoreSettings.store_header, ...overrides };
}

describe("headerCssVars", () => {
  it("keeps every colour inheriting when the admin leaves them empty", () => {
    const vars = headerCssVars(header());

    expect(vars["--paw-header-bg"]).toBeUndefined();
    expect(vars["--paw-nav-color"]).toBeUndefined();
    expect(vars["--paw-icon-color"]).toBeUndefined();
    expect(vars["--paw-announcement-bg"]).toBeUndefined();
    expect(vars["--paw-panel-bg"]).toBeUndefined();
  });

  it("emits a chosen colour for each surface", () => {
    const vars = headerCssVars(
      header({
        background: "#123456",
        text: "#fefefe",
        active: "#ff0000",
        icon: "#00ff00",
        logo: "#abcdef",
        announcementBackground: "#111111",
        announcementText: "#eeeeee",
        panelBackground: "#222222",
        panelText: "#dddddd",
      }),
    );

    expect(vars).toMatchObject({
      "--paw-header-bg": "#123456",
      "--paw-nav-color": "#fefefe",
      "--paw-nav-active": "#ff0000",
      "--paw-icon-color": "#00ff00",
      "--paw-logo-color": "#abcdef",
      "--paw-announcement-bg": "#111111",
      "--paw-announcement-text": "#eeeeee",
      "--paw-panel-bg": "#222222",
      "--paw-panel-text": "#dddddd",
    });
  });

  it("derives readable navigation over a dark background instead of vanishing", () => {
    const vars = headerCssVars(header({ background: "#000000" }), { ink: DEFAULT_INK });

    expect(vars["--paw-nav-color"]).toBe("#ffffff");
    expect(vars["--paw-icon-color"]).toBe("#ffffff");
    expect(vars["--paw-logo-color"]).toBe("#ffffff");
    expect(
      contrastRatio(vars["--paw-nav-color"] ?? "", vars["--paw-header-bg"] ?? ""),
    ).toBeGreaterThanOrEqual(4.5);
  });

  it("keeps the theme ink over a light background", () => {
    const vars = headerCssVars(header({ background: "#ffffff" }), { ink: DEFAULT_INK });

    expect(vars["--paw-nav-color"]).toBe(DEFAULT_INK);
  });

  it("keeps an explicit text colour even when the background is chosen", () => {
    const vars = headerCssVars(header({ background: "#000000", text: "#ff8800" }));

    expect(vars["--paw-nav-color"]).toBe("#ff8800");
  });

  it("gives the announcement bar a readable text when only its background is set", () => {
    const vars = headerCssVars(header({ announcementBackground: "#111111" }));

    expect(vars["--paw-announcement-bg"]).toBe("#111111");
    expect(vars["--paw-announcement-text"]).toBe("#ffffff");
  });

  it("derives mega-panel text from its background", () => {
    const vars = headerCssVars(header({ panelBackground: "#101010" }));

    expect(vars["--paw-panel-text"]).toBe("#ffffff");
  });

  it("omits the size vars at 0 and emits units for positive sizes", () => {
    expect(headerCssVars(header())["--paw-nav-size"]).toBeUndefined();

    const vars = headerCssVars(header({ navSize: 14, navTracking: 0.05, iconSize: 22 }));
    expect(vars["--paw-nav-size"]).toBe("14px");
    expect(vars["--paw-nav-tracking"]).toBe("0.05em");
    expect(vars["--paw-icon-size"]).toBe("22px");
  });
});
