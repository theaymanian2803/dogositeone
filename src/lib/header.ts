import { DEFAULT_ACCENT, DEFAULT_INK, contrastRatio, sanitizeHex } from "@/lib/theme";
import type { MegaItem, StoreHeader, StoreSettings } from "@/lib/store-settings";
import type { CategoryOption } from "@/lib/storefront";

export type NavItem = {
  id: string;
  label: string;
  href: string;
  columns: MegaItem["columns"];
  featured: MegaItem["featured"];
};

/** Admin-built menu first; otherwise Shop all, catalog categories and Contact. */
export function headerNavItems(
  settings: Pick<StoreSettings, "store_megamenu">,
  categories: CategoryOption[],
): NavItem[] {
  const configured = settings.store_megamenu?.items ?? [];
  if (configured.length > 0) {
    return configured.map((item) => ({
      id: item.id,
      label: item.label,
      href: item.href,
      columns: item.columns,
      featured: item.featured,
    }));
  }

  return [
    { id: "shop", label: "Shop all", href: "/shop", columns: [], featured: [] },
    ...categories.map((category) => ({
      id: `category-${category.slug}`,
      label: category.name,
      href: `/shop?category=${encodeURIComponent(category.slug)}`,
      columns: [],
      featured: [],
    })),
    {
      id: "contact",
      label: "Contact",
      href: "/pages/contact",
      columns: [],
      featured: [],
    },
  ];
}

/** Only a real hex may reach a style attribute; everything else is "inherit". */
function hex(value: string | undefined): string {
  return sanitizeHex(value ?? "", "");
}

/**
 * The colour a header surface should use over a chosen background. The admin's
 * own text colour wins when it is readable; otherwise white or the theme ink is
 * picked, so a dark background can never make the navigation disappear.
 */
function readableOn(background: string, preferred: string): string {
  if (contrastRatio(preferred, background) >= 4.5) return preferred;
  return ["#ffffff", DEFAULT_INK, "#111111"].reduce(
    (best, candidate) =>
      contrastRatio(candidate, background) > contrastRatio(best, background) ? candidate : best,
    "#ffffff",
  );
}

export type HeaderTheme = { ink?: string; accent?: string };

/** Header appearance → CSS custom properties. Empty values inherit the design. */
export function headerCssVars(
  header: StoreHeader,
  theme: HeaderTheme = {},
): Record<string, string> {
  const vars: Record<string, string> = {};
  const ink = sanitizeHex(theme.ink, DEFAULT_INK);
  const accent = sanitizeHex(theme.accent, DEFAULT_ACCENT);

  const bg = hex(header.background);
  if (bg) vars["--paw-header-bg"] = bg;

  const nav = hex(header.text);
  if (nav) vars["--paw-nav-color"] = nav;
  else if (bg) vars["--paw-nav-color"] = readableOn(bg, ink);

  const active = hex(header.active);
  if (active) vars["--paw-nav-active"] = active;
  else if (bg) vars["--paw-nav-active"] = readableOn(bg, accent);

  const icon = hex(header.icon);
  if (icon) vars["--paw-icon-color"] = icon;
  else if (bg) vars["--paw-icon-color"] = readableOn(bg, ink);

  const logo = hex(header.logo);
  if (logo) vars["--paw-logo-color"] = logo;
  else if (bg) vars["--paw-logo-color"] = readableOn(bg, ink);

  const annBg = hex(header.announcementBackground);
  if (annBg) vars["--paw-announcement-bg"] = annBg;
  const annText = hex(header.announcementText);
  if (annText) vars["--paw-announcement-text"] = annText;
  else if (annBg) vars["--paw-announcement-text"] = readableOn(annBg, "#ffffff");

  const panelBg = hex(header.panelBackground);
  if (panelBg) vars["--paw-panel-bg"] = panelBg;
  const panelText = hex(header.panelText);
  if (panelText) vars["--paw-panel-text"] = panelText;
  else if (panelBg) vars["--paw-panel-text"] = readableOn(panelBg, ink);

  if (header.navFont) vars["--paw-nav-font"] = `"${header.navFont}", system-ui, sans-serif`;
  if (header.navSize > 0) vars["--paw-nav-size"] = `${header.navSize}px`;
  if (header.navTracking > 0) vars["--paw-nav-tracking"] = `${header.navTracking}em`;
  if (header.logoSize > 0) vars["--paw-logo-size"] = `${header.logoSize}px`;
  if (header.iconSize > 0) vars["--paw-icon-size"] = `${header.iconSize}px`;
  return vars;
}
