import { THEME_FONT_FAMILIES, type StoreTheme } from "@/lib/store-settings";

/** The design's shipped values, used whenever an admin value is rejected. */
export const DEFAULT_ACCENT = "#ea8a3a";
export const DEFAULT_INK = "#0e1216";
export const DEFAULT_DISPLAY_FONT = "Poppins";
export const DEFAULT_BODY_FONT = "Poppins";

const HEX_PATTERN = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
const WHITE = "#ffffff";

/**
 * Only a real hex colour may reach a `<style>` tag. A colour name, an empty
 * field or an injection attempt falls back to the shipped value.
 */
export function sanitizeHex(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  return HEX_PATTERN.test(trimmed) ? trimmed.toLowerCase() : fallback;
}

/** Fonts come from a fixed allowlist; the theme cannot request an arbitrary family. */
export function sanitizeFont(value: unknown, fallback: string): string {
  return typeof value === "string" && (THEME_FONT_FAMILIES as readonly string[]).includes(value)
    ? value
    : fallback;
}

/**
 * Reads an admin colour field. An empty string means "inherit the theme"; a
 * hex with or without "#" is canonicalised to six digits; anything else is
 * `null` so the caller can show a real error instead of silently reverting.
 */
export function parseColorInput(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return "";
  const withHash = trimmed.startsWith("#") ? trimmed : `#${trimmed}`;
  const hex = sanitizeHex(withHash, "");
  if (!hex) return null;
  return hex.length === 4 ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}` : hex;
}

/** A six-digit value the native `<input type="color">` accepts. */
export function pickerHex(value: unknown, fallback = "#ffffff"): string {
  const parsed = parseColorInput(value);
  return parsed ? parsed : fallback;
}

function channels(hex: string): [number, number, number] {
  const value = sanitizeHex(hex, DEFAULT_INK).slice(1);
  const full =
    value.length === 3
      ? value
          .split("")
          .map((part) => part + part)
          .join("")
      : value;
  return [
    Number.parseInt(full.slice(0, 2), 16),
    Number.parseInt(full.slice(2, 4), 16),
    Number.parseInt(full.slice(4, 6), 16),
  ];
}

function linearise(channel: number): number {
  const value = channel / 255;
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = channels(hex);
  return 0.2126 * linearise(r) + 0.7152 * linearise(g) + 0.0722 * linearise(b);
}

export function contrastRatio(first: string, second: string): number {
  const a = relativeLuminance(first);
  const b = relativeLuminance(second);
  const lighter = Math.max(a, b);
  const darker = Math.min(a, b);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * A pale ink makes the store unreadable on the white canvas, so anything below
 * the WCAG AA threshold (4.5:1) is rejected in favour of the shipped ink.
 */
export function readableInk(value: unknown, fallback: string = DEFAULT_INK): string {
  const ink = sanitizeHex(value, fallback);
  return contrastRatio(ink, WHITE) >= 4.5 ? ink : fallback;
}

/** Normalises a stored theme into the values the storefront is allowed to render. */
export function normaliseTheme(theme: Partial<StoreTheme> | null | undefined): StoreTheme {
  return {
    displayFont: sanitizeFont(theme?.displayFont, DEFAULT_DISPLAY_FONT),
    bodyFont: sanitizeFont(theme?.bodyFont, DEFAULT_BODY_FONT),
    accent: sanitizeHex(theme?.accent, DEFAULT_ACCENT),
    ink: readableInk(theme?.ink),
  };
}

/** The single source of the theme's CSS custom properties. */
export function themeCssVariables(theme: Partial<StoreTheme> | null | undefined): string {
  const { displayFont, bodyFont, accent, ink } = normaliseTheme(theme);
  return `:root{--hot-pink:${accent};--app-ink:${ink};--app-font-display:"${displayFont}",sans-serif;--app-font-sans:"${bodyFont}",sans-serif;}`;
}
