import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { CategoryOption, Collection, ColorFacet, PriceBucket } from "@/lib/storefront";

export type ShopFilterDrawerProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: CategoryOption[];
  colors: ColorFacet[];
  prices: PriceBucket[];
  collection: Collection;
  selectedColors: string[];
  price: string | null;
  savedOnly: boolean;
  pieceCount: number;
  onCollectionChange: (value: Collection) => void;
  onToggleColor: (value: string) => void;
  onPriceChange: (value: string | null) => void;
  onSavedChange: (value: boolean) => void;
  onClear: () => void;
};

/** Full filter surface for the shop. Every control mirrors the URL state. */
export function ShopFilterDrawer({
  open,
  onOpenChange,
  categories,
  colors,
  prices,
  collection,
  selectedColors,
  price,
  savedOnly,
  pieceCount,
  onCollectionChange,
  onToggleColor,
  onPriceChange,
  onSavedChange,
  onClear,
}: ShopFilterDrawerProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 bg-background p-0 sm:max-w-md"
      >
        <SheetHeader className="border-b border-border px-6 py-5 text-left">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-hot-pink">
            PetPals / Filters
          </p>
          <SheetTitle className="font-display mt-1 text-3xl font-bold leading-none">
            Find their favourite.
          </SheetTitle>
          <SheetDescription className="text-xs">
            Category, colour, price or saved products.
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-6 py-6">
          <Facet title="Category">
            <div className="flex flex-wrap gap-2">
              <FacetPill active={collection === "all"} onClick={() => onCollectionChange("all")}>
                All products
              </FacetPill>
              {categories.map((category) => (
                <FacetPill
                  key={category.slug}
                  active={collection === category.slug}
                  onClick={() => onCollectionChange(category.slug)}
                >
                  {category.name}
                </FacetPill>
              ))}
            </div>
          </Facet>

          {colors.length > 0 ? (
            <Facet title="Colour" hint="Select one or more">
              <div className="grid grid-cols-2 gap-2">
                {colors.map((color) => (
                  <FacetPill
                    key={color.value}
                    active={selectedColors.includes(color.value)}
                    count={color.count}
                    onClick={() => onToggleColor(color.value)}
                  >
                    {color.label}
                  </FacetPill>
                ))}
              </div>
            </Facet>
          ) : null}

          {prices.length > 0 ? (
            <Facet title="Price">
              <div className="flex flex-wrap gap-2">
                {prices.map((bucket) => (
                  <FacetPill
                    key={bucket.id}
                    active={price === bucket.id}
                    count={bucket.count}
                    onClick={() => onPriceChange(price === bucket.id ? null : bucket.id)}
                  >
                    {bucket.label}
                  </FacetPill>
                ))}
              </div>
            </Facet>
          ) : null}

          <Facet title="Saved">
            <FacetPill active={savedOnly} onClick={() => onSavedChange(!savedOnly)}>
              Saved products only
            </FacetPill>
          </Facet>
        </div>

        <SheetFooter className="flex-col gap-3 border-t border-border px-6 py-5">
          <Button
            onClick={() => onOpenChange(false)}
            className="h-11 w-full rounded-none bg-hot-pink text-[11px] font-bold uppercase tracking-[0.12em] text-foreground hover:bg-hot-pink"
          >
            Show {pieceCount} {pieceCount === 1 ? "product" : "products"}
          </Button>
          <button
            type="button"
            onClick={onClear}
            className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground underline underline-offset-4 hover:text-foreground"
          >
            Clear all filters
          </button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

function Facet({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="mb-7 last:mb-0">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h3 className="text-[10px] font-bold uppercase tracking-[0.16em]">{title}</h3>
        {hint ? <span className="text-[10px] text-muted-foreground">{hint}</span> : null}
      </div>
      {children}
    </section>
  );
}

function FacetPill({
  active,
  count,
  onClick,
  children,
}: {
  active: boolean;
  count?: number;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`flex min-h-9 items-center justify-between gap-2 rounded-none border px-3 text-[10px] font-bold uppercase tracking-[0.08em] transition ${
        active
          ? "border-hot-pink bg-hot-pink text-foreground"
          : "border-border bg-background text-foreground hover:border-foreground"
      }`}
    >
      <span>{children}</span>
      {typeof count === "number" && count > 0 ? (
        <span className={`text-[9px] ${active ? "text-foreground/70" : "text-muted-foreground"}`}>
          {count}
        </span>
      ) : null}
    </button>
  );
}
