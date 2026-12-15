const UNSPLASH_HOST = "https://images.unsplash.com/";
const BLOCKED_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/**
 * External stock photos come from the database as full-size Unsplash URLs.
 * Cap their width and let Unsplash serve a compressed, modern format so the
 * storefront does not download 1500px originals for a card or hero.
 */
export function optimizedImageUrl(value: string): string {
  if (!value.startsWith(UNSPLASH_HOST)) return value;
  try {
    const url = new URL(value);
    const width = Number(url.searchParams.get("w") ?? 0);
    if (!Number.isFinite(width) || width <= 0) {
      url.searchParams.set("w", "900");
    } else if (width > 1000) {
      const ratio = 1000 / width;
      const height = Number(url.searchParams.get("h") ?? 0);
      url.searchParams.set("w", "1000");
      if (Number.isFinite(height) && height > 0) {
        url.searchParams.set("h", String(Math.max(1, Math.round(height * ratio))));
      }
    }
    url.searchParams.set("q", "68");
    url.searchParams.set("auto", "format");
    return url.toString();
  } catch {
    return value;
  }
}

/** Recursively optimise URL strings in a storefront response payload. */
export function optimizeImageUrls<T>(value: T): T {
  if (typeof value === "string") return optimizedImageUrl(value) as T;
  if (Array.isArray(value)) return value.map((item) => optimizeImageUrls(item)) as T;
  if (value && typeof value === "object") {
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) return value;
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      if (BLOCKED_KEYS.has(key)) continue;
      out[key] = optimizeImageUrls(item);
    }
    return out as T;
  }
  return value;
}
