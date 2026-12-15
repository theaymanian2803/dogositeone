import { useMemo } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { BagSheet } from "@/components/bag-sheet";
import { ProductGridSection } from "@/components/site/product-grid-section";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { ThemeStyle } from "@/components/site/theme-style";
import type { PageSection } from "@/lib/cms";
import { customerSessionFn, getStoreSettingsFn, listCategoriesFn, listProductsFn } from "@/lib/api";
import { SORT_KEYS, categoryLabel, type Collection, type SortKey } from "@/lib/storefront";

type ShopSearch = {
  category?: string | undefined;
  q?: string | undefined;
  colors?: string | undefined;
  price?: string | undefined;
  sort?: string | undefined;
};

export const Route = createFileRoute("/shop")({
  validateSearch: (search: Record<string, unknown>): ShopSearch => ({
    category: typeof search["category"] === "string" ? search["category"] : undefined,
    q: typeof search["q"] === "string" ? search["q"] : undefined,
    colors: typeof search["colors"] === "string" ? search["colors"] : undefined,
    price: typeof search["price"] === "string" ? search["price"] : undefined,
    sort: typeof search["sort"] === "string" ? search["sort"] : undefined,
  }),
  loader: async () => {
    const [products, settings, session, categories] = await Promise.all([
      listProductsFn(),
      getStoreSettingsFn(),
      customerSessionFn(),
      listCategoriesFn(),
    ]);
    return { products, settings, user: session.user, categories };
  },
  head: () => ({
    meta: [
      { title: "Shop — PetPals" },
      {
        name: "description",
        content: "Shop PetPals food, treats, toys, beds and grooming essentials.",
      },
    ],
  }),
  component: ShopPage,
});

function ShopPage() {
  const { products, settings, user, categories } = Route.useLoaderData();
  const { category, q, colors, price, sort } = Route.useSearch();
  const navigate = Route.useNavigate();
  const active = categories.find((entry) => entry.slug === category);
  const initialCollection: Collection = (active?.slug as Collection | undefined) ?? "all";

  const initialColors = useMemo(() => (colors ? colors.split(",").filter(Boolean) : []), [colors]);
  const initialPrice = price ?? null;
  const initialSort: SortKey = SORT_KEYS.includes(sort as SortKey) ? (sort as SortKey) : "featured";

  const section: PageSection = {
    id: "shop",
    key: "shop",
    type: "product_grid",
    title: active ? categoryLabel(active.slug) : "SHOP PET ESSENTIALS",
    subtitle: active
      ? `Everything in ${categoryLabel(active.slug).toLowerCase()}, picked for happy pets.`
      : "Food, toys, beds and everyday essentials for happy dogs and cats.",
    imageUrl: "",
    visible: true,
    sortOrder: 0,
    config: {
      eyebrow: "Shop",
      description: "Food, toys, beds and everyday essentials for happy dogs and cats.",
      filter: initialCollection,
    },
  };

  return (
    <main className="min-h-screen bg-background text-foreground">
      <ThemeStyle theme={settings.store_theme} />
      <SiteHeader settings={settings} user={user} />
      <ProductGridSection
        products={products}
        categories={categories}
        section={section}
        initialCollection={initialCollection}
        initialQuery={q ?? ""}
        initialColors={initialColors}
        initialPrice={initialPrice}
        initialSort={initialSort}
        onFiltersChange={(patch) => {
          void navigate({
            to: "/shop",
            replace: true,
            search: (previous) => {
              const next = { ...previous };
              if (patch.collection !== undefined) {
                if (patch.collection === "all") delete next.category;
                else next.category = patch.collection;
              }
              if (patch.colors !== undefined) {
                if (patch.colors.length > 0) next.colors = patch.colors.join(",");
                else delete next.colors;
              }
              if (patch.price !== undefined) {
                if (patch.price) next.price = patch.price;
                else delete next.price;
              }
              if (patch.sort !== undefined) {
                if (patch.sort === "featured") delete next.sort;
                else next.sort = patch.sort;
              }
              return next;
            },
          });
        }}
      />
      <SiteFooter settings={settings} />
      <BagSheet />
    </main>
  );
}
