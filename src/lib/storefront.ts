export type ProductCategory = "dogs" | "cats" | "foods" | "groom" | "bed" | "toys";

export const BRAND_CARD_LAYOUTS = ["stacked", "overlay", "banded"] as const;
export type BrandCardLayout = (typeof BRAND_CARD_LAYOUTS)[number];

export const BRAND_CARD_ALIGNS = ["left", "center", "right"] as const;
export type BrandCardAlign = (typeof BRAND_CARD_ALIGNS)[number];

export const BRAND_TEXT_POSITIONS = ["top", "center", "bottom"] as const;
export type BrandTextPosition = (typeof BRAND_TEXT_POSITIONS)[number];

export type Brand = {
  id: string;
  name: string;
  logoUrl: string | null;
  /** Optional line under the name on the card. */
  tagline: string;
  /** Card photo, separate from the brand logo. */
  coverUrl: string | null;
  /** `stacked` = photo in the box, `overlay` = photo behind the text, `banded` = text band. */
  cardLayout: BrandCardLayout;
  cardBackground: string | null;
  cardTextColor: string | null;
  cardMutedColor: string | null;
  cardBandColor: string | null;
  /** Photo scrim strength, 0-90. */
  cardOverlay: number;
  cardAlign: BrandCardAlign;
  cardTextPosition: BrandTextPosition;
  /** Blank renders a non-clickable card. */
  linkUrl: string;
  productCount?: number;
};

export type Product = {
  id: string;
  name: string;
  color: string;
  price: number;
  image: string;
  category: ProductCategory;
  badge?: string;
  originalPrice?: number;
  brand?: string;
  stock?: number;
  images?: string[];
  tagline: string;
  description: string;
  fabric: string;
  composition: string[];
  care: string[];
  fit: string;
  modelNote: string;
  features: string[];
};

export type Collection = "all" | ProductCategory | (string & {});

export const PRODUCT_CATEGORIES: ReadonlyArray<ProductCategory> = [
  "dogs",
  "cats",
  "foods",
  "groom",
  "bed",
  "toys",
];

export const categoryLabel = (category: string): string => {
  switch (category) {
    case "dogs":
      return "Dogs";
    case "cats":
      return "Cats";
    case "foods":
      return "Food";
    case "groom":
      return "Grooming";
    case "bed":
      return "Beds";
    case "toys":
      return "Toys";
    default:
      return category;
  }
};

export type CategoryOption = { slug: string; name: string };

/** Categories that actually have products, in the design's display order. */
export function catalogCategories(
  products: ReadonlyArray<{ category: string }>,
  categories: ReadonlyArray<{ slug: string; name: string }> = [],
): CategoryOption[] {
  const present = new Set(products.map((product) => product.category));
  const names = new Map(categories.map((category) => [category.slug, category.name]));
  const ordered = PRODUCT_CATEGORIES.filter((category) => present.has(category));
  const extras = [...present].filter((category) => !ordered.includes(category as ProductCategory));

  return [...ordered, ...extras].map((slug) => ({
    slug,
    name: names.get(slug) ?? categoryLabel(slug),
  }));
}

/** The colour words a product is tagged with: "Beige / Brown" → ["Beige", "Brown"]. */
export function colorTokens(color: string): string[] {
  return color
    .split(/[/,&·]+/)
    .map((token) => token.trim())
    .filter(Boolean);
}

export type ColorFacet = { value: string; label: string; count: number };

export function catalogColors(products: ReadonlyArray<{ color: string }>): ColorFacet[] {
  const counts = new Map<string, number>();
  for (const product of products) {
    for (const token of new Set(colorTokens(product.color))) {
      counts.set(token, (counts.get(token) ?? 0) + 1);
    }
  }
  return [...counts]
    .map(([value, count]) => ({ value, label: value, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

export type PriceBucket = {
  id: string;
  label: string;
  min: number;
  max: number | null;
  count: number;
};

const PRICE_BUCKETS: ReadonlyArray<Omit<PriceBucket, "count">> = [
  { id: "under-15", label: "Under 15", min: 0, max: 15 },
  { id: "15-25", label: "15 – 25", min: 15, max: 25 },
  { id: "25-40", label: "25 – 40", min: 25, max: 40 },
  { id: "over-40", label: "40+", min: 40, max: null },
];

export function catalogPriceBuckets(products: ReadonlyArray<{ price: number }>): PriceBucket[] {
  return PRICE_BUCKETS.map((bucket) => ({
    ...bucket,
    count: products.filter(
      (product) =>
        product.price >= bucket.min && (bucket.max === null || product.price < bucket.max),
    ).length,
  })).filter((bucket) => bucket.count > 0);
}

export type SortKey = "featured" | "price-asc" | "price-desc" | "name";

export const SORT_OPTIONS: ReadonlyArray<{ value: SortKey; label: string }> = [
  { value: "featured", label: "Featured" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "name", label: "Alphabetical" },
];

export const SORT_KEYS: readonly SortKey[] = SORT_OPTIONS.map((option) => option.value);

export type CatalogFilters = {
  collection: Collection;
  query: string;
  colors: string[];
  price: string | null;
  savedIds: string[];
  savedOnly: boolean;
  sort: SortKey;
};

function matchesPrice(price: number, bucketId: string | null): boolean {
  if (!bucketId) return true;
  const bucket = PRICE_BUCKETS.find((entry) => entry.id === bucketId);
  if (!bucket) return true;
  return price >= bucket.min && (bucket.max === null || price < bucket.max);
}

function matchesColors(product: Product, selected: string[]): boolean {
  if (selected.length === 0) return true;
  const tokens = colorTokens(product.color).map((token) => token.toLowerCase());
  return selected.some((value) => tokens.includes(value.toLowerCase()));
}

function sortProducts(items: Product[], sort: SortKey): Product[] {
  if (sort === "featured") return items;
  const sorted = [...items];
  switch (sort) {
    case "price-asc":
      return sorted.sort((a, b) => a.price - b.price);
    case "price-desc":
      return sorted.sort((a, b) => b.price - a.price);
    case "name":
      return sorted.sort((a, b) => a.name.localeCompare(b.name));
  }
}

export function filterCatalog(items: Product[], filters: CatalogFilters): Product[] {
  const normalizedQuery = filters.query.trim().toLowerCase();
  const filtered = items.filter((product) => {
    const matchesCollection =
      filters.collection === "all" || product.category === filters.collection;
    const haystack =
      `${product.name} ${product.color} ${product.category} ${product.tagline} ${product.fabric} ${product.composition.join(" ")}`.toLowerCase();
    const matchesQuery = haystack.includes(normalizedQuery);
    const matchesSaved = !filters.savedOnly || filters.savedIds.includes(product.id);
    return (
      matchesCollection &&
      matchesQuery &&
      matchesSaved &&
      matchesColors(product, filters.colors) &&
      matchesPrice(product.price, filters.price)
    );
  });

  return sortProducts(filtered, filters.sort);
}

export function getRelatedProducts(product: Product, catalog: Product[], limit = 3): Product[] {
  const others = catalog.filter((item) => item.id !== product.id);
  const sameBrand = product.brand ? others.filter((item) => item.brand === product.brand) : [];
  const sameCategory = others.filter(
    (item) => !sameBrand.includes(item) && item.category === product.category,
  );
  const rest = others.filter((item) => !sameBrand.includes(item) && !sameCategory.includes(item));
  return [...sameBrand, ...sameCategory, ...rest].slice(0, limit);
}

export function filterProducts(
  items: Product[],
  collection: Collection,
  query: string,
  savedIds: string[] = [],
  savedOnly = false,
) {
  return filterCatalog(items, {
    collection,
    query,
    colors: [],
    price: null,
    savedIds,
    savedOnly,
    sort: "featured",
  });
}
