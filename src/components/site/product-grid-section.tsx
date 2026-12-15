import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Heart, Plus, Search, SlidersHorizontal, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { PageSection } from "@/lib/cms";
import { useCart } from "@/lib/cart";
import { formatMoney } from "@/lib/commerce";
import {
  SORT_OPTIONS,
  catalogCategories,
  catalogColors,
  catalogPriceBuckets,
  filterCatalog,
  type Collection,
  type Product,
  type SortKey,
} from "@/lib/storefront";
import { ShopFilterDrawer } from "./shop-filter-drawer";
import { resolveSectionStyle } from "./section-style";

const sizes = ["One Size"];
const NO_CATEGORIES: ReadonlyArray<{ slug: string; name: string }> = [];
const NO_COLORS: string[] = [];

export type FilterPatch = Partial<{
  collection: Collection;
  colors: string[];
  price: string | null;
  savedOnly: boolean;
  sort: SortKey;
}>;

export function ProductGridSection({
  products,
  section,
  categories = NO_CATEGORIES,
  initialCollection = "all",
  initialQuery = "",
  initialColors = NO_COLORS,
  initialPrice = null,
  initialSort = "featured",
  onFiltersChange,
}: {
  products: Product[];
  section: PageSection;
  categories?: ReadonlyArray<{ slug: string; name: string }>;
  initialCollection?: Collection;
  initialQuery?: string;
  initialColors?: string[];
  initialPrice?: string | null;
  initialSort?: SortKey;
  onFiltersChange?: (patch: FilterPatch) => void;
}) {
  const [collection, setCollection] = useState<Collection>(initialCollection);
  const [query, setQuery] = useState(initialQuery);
  const [colors, setColors] = useState<string[]>(initialColors);
  const [price, setPrice] = useState<string | null>(initialPrice);
  const [sort, setSort] = useState<SortKey>(initialSort);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [showSaved, setShowSaved] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sizesByProduct, setSizesByProduct] = useState<Record<string, string>>({});
  const { addToBag } = useCart();

  useEffect(() => {
    setCollection(initialCollection);
  }, [initialCollection]);
  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);
  useEffect(() => {
    setColors(initialColors);
  }, [initialColors]);
  useEffect(() => {
    setPrice(initialPrice);
  }, [initialPrice]);
  useEffect(() => {
    setSort(initialSort);
  }, [initialSort]);

  const categoryOptions = useMemo(
    () => catalogCategories(products, categories),
    [products, categories],
  );
  const colorFacets = useMemo(() => catalogColors(products), [products]);
  const priceBuckets = useMemo(() => catalogPriceBuckets(products), [products]);
  const filterOptions = useMemo(
    () => [
      { id: "all" as Collection, label: "All products" },
      ...categoryOptions.map((category) => ({
        id: category.slug as Collection,
        label: category.name,
      })),
    ],
    [categoryOptions],
  );

  const visibleProducts = useMemo(
    () =>
      filterCatalog(products, {
        collection,
        query,
        colors,
        price,
        savedIds,
        savedOnly: showSaved,
        sort,
      }),
    [products, collection, query, colors, price, savedIds, showSaved, sort],
  );

  function chooseCollection(next: Collection) {
    setCollection(next);
    onFiltersChange?.({ collection: next });
  }

  function toggleColor(value: string) {
    const next = colors.includes(value)
      ? colors.filter((entry) => entry !== value)
      : [...colors, value];
    setColors(next);
    onFiltersChange?.({ colors: next });
  }

  function changePrice(next: string | null) {
    setPrice(next);
    onFiltersChange?.({ price: next });
  }

  function changeSort(next: SortKey) {
    setSort(next);
    onFiltersChange?.({ sort: next });
  }

  function changeSaved(next: boolean) {
    setShowSaved(next);
    onFiltersChange?.({ savedOnly: next });
  }

  function resetFilters() {
    setQuery("");
    setShowSaved(false);
    setColors([]);
    setPrice(null);
    setCollection("all");
    onFiltersChange?.({ collection: "all", colors: [], price: null, savedOnly: false });
  }

  const hasFilters =
    collection !== "all" || query.trim() !== "" || showSaved || colors.length > 0 || Boolean(price);
  const activeFacetCount = colors.length + (price ? 1 : 0);
  const priceLabel = priceBuckets.find((bucket) => bucket.id === price)?.label;

  function toggleSaved(id: string) {
    setSavedIds((current) =>
      current.includes(id) ? current.filter((savedId) => savedId !== id) : [...current, id],
    );
  }

  const eyebrow =
    typeof section.config["eyebrow"] === "string" ? section.config["eyebrow"] : "The lineup";
  const s = resolveSectionStyle(section);

  return (
    <section
      style={s.wrapper}
      className="mx-auto max-w-[1600px] px-5 pb-14 pt-16 sm:px-8 md:px-14 md:pb-20 md:pt-20"
      id="shop"
    >
      <div className="flex flex-col gap-6 border-b border-border py-5 sm:flex-row sm:items-end sm:justify-between">
        <div style={s.content}>
          <p
            style={s.eyebrow}
            className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-hot-pink"
          >
            {eyebrow} / 01—{String(products.length).padStart(2, "0")}
          </p>
          <h2
            style={s.title}
            className="font-display text-[40px] font-bold leading-none sm:text-[52px]"
          >
            {section.title || "THE PET EDIT"}
          </h2>
        </div>
        <p style={s.subtitle} className="max-w-xs text-xs leading-5 text-muted-foreground">
          {section.subtitle || "Food, toys, beds and everyday essentials."}
        </p>
      </div>

      <div className="flex flex-col gap-4 border-b border-border py-4 sm:flex-row sm:items-center sm:justify-between">
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Filter products"
        >
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-haspopup="dialog"
            className={`flex h-8 items-center gap-1.5 rounded-none border px-3 text-[10px] font-bold uppercase tracking-[0.08em] transition ${
              activeFacetCount > 0
                ? "border-foreground bg-foreground text-background"
                : "border-border text-foreground hover:border-foreground"
            }`}
          >
            <SlidersHorizontal className="size-3.5" aria-hidden="true" />
            Filters
            {activeFacetCount > 0 ? (
              <span className="flex size-4 items-center justify-center rounded-full bg-hot-pink text-[9px] text-foreground">
                {activeFacetCount}
              </span>
            ) : null}
          </button>
          <span className="h-5 w-px bg-border" aria-hidden="true" />
          {filterOptions.map((filter) => (
            <Button
              key={filter.id}
              variant="ghost"
              aria-pressed={collection === filter.id}
              onClick={() => chooseCollection(filter.id)}
              className={`h-8 rounded-none px-3 text-[10px] font-bold uppercase tracking-[0.08em] ${collection === filter.id ? "bg-hot-pink text-foreground hover:bg-hot-pink" : "text-muted-foreground"}`}
            >
              {filter.label}
            </Button>
          ))}
          <Button
            variant="ghost"
            aria-pressed={showSaved}
            onClick={() => changeSaved(!showSaved)}
            className={`h-8 rounded-none px-3 text-[10px] font-bold uppercase tracking-[0.08em] ${showSaved ? "text-hot-pink" : "text-muted-foreground"}`}
          >
            <Heart className={`size-3.5 ${showSaved ? "fill-hot-pink" : ""}`} /> Saved
          </Button>
          {hasFilters ? (
            <button
              type="button"
              onClick={resetFilters}
              className="px-1 text-[10px] font-bold uppercase tracking-[0.08em] text-muted-foreground underline underline-offset-4"
            >
              Clear
            </button>
          ) : null}
        </div>
        <div className="flex items-center gap-3">
          <label className="relative block">
            <span className="sr-only">Search pieces</span>
            <Search
              className="absolute left-2 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search pieces"
              className="h-9 w-full border-b border-border bg-transparent pl-8 pr-2 text-xs outline-none placeholder:text-muted-foreground focus:border-hot-pink sm:w-44"
            />
          </label>
          <label className="flex items-center gap-1.5">
            <span className="sr-only">Sort by</span>
            <select
              value={sort}
              onChange={(event) => changeSort(event.target.value as SortKey)}
              className="h-9 rounded-none border border-border bg-transparent px-2 text-[10px] font-bold uppercase tracking-[0.08em] outline-none focus:border-hot-pink"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <p
            aria-live="polite"
            className="whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground"
          >
            {visibleProducts.length} pieces
          </p>
        </div>
      </div>

      {activeFacetCount > 0 ? (
        <div className="mt-4 flex flex-wrap items-center gap-2" aria-label="Active filters">
          {colors.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => toggleColor(value)}
              aria-label={`Remove ${value} filter`}
              className="flex h-8 items-center gap-2 rounded-none border border-border bg-secondary px-3 text-[10px] font-bold uppercase tracking-[0.08em]"
            >
              {value}
              <X className="size-3" aria-hidden="true" />
            </button>
          ))}
          {price && priceLabel ? (
            <button
              type="button"
              onClick={() => changePrice(null)}
              aria-label={`Remove ${priceLabel} filter`}
              className="flex h-8 items-center gap-2 rounded-none border border-border bg-secondary px-3 text-[10px] font-bold uppercase tracking-[0.08em]"
            >
              {priceLabel}
              <X className="size-3" aria-hidden="true" />
            </button>
          ) : null}
          <button
            type="button"
            onClick={resetFilters}
            className="px-1 text-[10px] font-bold uppercase tracking-[0.08em] text-muted-foreground underline underline-offset-4"
          >
            Clear all
          </button>
        </div>
      ) : null}

      {visibleProducts.length > 0 ? (
        <div className="grid grid-cols-2 gap-x-3 gap-y-8 pt-6 sm:gap-x-5 sm:gap-y-10 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-6">
          {visibleProducts.map((product, index) => {
            const selectedSize = sizesByProduct[product.id] ?? "M";
            const isSaved = savedIds.includes(product.id);
            return (
              <article key={product.id} className="group min-w-0">
                <div className="product-image relative overflow-hidden bg-secondary">
                  <img
                    src={product.image}
                    alt={`${product.name} in ${product.color}`}
                    width={768}
                    height={960}
                    loading={index < 2 ? "eager" : "lazy"}
                    className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.025]"
                  />
                  {product.badge && (
                    <span className="absolute left-2.5 top-2.5 z-10 bg-background px-2 py-1 text-[8px] font-bold uppercase tracking-[0.14em] sm:left-3 sm:top-3 sm:text-[9px]">
                      {product.badge}
                    </span>
                  )}
                  <Link
                    to="/products/$productId"
                    params={{ productId: product.id }}
                    aria-label={`View ${product.name}`}
                    className="absolute inset-0 z-0"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 hidden translate-y-2 items-center justify-between bg-background/95 px-3 py-2 text-[9px] font-bold uppercase tracking-[0.14em] opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100 sm:flex"
                  >
                    View details <ArrowUpRight className="size-3.5 text-hot-pink" />
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`${isSaved ? "Remove" : "Add"} ${product.name} ${isSaved ? "from" : "to"} saved items`}
                    aria-pressed={isSaved}
                    onClick={() => toggleSaved(product.id)}
                    className="absolute right-1.5 top-1.5 z-10 size-9 bg-background/85 hover:bg-background sm:right-2.5 sm:top-2.5"
                  >
                    <Heart className={`size-4 ${isSaved ? "fill-hot-pink text-hot-pink" : ""}`} />
                  </Button>
                </div>
                <div className="flex items-start justify-between gap-2 pt-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-xs font-bold sm:text-sm">
                      <Link
                        to="/products/$productId"
                        params={{ productId: product.id }}
                        className="transition-colors hover:text-hot-pink"
                      >
                        {product.name}
                      </Link>
                    </h3>
                    <p className="mt-1 text-[10px] text-muted-foreground sm:text-xs">
                      {product.color}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    {product.originalPrice && (
                      <span className="block text-[9px] text-muted-foreground line-through">
                        {formatMoney(product.originalPrice, "MAD")}
                      </span>
                    )}
                    <span className="text-xs font-semibold sm:text-sm">
                      {formatMoney(product.price, "MAD")}
                    </span>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <div
                    className="flex gap-0.5"
                    aria-label={`Selected size ${selectedSize} for ${product.name}`}
                  >
                    {sizes.map((size) => (
                      <Button
                        key={size}
                        variant="ghost"
                        aria-label={`${product.name}, size ${size}`}
                        aria-pressed={selectedSize === size}
                        onClick={() =>
                          setSizesByProduct((current) => ({ ...current, [product.id]: size }))
                        }
                        className={`size-[21px] rounded-none p-0 text-[8px] font-semibold sm:size-[28px] sm:text-[9px] ${selectedSize === size ? "bg-foreground text-background hover:bg-foreground hover:text-background" : "text-muted-foreground"}`}
                      >
                        {size}
                      </Button>
                    ))}
                  </div>
                  <Button
                    variant="ghost"
                    onClick={() => addToBag(product, selectedSize)}
                    aria-label={`Add ${product.name} in size ${selectedSize} to bag`}
                    className="size-[22px] rounded-none p-0 hover:text-hot-pink sm:size-8 sm:gap-1 sm:px-2 sm:text-[10px] [&_svg]:size-3 sm:[&_svg]:size-3.5"
                  >
                    <Plus className="size-3" />
                    <span className="sr-only sm:not-sr-only">Add</span>
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="flex min-h-56 flex-col items-center justify-center text-center">
          <p className="font-display text-3xl font-bold">NOTHING HERE (YET)</p>
          <p className="mt-2 text-sm text-muted-foreground">
            {showSaved ? "Save a piece to see it here." : "Try another search or collection."}
          </p>
          <Button variant="outline" onClick={resetFilters} className="mt-5 rounded-none text-xs">
            View the full collection
          </Button>
        </div>
      )}
      <p className="mt-7 text-[9px] uppercase tracking-[0.12em] text-muted-foreground">
        Prices in MAD · shipping calculated at checkout
      </p>

      <ShopFilterDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        categories={categoryOptions}
        colors={colorFacets}
        prices={priceBuckets}
        collection={collection}
        selectedColors={colors}
        price={price}
        savedOnly={showSaved}
        pieceCount={visibleProducts.length}
        onCollectionChange={chooseCollection}
        onToggleColor={toggleColor}
        onPriceChange={changePrice}
        onSavedChange={changeSaved}
        onClear={resetFilters}
      />
    </section>
  );
}
