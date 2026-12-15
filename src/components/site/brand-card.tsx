import type { ReactNode } from "react";

import type { Brand, BrandCardAlign, BrandTextPosition } from "@/lib/storefront";
import { useT } from "@/lib/locale";

import {
  BRAND_CARD_ASPECT_CLASS,
  BRAND_GRID_COLUMN_CLASS,
  brandCardStyles,
} from "./brand-card-style";

const ALIGN: Record<BrandCardAlign, { text: string; items: string }> = {
  left: { text: "text-left", items: "items-start" },
  center: { text: "text-center", items: "items-center" },
  right: { text: "text-right", items: "items-end" },
};

const POSITION: Record<BrandTextPosition, string> = {
  top: "justify-start",
  center: "justify-center",
  bottom: "justify-end",
};

function initials(name: string): string {
  return name.trim().slice(0, 2).toUpperCase();
}

/**
 * One brand card, designed entirely by the brand's stored fields. Used by the
 * storefront and by the admin preview, so what the buyer sees is what ships.
 */
export function BrandCard({
  brand,
  showCount = true,
  className = "",
  sectionBackground,
}: {
  brand: Brand;
  showCount?: boolean;
  className?: string;
  /** The section surface, used only to keep text contrast readable. */
  sectionBackground?: string | null;
}) {
  const { t } = useT();
  const styles = brandCardStyles(brand, sectionBackground);
  const align = ALIGN[brand.cardAlign];
  const count = brand.productCount ?? 0;

  const text = (
    <div className={`flex w-full flex-col gap-1 ${align.items} ${align.text}`}>
      <span
        style={styles.title}
        className="font-display line-clamp-2 text-lg font-bold uppercase tracking-[0.08em]"
      >
        {brand.name}
      </span>
      {brand.tagline ? (
        <span
          style={styles.muted}
          className="line-clamp-2 text-[11px] uppercase tracking-[0.12em] opacity-80"
        >
          {brand.tagline}
        </span>
      ) : null}
      {showCount && count > 0 ? (
        <span style={styles.muted} className="text-[10px] uppercase tracking-[0.12em] opacity-70">
          {count === 1 ? t("brands.piecesOne", { count }) : t("brands.piecesOther", { count })}
        </span>
      ) : null}
    </div>
  );

  // The card photo wins; the brand logo stands in when no photo was uploaded.
  const image = brand.coverUrl || brand.logoUrl;

  const media = (fit: "cover" | "contain") => {
    if (!image) {
      return (
        <div className="flex size-full items-center justify-center p-6">
          <span className="font-display text-4xl font-bold">{initials(brand.name)}</span>
        </div>
      );
    }
    return (
      <img
        src={image}
        alt=""
        loading="lazy"
        className={
          fit === "cover" ? "size-full object-cover" : "max-h-full max-w-full object-contain"
        }
      />
    );
  };

  let body: ReactNode;
  if (brand.cardLayout === "overlay") {
    body = (
      <>
        <div className="absolute inset-0" style={styles.media}>
          {media("cover")}
          {image ? (
            <div data-brand-scrim className="absolute inset-0" style={styles.scrim} />
          ) : null}
        </div>
        <div
          className={`relative z-10 flex flex-1 flex-col p-6 ${POSITION[brand.cardTextPosition]}`}
        >
          {text}
        </div>
      </>
    );
  } else if (brand.cardLayout === "banded") {
    body = (
      <>
        <div className="relative flex-1 overflow-hidden" style={styles.media}>
          {media("cover")}
        </div>
        <div data-brand-band className="relative px-5 py-4" style={styles.band}>
          {text}
        </div>
      </>
    );
  } else {
    body = (
      <>
        <div className="flex flex-1 items-center justify-center p-6" style={styles.media}>
          {media("contain")}
        </div>
        <div className="px-5 pb-5">{text}</div>
      </>
    );
  }

  const classes = `group relative flex w-full flex-col overflow-hidden border border-border ${className}`;

  if (brand.linkUrl) {
    return (
      <a
        href={brand.linkUrl}
        data-brand-layout={brand.cardLayout}
        className={classes}
        style={styles.card}
      >
        {body}
      </a>
    );
  }

  return (
    <div data-brand-layout={brand.cardLayout} className={classes} style={styles.card}>
      {body}
    </div>
  );
}
