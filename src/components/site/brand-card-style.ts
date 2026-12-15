import type { CSSProperties } from "react";

import type { BrandGridAspect } from "@/lib/cms";
import type { Brand } from "@/lib/storefront";

/** Static class maps so Tailwind can see every column/aspect variant. */
export const BRAND_GRID_COLUMN_CLASS: Record<number, string> = {
  2: "grid-cols-1 sm:grid-cols-2",
  3: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
  4: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4",
  5: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5",
};

export const BRAND_CARD_ASPECT_CLASS: Record<BrandGridAspect, string> = {
  square: "aspect-square",
  portrait: "aspect-[3/4]",
  landscape: "aspect-[4/3]",
  auto: "min-h-[280px]",
};

export type BrandCardStyles = {
  card: CSSProperties;
  media: CSSProperties;
  band: CSSProperties;
  title: CSSProperties;
  muted: CSSProperties;
  scrim: CSSProperties;
};

function channels(hex: string): [number, number, number] | null {
  const match = /^#(?:([0-9a-f]{3})|([0-9a-f]{6}))$/i.exec(hex.trim());
  if (!match) return null;
  const value = match[1] ?? match[2] ?? "";
  const expanded =
    value.length === 3
      ? value
          .split("")
          .map((part) => part + part)
          .join("")
      : value;
  return [
    Number.parseInt(expanded.slice(0, 2), 16),
    Number.parseInt(expanded.slice(2, 4), 16),
    Number.parseInt(expanded.slice(4, 6), 16),
  ];
}

/** WCAG relative luminance, used only to keep buyer-chosen colours readable. */
function luminance(hex: string): number | null {
  const rgb = channels(hex);
  if (!rgb) return null;
  const [r, g, b] = rgb.map((value) => {
    const channel = value / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Picks whichever of ink or white stands out more against a background. */
function readableInk(background: string | null): string | undefined {
  if (!background) return undefined;
  const value = luminance(background);
  if (value === null) return undefined;
  const onWhite = 1.05 / (value + 0.05);
  const onInk = (value + 0.05) / 0.05;
  return onWhite >= onInk ? "#ffffff" : "#111111";
}

/**
 * Turns a brand's stored design into inline styles. Unset colours stay undefined
 * so the section/theme keeps painting, which is what makes an undesigned brand
 * look exactly like the template default instead of a hard-coded grey card.
 *
 * `sectionBackground` is the surface the card sits on: when the buyer gives the
 * card no colour of its own, text contrast follows the section instead of
 * inheriting dark theme ink onto a dark section.
 */
export function brandCardStyles(brand: Brand, sectionBackground?: string | null): BrandCardStyles {
  const background = brand.cardBackground;
  const fallback = background ?? sectionBackground ?? null;
  // The card photo wins; the brand logo stands in when no photo was uploaded.
  const hasImage = Boolean(brand.coverUrl || brand.logoUrl);
  // What the text actually sits on: the band, the tinted photo, or the card.
  const surface =
    brand.cardLayout === "overlay" && hasImage
      ? background
      : brand.cardLayout === "banded"
        ? (brand.cardBandColor ?? fallback)
        : fallback;
  const titleColor =
    brand.cardTextColor ??
    readableInk(surface) ??
    (brand.cardLayout === "overlay" && hasImage ? "#ffffff" : undefined);
  const mutedColor = brand.cardMutedColor ?? titleColor ?? undefined;

  return {
    card: {
      backgroundColor: background ?? undefined,
      color: titleColor ?? undefined,
      textAlign: brand.cardAlign,
    },
    media: { backgroundColor: background ?? undefined },
    band: { backgroundColor: brand.cardBandColor ?? background ?? undefined },
    title: titleColor ? { color: titleColor } : {},
    muted: mutedColor ? { color: mutedColor } : {},
    // The card background doubles as the photo scrim so a buyer owns the tint.
    scrim: {
      backgroundColor: background ?? "#000000",
      opacity: brand.cardOverlay / 100,
    },
  };
}
