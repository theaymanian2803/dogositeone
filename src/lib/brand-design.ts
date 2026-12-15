import { isSafeImageUrl, isSafeLinkUrl } from "./cms";
import {
  BRAND_CARD_ALIGNS,
  BRAND_CARD_LAYOUTS,
  BRAND_TEXT_POSITIONS,
  type Brand,
  type BrandCardAlign,
  type BrandCardLayout,
  type BrandTextPosition,
} from "./storefront";

/** The design half of a brand: everything the card needs to paint itself. */
export type BrandDesign = Pick<
  Brand,
  | "tagline"
  | "coverUrl"
  | "cardLayout"
  | "cardBackground"
  | "cardTextColor"
  | "cardMutedColor"
  | "cardBandColor"
  | "cardOverlay"
  | "cardAlign"
  | "cardTextPosition"
  | "linkUrl"
>;

/** Shipped fallbacks. Nulls inherit the store theme rather than a fixed colour. */
export const DEFAULT_BRAND_DESIGN: BrandDesign = {
  tagline: "",
  coverUrl: null,
  cardLayout: "stacked",
  cardBackground: null,
  cardTextColor: null,
  cardMutedColor: null,
  cardBandColor: null,
  cardOverlay: 35,
  cardAlign: "center",
  cardTextPosition: "bottom",
  linkUrl: "/shop",
};

/**
 * The visual half of a card — what "Reset card design" restores. Content the
 * buyer typed (tagline, images, link) is deliberately left alone.
 */
export function resetBrandLook(input: BrandDesign): BrandDesign {
  return {
    ...input,
    cardLayout: DEFAULT_BRAND_DESIGN.cardLayout,
    cardBackground: DEFAULT_BRAND_DESIGN.cardBackground,
    cardTextColor: DEFAULT_BRAND_DESIGN.cardTextColor,
    cardMutedColor: DEFAULT_BRAND_DESIGN.cardMutedColor,
    cardBandColor: DEFAULT_BRAND_DESIGN.cardBandColor,
    cardOverlay: DEFAULT_BRAND_DESIGN.cardOverlay,
    cardAlign: DEFAULT_BRAND_DESIGN.cardAlign,
    cardTextPosition: DEFAULT_BRAND_DESIGN.cardTextPosition,
  };
}

/** True when a card still carries the shipped look. */
export function isBrandLookDefault(design: BrandDesign): boolean {
  return (
    design.cardLayout === DEFAULT_BRAND_DESIGN.cardLayout &&
    design.cardBackground === DEFAULT_BRAND_DESIGN.cardBackground &&
    design.cardTextColor === DEFAULT_BRAND_DESIGN.cardTextColor &&
    design.cardMutedColor === DEFAULT_BRAND_DESIGN.cardMutedColor &&
    design.cardBandColor === DEFAULT_BRAND_DESIGN.cardBandColor &&
    design.cardOverlay === DEFAULT_BRAND_DESIGN.cardOverlay &&
    design.cardAlign === DEFAULT_BRAND_DESIGN.cardAlign &&
    design.cardTextPosition === DEFAULT_BRAND_DESIGN.cardTextPosition
  );
}

export type BrandInput = {
  name: string;
  logoUrl?: string | null;
  tagline?: string | null;
  coverUrl?: string | null;
  cardLayout?: string | null;
  cardBackground?: string | null;
  cardTextColor?: string | null;
  cardMutedColor?: string | null;
  cardBandColor?: string | null;
  cardOverlay?: number | null;
  cardAlign?: string | null;
  cardTextPosition?: string | null;
  linkUrl?: string | null;
};

export type CleanBrand = { name: string; logoUrl: string | null; design: BrandDesign };

const HEX_COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
const TAGLINE_MAX = 140;

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function color(value: unknown): string | null {
  const raw = text(value);
  return HEX_COLOR.test(raw) ? raw.toLowerCase() : null;
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  const raw = text(value);
  return (allowed as readonly string[]).includes(raw) ? (raw as T) : fallback;
}

function overlay(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return DEFAULT_BRAND_DESIGN.cardOverlay;
  }
  return Math.min(90, Math.max(0, Math.round(value)));
}

function image(value: unknown): string | null {
  return isSafeImageUrl(value) ? text(value) : null;
}

/** Blank stays blank (a card with no link); an unsafe value falls back to the shop. */
function link(value: unknown): string {
  if (value === undefined || value === null) return DEFAULT_BRAND_DESIGN.linkUrl;
  const raw = text(value);
  if (!raw) return "";
  return isSafeLinkUrl(raw) ? raw : DEFAULT_BRAND_DESIGN.linkUrl;
}

/** Drops anything that is not a recognised, safe card token. */
export function cleanBrandDesign(input: unknown): BrandDesign {
  const source = (input ?? {}) as Record<string, unknown>;
  return {
    tagline: text(source["tagline"]).slice(0, TAGLINE_MAX),
    coverUrl: image(source["coverUrl"]),
    cardLayout: oneOf(source["cardLayout"], BRAND_CARD_LAYOUTS, DEFAULT_BRAND_DESIGN.cardLayout),
    cardBackground: color(source["cardBackground"]),
    cardTextColor: color(source["cardTextColor"]),
    cardMutedColor: color(source["cardMutedColor"]),
    cardBandColor: color(source["cardBandColor"]),
    cardOverlay: overlay(source["cardOverlay"]),
    cardAlign: oneOf(source["cardAlign"], BRAND_CARD_ALIGNS, DEFAULT_BRAND_DESIGN.cardAlign),
    cardTextPosition: oneOf(
      source["cardTextPosition"],
      BRAND_TEXT_POSITIONS,
      DEFAULT_BRAND_DESIGN.cardTextPosition,
    ),
    linkUrl: link(source["linkUrl"]),
  };
}

/** Normalises one brand save: the identity fields plus the card design. */
export function cleanBrandInput(input: BrandInput): CleanBrand {
  const name = text(input?.name);
  if (!name) throw new Error("Brand name is required.");
  return { name, logoUrl: image(input.logoUrl), design: cleanBrandDesign(input) };
}
