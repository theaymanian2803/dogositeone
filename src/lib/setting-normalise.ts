import type {
  MegaItem,
  StoreBranding,
  StoreFooter,
  StoreHeader,
  StoreMegamenu,
  StoreSettings,
  StoreTheme,
} from "@/lib/store-settings";
import { normaliseTheme, parseColorInput, sanitizeFont } from "@/lib/theme";

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function optionalText(value: unknown): string | undefined {
  return typeof value === "string" ? value.trim() : undefined;
}

const SAFE_HREF = /^(?:\/(?!\/)|#|https?:\/\/|mailto:|tel:)/i;

function safeHref(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const href = value.trim();
  return href.length > 0 && href.length <= 300 && SAFE_HREF.test(href) ? href : null;
}

function safeImage(value: unknown): string | undefined {
  const source = safeHref(value);
  return source && /^(?:\/|https?:\/\/)/i.test(source) ? source : undefined;
}

function clamp(value: unknown, min: number, max: number, fallback: number): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function megaLinks(value: unknown): Array<{ label: string; href: string }> {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 10).flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const row = entry as Record<string, unknown>;
    const label = optionalText(row["label"]);
    const href = safeHref(row["href"]);
    return label && href ? [{ label, href }] : [];
  });
}

function megaItems(value: unknown): MegaItem[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value.slice(0, 12).flatMap((entry, index) => {
    if (!entry || typeof entry !== "object") return [];
    const row = entry as Record<string, unknown>;
    const label = optionalText(row["label"]);
    const href = safeHref(row["href"]);
    if (!label || !href) return [];

    let id =
      optionalText(row["id"])
        ?.toLowerCase()
        .replace(/[^a-z0-9-]/g, "-") ?? `item-${index + 1}`;
    while (seen.has(id)) id = `${id}-${index + 1}`;
    seen.add(id);

    const columns = Array.isArray(row["columns"])
      ? row["columns"].slice(0, 4).flatMap((column) => {
          if (!column || typeof column !== "object") return [];
          const col = column as Record<string, unknown>;
          const title = optionalText(col["title"]);
          const links = megaLinks(col["links"]);
          return title && links.length > 0 ? [{ title, links }] : [];
        })
      : [];

    const featured = Array.isArray(row["featured"])
      ? row["featured"].slice(0, 3).flatMap((feature) => {
          if (!feature || typeof feature !== "object") return [];
          const card = feature as Record<string, unknown>;
          const cardLabel = optionalText(card["label"]);
          const cardHref = safeHref(card["href"]);
          if (!cardLabel || !cardHref) return [];
          const image = safeImage(card["image"]);
          return [{ label: cardLabel, href: cardHref, ...(image ? { image } : {}) }];
        })
      : [];

    return [{ id, label, href, columns, featured }];
  });
}

function normaliseHeader(value: unknown): StoreHeader {
  const input = (value ?? {}) as Partial<StoreHeader> & Record<string, unknown>;

  /**
   * A non-hex colour used to be stored as "inherit" while the form still said
   * "Saved.". That is indistinguishable from a reset, so it is rejected now.
   */
  const headerColour = (key: keyof StoreHeader, label: string): string => {
    const raw = text(input[key]);
    if (!raw) return "";
    const parsed = parseColorInput(raw);
    if (!parsed) throw new Error(`${label} must be a hex colour like #1f2937.`);
    return parsed;
  };

  return {
    background: headerColour("background", "Header background"),
    text: headerColour("text", "Navigation text"),
    active: headerColour("active", "Active/hover link"),
    icon: headerColour("icon", "Header icons"),
    logo: headerColour("logo", "Header logo"),
    announcementBackground: headerColour("announcementBackground", "Announcement background"),
    announcementText: headerColour("announcementText", "Announcement text"),
    panelBackground: headerColour("panelBackground", "Mega-menu background"),
    panelText: headerColour("panelText", "Mega-menu text"),
    navFont: sanitizeFont(input.navFont, ""),
    navSize: Math.round(clamp(input.navSize, 0, 22, 0) * 10) / 10,
    navTracking: Math.round(clamp(input.navTracking, 0, 0.3, 0) * 100) / 100,
    navUppercase: input.navUppercase === undefined ? true : Boolean(input.navUppercase),
    logoSize: Math.round(clamp(input.logoSize, 0, 64, 0)),
    iconSize: Math.round(clamp(input.iconSize, 0, 32, 0)),
    sticky: input.sticky !== false,
  };
}

function normaliseMegamenu(value: unknown): StoreMegamenu {
  const input = (value ?? {}) as Partial<StoreMegamenu> & Record<string, unknown>;
  return {
    enabled: input.enabled === undefined ? true : Boolean(input.enabled),
    panelWidth: input.panelWidth === "full" ? "full" : "fit",
    items: megaItems(input.items),
  };
}

function linkList(value: unknown, label: string): Array<{ label: string; href: string }> {
  if (!Array.isArray(value)) throw new Error(`${label} must be a JSON array.`);
  return value.map((item, index) => {
    const entry = (item ?? {}) as Record<string, unknown>;
    const entryLabel = text(entry["label"]);
    const href = text(entry["href"]);
    if (!entryLabel || !href) {
      throw new Error(`${label} item ${index + 1} needs both a label and a link.`);
    }
    return { label: entryLabel, href };
  });
}

/**
 * The value the server actually stores. The admin form re-seeds from this
 * return value, so a rejected colour or a malformed footer never looks "saved".
 */
export function normaliseSetting(key: keyof StoreSettings, value: unknown): unknown {
  switch (key) {
    case "store_theme":
      return normaliseTheme((value ?? {}) as Partial<StoreTheme>);
    case "store_branding": {
      const branding = (value ?? {}) as Partial<StoreBranding>;
      return {
        name: text(branding.name),
        logoText: text(branding.logoText),
        logoUrl: text(branding.logoUrl),
        announcement: text(branding.announcement),
        announcementRight: optionalText(branding.announcementRight) ?? "",
      };
    }
    case "store_footer": {
      const footer = (value ?? {}) as Partial<StoreFooter>;
      return {
        socials: linkList(footer.socials, "Social links"),
        companyLinks: linkList(footer.companyLinks, "Company links"),
        note: text(footer.note),
      };
    }
    case "store_megamenu":
      return normaliseMegamenu(value);
    case "store_header":
      return normaliseHeader(value);
    case "store_demo": {
      const demo = (value ?? {}) as Partial<StoreSettings["store_demo"]>;
      return {
        enabled: demo.enabled === undefined ? true : Boolean(demo.enabled),
        purchaseUrl: text(demo.purchaseUrl),
        hostingUrl: text(demo.hostingUrl),
      };
    }
    default:
      return value;
  }
}
