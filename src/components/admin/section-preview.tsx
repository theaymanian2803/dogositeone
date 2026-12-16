import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type CSSProperties,
} from "react";
import { ChevronDown, LayoutTemplate } from "lucide-react";

import { SectionRenderer } from "@/components/site/section-renderer";
import { LocaleProvider } from "@/lib/locale";
import type { JsonValue, PageSection, SectionType } from "@/lib/cms";

/* ------------------------------------------------------------------ *
 * Section type picker
 *
 * A native <select> cannot report hover or focus per <option> in every
 * browser, so the type field is a custom listbox: the trigger keeps the
 * current choice, the list reports hover/focus for the live preview and
 * the arrow keys move real focus between options.
 * ------------------------------------------------------------------ */

export type SectionTypeMeta = { value: SectionType; label: string; hint: string };

export function SectionTypePicker({
  types,
  value,
  onSelect,
  onPreview,
  onDismiss,
  onOpenChange,
}: {
  types: ReadonlyArray<SectionTypeMeta>;
  value: SectionType;
  onSelect: (type: SectionType) => void;
  /** Fires on hover and on keyboard focus, so the preview follows both. */
  onPreview: (type: SectionType) => void;
  /** The list closed without a pick: go back to previewing the chosen type. */
  onDismiss: () => void;
  /**
   * Reports the list state so the dialog can keep Escape for the list while it
   * is open, instead of closing the whole modal.
   */
  onOpenChange?: (open: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const selectedIndex = Math.max(
    0,
    types.findIndex((entry) => entry.value === value),
  );
  const [activeIndex, setActiveIndex] = useState(selectedIndex);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const dismissRef = useRef(onDismiss);
  dismissRef.current = onDismiss;
  const openChangeRef = useRef(onOpenChange);
  openChangeRef.current = onOpenChange;

  /** Every open/close goes through here so the dialog stays in sync. */
  function setListOpen(next: boolean) {
    setOpen(next);
    openChangeRef.current?.(next);
  }

  const selected: SectionTypeMeta = types[selectedIndex] ??
    types[0] ?? { value, label: String(value), hint: "" };

  // A click anywhere else closes the list, like any dropdown.
  useEffect(() => {
    if (!open) return;
    function handlePointerDown(event: PointerEvent) {
      const target = event.target as Node | null;
      if (triggerRef.current?.contains(target) || listRef.current?.contains(target)) return;
      setListOpen(false);
      dismissRef.current();
    }
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [open]);

  function focusOption(index: number) {
    const clamped = Math.min(Math.max(index, 0), types.length - 1);
    setActiveIndex(clamped);
    const node = optionRefs.current[clamped];
    if (node) {
      node.focus();
      node.scrollIntoView?.({ block: "nearest" });
    }
  }

  function openList(index: number) {
    setListOpen(true);
    // The list is not in the DOM yet: focus it on the next frame.
    window.requestAnimationFrame(() => focusOption(index));
  }

  function close(refocus: boolean) {
    setListOpen(false);
    dismissRef.current();
    if (refocus) triggerRef.current?.focus();
  }

  function choose(entry: SectionTypeMeta) {
    onSelect(entry.value);
    setListOpen(false);
    triggerRef.current?.focus();
  }

  function handleTriggerKeyDown(event: React.KeyboardEvent<HTMLButtonElement>) {
    switch (event.key) {
      case "ArrowDown":
      case "ArrowUp":
        event.preventDefault();
        if (open) focusOption(activeIndex);
        else openList(selectedIndex);
        break;
      case "Enter":
      case " ":
        event.preventDefault();
        if (open) close(true);
        else openList(selectedIndex);
        break;
      case "Escape":
        if (open) {
          event.preventDefault();
          close(true);
        }
        break;
      default:
        break;
    }
  }

  function handleOptionKeyDown(event: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        focusOption(index + 1);
        break;
      case "ArrowUp":
        event.preventDefault();
        focusOption(index - 1);
        break;
      case "Home":
        event.preventDefault();
        focusOption(0);
        break;
      case "End":
        event.preventDefault();
        focusOption(types.length - 1);
        break;
      case "Enter":
      case " ":
        event.preventDefault();
        {
          const entry = types[index];
          if (entry) choose(entry);
        }
        break;
      case "Escape":
        event.preventDefault();
        close(true);
        break;
      case "Tab":
        // Let the browser move on, but drop the hover preview first.
        setListOpen(false);
        dismissRef.current();
        break;
      default:
        break;
    }
  }

  return (
    <div>
      <span id="section-type-label" className="text-[10px] font-bold uppercase tracking-[0.12em]">
        Type
      </span>
      <div className="relative mt-1.5">
        <button
          ref={triggerRef}
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls="section-type-list"
          aria-labelledby="section-type-label section-type-value"
          onClick={() => (open ? close(false) : openList(selectedIndex))}
          onKeyDown={handleTriggerKeyDown}
          className="flex min-h-10 w-full items-center justify-between gap-3 border border-border bg-background px-3 py-2 text-left text-sm outline-none focus:border-hot-pink"
        >
          <span className="min-w-0">
            <span id="section-type-value" className="block truncate font-semibold">
              {selected?.label}
            </span>
            <span className="block truncate text-[11px] text-muted-foreground">
              {selected?.hint}
            </span>
          </span>
          <ChevronDown
            aria-hidden="true"
            className={`size-4 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`}
          />
        </button>

        {open && (
          <div
            ref={listRef}
            id="section-type-list"
            role="listbox"
            aria-labelledby="section-type-label"
            className="mt-1 max-h-64 overflow-y-auto border border-border bg-background shadow-lg"
          >
            {types.map((entry, index) => {
              const isSelected = entry.value === value;
              const isActive = index === activeIndex;
              return (
                <button
                  key={entry.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  tabIndex={-1}
                  ref={(node) => {
                    optionRefs.current[index] = node;
                  }}
                  onMouseEnter={() => {
                    setActiveIndex(index);
                    onPreview(entry.value);
                  }}
                  onFocus={() => {
                    setActiveIndex(index);
                    onPreview(entry.value);
                  }}
                  onClick={() => choose(entry)}
                  onKeyDown={(event) => handleOptionKeyDown(event, index)}
                  className={`flex w-full items-start gap-2 border-l-2 px-3 py-2 text-left transition-colors ${
                    isActive
                      ? "border-hot-pink bg-secondary"
                      : "border-transparent hover:bg-secondary/60"
                  }`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-xs font-semibold">{entry.label}</span>
                      {isSelected && (
                        <span className="shrink-0 border border-hot-pink/40 bg-hot-pink/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em]">
                          Current
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-4 text-muted-foreground">
                      {entry.hint}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Live preview
 *
 * The pane renders the storefront's own SectionRenderer inside a scaled
 * frame, so what the buyer sees is the real section — same components,
 * same defaults — and never a hand-drawn mock-up.
 * ------------------------------------------------------------------ */

/** Types whose section component exists in section-renderer.tsx. */
const PREVIEWABLE_TYPES: ReadonlyArray<SectionType> = [
  "hero",
  "product_grid",
  "promo",
  "custom_banner",
  "rich_text",
  "categories",
  "products",
  "lookbook",
  "reviews",
  "featured_brand",
  "brands",
];

/** Where a short layout badge on the fallback card comes from. */
const LAYOUT_TAGS: Record<string, string> = {
  hero: "Full width",
  hero_slides: "Full width · slider",
  hero_collage: "Full width · collage",
  hero_compare: "Full width · compare",
  sidebar_hero: "Split · sidebar",
  kinetic_hero: "Full width",
  norven_hero: "Full width",
  product_grid: "Product grid",
  product_rows: "Product rows",
  product_row: "Product row",
  products: "Card row",
  categories: "Category grid",
  category_cards: "Card grid",
  category_strip: "Strip",
  category_circles: "Circle grid",
  category_chips: "Chips",
  link_grid: "Link grid",
  promo: "Full width",
  promo_grid: "Card grid",
  featured_banner: "Full width",
  cta: "Full width",
  cta_band: "Full width",
  cta_poster: "Full width",
  wide_cards: "Card grid",
  custom_banner: "Split",
  rich_text: "Single column",
  lookbook: "Image grid",
  gallery: "Image grid",
  photo_mosaic: "Mosaic",
  image_cards: "Image grid",
  kinetic_marquee: "Marquee",
  ticker: "Marquee",
  reviews: "Card row",
  review_cards: "Card row",
  testimonials: "Card row",
  kinetic_testimonials: "Card row",
  norven_review: "Card row",
  featured_brand: "Split",
  brands: "Logo grid",
  service_strip: "Icon strip",
  service_grid: "Card grid",
  features: "Card grid",
  feature_strip: "Icon strip",
  benefit_grid: "Card grid",
  benefits: "Icon strip",
  values_strip: "Icon strip",
  kinetic_trust: "Icon strip",
  compare: "Slider",
  services: "Service cards",
  pricing: "Pricing columns",
  advisor: "Form",
  booking: "Form",
  quote_form: "Form",
  locker: "Form",
  faq: "Accordion list",
  story: "Split",
  about: "Split",
  about_split: "Split",
  editorial_split: "Split",
  heritage: "Split",
  split_story: "Split",
  norven_intro: "Split",
  norven_journal: "Journal",
  norven_season: "Card row",
  norven_collage: "Collage",
  norven_products: "Card row",
  norven_customize: "Split",
  journal: "Journal",
  newsletter: "Form",
  ingredients: "Card grid",
  ritual: "Card grid",
  compounds: "Card grid",
  steps: "Card grid",
  experience_list: "List",
  kinetic_bundle: "Card grid",
  spotlight: "Split",
  stay_deck: "Card row",
};

/** The desktop width the storefront is designed against. */
const FRAME_WIDTH = 1200;
const CANVAS_HEIGHT = 900;

/**
 * Sample content for the sections the admin fills through config arrays. It is
 * only used where the form is still blank, so the pane shows the real layout
 * instead of an empty band. Nothing here is ever written to the database.
 */
const PREVIEW_SAMPLE_CONFIG: Record<string, JsonValue> = {};

function isBlankValue(value: JsonValue | undefined): boolean {
  if (value === undefined || value === null) return true;
  if (typeof value === "string") return value.trim() === "";
  if (Array.isArray(value)) return value.length === 0;
  return false;
}

type PreviewCopy = { title: string; subtitle: string; eyebrow: string };

/** Generic sample copy for a new section whose fields are still blank. */
const PREVIEW_COPY_EN: Record<string, PreviewCopy> = {
  hero: {
    title: "Step into the spotlight",
    subtitle: "Fresh drops and everyday essentials, all in one place.",
    eyebrow: "New season",
  },
  product_grid: {
    title: "Shop all",
    subtitle: "Every piece, one grid.",
    eyebrow: "The collection",
  },
  products: {
    title: "Best sellers",
    subtitle: "The pieces everyone is reaching for.",
    eyebrow: "Popular right now",
  },
  categories: {
    title: "Shop by category",
    subtitle: "Find exactly what you are looking for.",
    eyebrow: "Collections",
  },
  promo: {
    title: "The season sale is on",
    subtitle: "Limited-time prices on selected styles.",
    eyebrow: "Limited offer",
  },
  custom_banner: {
    title: "Built for every day",
    subtitle: "Comfort, style and performance in one piece.",
    eyebrow: "Featured",
  },
  rich_text: {
    title: "Our story",
    subtitle: "The details that make the difference.",
    eyebrow: "About us",
  },
  services: {
    title: "Why shop with us",
    subtitle: "Everything you need for a smooth experience.",
    eyebrow: "Services",
  },
  reviews: {
    title: "What our customers say",
    subtitle: "Real words from happy customers.",
    eyebrow: "Reviews",
  },
  brands: {
    title: "Shop by brand",
    subtitle: "The labels we carry.",
    eyebrow: "Brands",
  },
  lookbook: {
    title: "Lookbook",
    subtitle: "Styled by our community.",
    eyebrow: "Lookbook",
  },
  faq: {
    title: "Frequently asked questions",
    subtitle: "Everything you need to know.",
    eyebrow: "FAQ",
  },
  compare: {
    title: "Before / after",
    subtitle: "Compare the details side by side.",
    eyebrow: "Before / after",
  },
  journal: {
    title: "Latest stories",
    subtitle: "News, guides and inspiration.",
    eyebrow: "Journal",
  },
  form: {
    title: "Ready when you are",
    subtitle: "Tell us what you need and we will take it from there.",
    eyebrow: "Get started",
  },
  stats: {
    title: "How it works",
    subtitle: "A simple process from start to finish.",
    eyebrow: "How it works",
  },
  story: {
    title: "Our story",
    subtitle: "The details that make the difference.",
    eyebrow: "About",
  },
};

const PREVIEW_COPY_FR: Record<string, PreviewCopy> = {
  hero: {
    title: "Entrez dans la lumière",
    subtitle: "Nouveautés et essentiels du quotidien, réunis au même endroit.",
    eyebrow: "Nouvelle saison",
  },
  product_grid: {
    title: "Toute la collection",
    subtitle: "Toutes les pièces au même endroit.",
    eyebrow: "La collection",
  },
  products: {
    title: "Meilleures ventes",
    subtitle: "Les pièces que tout le monde recherche.",
    eyebrow: "Tendances",
  },
  categories: {
    title: "Acheter par catégorie",
    subtitle: "Trouvez exactement ce que vous cherchez.",
    eyebrow: "Collections",
  },
  promo: {
    title: "La vente de saison est lancée",
    subtitle: "Des prix limités sur une sélection de styles.",
    eyebrow: "Offre limitée",
  },
  custom_banner: {
    title: "Pensé pour tous les jours",
    subtitle: "Confort, style et performance réunis.",
    eyebrow: "À la une",
  },
  rich_text: {
    title: "Notre histoire",
    subtitle: "Les détails qui font la différence.",
    eyebrow: "À propos",
  },
  services: {
    title: "Pourquoi nous choisir",
    subtitle: "Tout ce qu'il faut pour une expérience sereine.",
    eyebrow: "Services",
  },
  reviews: {
    title: "Ce que disent nos clients",
    subtitle: "Des avis authentiques de clients satisfaits.",
    eyebrow: "Avis clients",
  },
  brands: {
    title: "Nos marques",
    subtitle: "Les marques que nous proposons.",
    eyebrow: "Marques",
  },
  lookbook: {
    title: "Lookbook",
    subtitle: "Porté par notre communauté.",
    eyebrow: "Lookbook",
  },
  faq: {
    title: "Questions fréquentes",
    subtitle: "Tout ce qu'il faut savoir.",
    eyebrow: "FAQ",
  },
  compare: {
    title: "Avant / après",
    subtitle: "Comparez les détails côte à côte.",
    eyebrow: "Avant / après",
  },
  journal: {
    title: "Derniers articles",
    subtitle: "Actualités, guides et inspirations.",
    eyebrow: "Journal",
  },
  form: {
    title: "À votre écoute",
    subtitle: "Dites-nous ce qu'il vous faut, on s'occupe du reste.",
    eyebrow: "Commencer",
  },
  stats: {
    title: "Comment ça marche",
    subtitle: "Un parcours simple du début à la fin.",
    eyebrow: "Étapes",
  },
  story: {
    title: "Notre histoire",
    subtitle: "Les détails qui font la différence.",
    eyebrow: "À propos",
  },
};

const PREVIEW_COPY_GROUPS: Array<[RegExp, string]> = [
  [/hero/, "hero"],
  [/^product_grid$/, "product_grid"],
  [/^products$|^product_rows$|^product_row$/, "products"],
  [/category/, "categories"],
  [/promo|cta|banner|band|poster/, "promo"],
  [/custom_banner/, "custom_banner"],
  [/rich_text/, "rich_text"],
  [/service|feature|benefit|perk|value|trust/, "services"],
  [/review|testimonial/, "reviews"],
  [/brand/, "brands"],
  [/lookbook|gallery|collage|mosaic|image_cards|wide_cards/, "lookbook"],
  [/^faq$/, "faq"],
  [/compare/, "compare"],
  [/journal|newsletter|blog/, "journal"],
  [/form|booking|advisor|quote|locker|contact/, "form"],
  [/stats|steps|process|timeline/, "stats"],
  [/story|about|heritage|editorial|intro|split/, "story"],
];

function previewCopyFor(
  type: SectionType,
  meta: SectionTypeMeta,
  language: "en" | "fr",
): PreviewCopy {
  const table = language === "fr" ? PREVIEW_COPY_FR : PREVIEW_COPY_EN;
  const exact = table[type];
  if (exact) return exact;
  for (const [pattern, key] of PREVIEW_COPY_GROUPS) {
    if (pattern.test(type)) {
      const copy = table[key];
      if (copy) return copy;
    }
  }
  return { title: meta.label, subtitle: meta.hint, eyebrow: meta.label };
}

/** Falls back to the sample content, but never overrides what the admin typed. */
function withPreviewDefaults(
  config: Record<string, JsonValue>,
  catalogImages: string[],
  copy: PreviewCopy,
): Record<string, JsonValue> {
  const next: Record<string, JsonValue> = { ...config };
  for (const [key, value] of Object.entries(PREVIEW_SAMPLE_CONFIG)) {
    if (isBlankValue(next[key])) next[key] = value;
  }
  if (isBlankValue(next["eyebrow"])) next["eyebrow"] = copy.eyebrow;
  if (isBlankValue(next["description"])) next["description"] = copy.subtitle;
  // A photo grid with nothing in it reads as broken, so borrow the catalog.
  if (isBlankValue(next["images"]) && catalogImages.length > 0) {
    next["images"] = catalogImages;
  }
  return next;
}

/** Real photos from the catalog, so an image grid is never empty. */
function catalogImages(products: unknown[] | undefined): string[] {
  if (!products) return [];
  const images: string[] = [];
  for (const product of products) {
    if (!product || typeof product !== "object") continue;
    const value = (product as { image?: unknown }).image;
    if (typeof value === "string" && value.trim()) images.push(value);
    if (images.length >= 6) break;
  }
  return images;
}

/** A SectionRenderer's own props, so this file ports to every build as-is. */
type RendererProps = ComponentProps<typeof SectionRenderer>;

export type SectionPreviewData = {
  products?: unknown[];
  categories?: unknown[];
  brands?: unknown[];
  reviews?: unknown[];
  currency?: string;
  whatsapp?: unknown;
  theme?: {
    displayFont?: string;
    bodyFont?: string;
    accent?: string;
    ink?: string;
  } | null;
  language?: "en" | "fr";
};

export function SectionPreview({
  meta,
  section,
  data,
  mode,
  configIssue,
  configKeys,
}: {
  meta: SectionTypeMeta;
  /** The section a save would write, built from the current form. */
  section: PageSection;
  data: SectionPreviewData;
  mode: "selected" | "hover";
  configIssue?: string;
  configKeys: string[];
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.3);
  const [height, setHeight] = useState(Math.round(CANVAS_HEIGHT * 0.3));
  const [rootVars, setRootVars] = useState<CSSProperties>({});
  const previewable = PREVIEWABLE_TYPES.includes(section.type);
  const language: "en" | "fr" = data.language === "fr" ? "fr" : "en";
  const copy = useMemo(
    () => previewCopyFor(section.type, meta, language),
    [section.type, meta, language],
  );

  // The admin shell forces its own colours; this preview stands in for the
  // storefront, so read the storefront canvas tokens from the root and use
  // the saved theme for the accent, ink and fonts.
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const computed = window.getComputedStyle(document.documentElement);
      const names = [
        "--background",
        "--foreground",
        "--card",
        "--card-foreground",
        "--popover",
        "--popover-foreground",
        "--primary",
        "--primary-foreground",
        "--secondary",
        "--secondary-foreground",
        "--muted",
        "--muted-foreground",
        "--accent",
        "--accent-foreground",
        "--border",
        "--input",
        "--ring",
        "--destructive",
        "--destructive-foreground",
      ];
      const next: Record<string, string> = {};
      for (const name of names) {
        const value = computed.getPropertyValue(name).trim();
        if (value) next[name] = value;
      }
      setRootVars(next as CSSProperties);
    } catch {
      // Keep the admin defaults if the browser refuses computed styles.
    }
  }, []);

  const theme = data.theme;
  const themeVars = {
    ...rootVars,
    ...(theme?.accent ? { "--hot-pink": theme.accent, "--primary": theme.accent } : {}),
    ...(theme?.ink ? { "--app-ink": theme.ink, "--foreground": theme.ink, color: theme.ink } : {}),
    ...(theme?.displayFont ? { "--app-font-display": `"${theme.displayFont}", sans-serif` } : {}),
    ...(theme?.bodyFont ? { "--app-font-sans": `"${theme.bodyFont}", sans-serif` } : {}),
  } as CSSProperties;

  /** The section as the pane paints it: live form values, then sample content. */
  const renderedSection = useMemo(() => {
    const images = catalogImages(data.products);
    return {
      ...section,
      title: section.title.trim() ? section.title : copy.title,
      subtitle: section.subtitle.trim() ? section.subtitle : copy.subtitle,
      // A section with no image yet would render a broken <img>; show a
      // catalog photo instead so the layout reads correctly.
      imageUrl: section.imageUrl || images[0] || "",
      config: withPreviewDefaults(section.config, images, copy),
    };
  }, [section, data.products, copy]);

  // Fit the desktop storefront canvas inside the pane and grow with the section.
  useEffect(() => {
    const frame = frameRef.current;
    const content = contentRef.current;
    if (!frame || !content) return;
    const update = () => {
      const width = frame.clientWidth;
      const nextScale = width > 0 ? Math.min(1, width / FRAME_WIDTH) : 0.3;
      const contentHeight = content.offsetHeight || content.scrollHeight || 0;
      setScale(nextScale);
      if (contentHeight > 0) setHeight(Math.max(180, Math.ceil(contentHeight * nextScale)));
    };
    update();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", update);
      return () => window.removeEventListener("resize", update);
    }
    const observer = new ResizeObserver(update);
    observer.observe(frame);
    observer.observe(content);
    return () => observer.disconnect();
  }, []);

  const rendererProps = useMemo(
    () =>
      ({
        section: renderedSection,
        products: data.products ?? [],
        categories: data.categories ?? [],
        brands: data.brands ?? [],
        reviews: data.reviews ?? [],
        currency: data.currency,
        whatsapp: data.whatsapp,
        // Props only some builds declare; the cast keeps this file portable.
        purchasedIds: [],
        signedIn: false,
        headingLevel: "h2",
      }) as unknown as RendererProps,
    [renderedSection, data],
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[10px] font-bold uppercase tracking-[0.12em]">Live preview</p>
        <span
          className={`inline-flex items-center border px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em] ${
            mode === "hover"
              ? "border-hot-pink/40 bg-hot-pink/10"
              : "border-border text-muted-foreground"
          }`}
        >
          {mode === "hover" ? "Hover preview" : "Selected type"}
        </span>
      </div>

      <div className="border border-border">
        <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
          <span className="truncate text-xs font-semibold">{meta.label}</span>
          <span className="shrink-0 text-[9px] font-bold uppercase tracking-[0.1em] text-muted-foreground">
            {LAYOUT_TAGS[section.type] ?? "Full width"}
          </span>
        </div>

        <div
          ref={frameRef}
          className={
            previewable
              ? "relative max-h-[min(56vh,620px)] min-h-[220px] overflow-y-auto overflow-x-hidden bg-background"
              : "relative aspect-[16/9] overflow-hidden bg-background"
          }
        >
          {previewable ? (
            <div style={{ height }} className="overflow-hidden">
              <div
                ref={contentRef}
                // inert + aria-hidden: a decorative copy, so it must not be
                // reachable by keyboard or announced by a screen reader.
                inert
                aria-hidden="true"
                className="pointer-events-none select-none"
                style={{
                  width: FRAME_WIDTH,
                  transform: `scale(${scale})`,
                  transformOrigin: "top left",
                }}
              >
                <div style={themeVars} className="bg-background text-foreground">
                  <LocaleProvider language={language}>
                    <SectionRenderer {...rendererProps} />
                  </LocaleProvider>
                </div>
              </div>
            </div>
          ) : (
            <PreviewFallback meta={meta} layout={LAYOUT_TAGS[section.type]} keys={configKeys} />
          )}
        </div>
      </div>

      <p className="sr-only">
        Preview of the {meta.label} section. {meta.hint}
      </p>
      <p className="text-[11px] leading-5 text-muted-foreground">{meta.hint}</p>
      {configIssue && <p className="text-[11px] leading-5 text-destructive">{configIssue}</p>}
    </div>
  );
}

/** Shown for a type that has no component yet, so the pane is never blank. */
function PreviewFallback({
  meta,
  layout,
  keys,
}: {
  meta: SectionTypeMeta;
  layout: string | undefined;
  keys: string[];
}) {
  return (
    <div className="flex size-full flex-col items-center justify-center gap-3 p-6 text-center">
      <LayoutTemplate className="size-8 text-muted-foreground" aria-hidden="true" />
      <div>
        <p className="text-sm font-semibold">{meta.label}</p>
        <p className="mx-auto mt-1 max-w-xs text-[11px] leading-5 text-muted-foreground">
          {meta.hint}
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        <span className="border border-border px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em] text-muted-foreground">
          {layout ?? "Full width"}
        </span>
        <span className="border border-border px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em] text-muted-foreground">
          No preview yet
        </span>
      </div>
      <div className="w-full max-w-xs text-left">
        <p className="text-[9px] font-bold uppercase tracking-[0.1em] text-muted-foreground">
          Config (JSON)
        </p>
        <pre className="mt-1 max-h-20 overflow-hidden border border-border bg-secondary/50 px-2 py-1.5 font-mono text-[10px] leading-4 text-muted-foreground">
          {keys.length > 0 ? `{\n${keys.map((key) => `  "${key}": …`).join(",\n")}\n}` : "{ }"}
        </pre>
      </div>
    </div>
  );
}
