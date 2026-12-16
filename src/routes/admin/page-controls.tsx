import { useMemo, useState, type ReactNode } from "react";
import { createFileRoute, useRouter } from "@tanstack/react-router";

import {
  AdminBadge,
  AdminCard,
  AdminEmpty,
  AdminField,
  AdminNote,
  AdminPageHeader,
  ImageField,
  inputClass,
  textareaClass,
} from "@/components/admin/ui";
import { ColorControl } from "@/components/admin/color-control";
import {
  SectionPreview,
  SectionTypePicker,
  type SectionPreviewData,
} from "@/components/admin/section-preview";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  adminBrandsFn,
  adminCategoriesFn,
  adminDeleteSectionFn,
  adminMoveSectionFn,
  adminProductsFn,
  adminReviewsFn,
  adminSaveSectionFn,
  adminSectionsFn,
  adminSettingsFn,
} from "@/lib/admin-api";
import {
  BRAND_GRID_ASPECTS,
  BRAND_GRID_COLUMNS,
  DEFAULT_BRANDS_GRID,
  SECTION_TYPES,
  sectionBrandId,
  sectionBrandIds,
  sectionCategoryIds,
  sectionCtaDefaults,
  sectionCtaFields,
  sectionCtaValues,
  sectionProductIds,
  sectionReviewIds,
  sectionUsesImage,
  withBrandsGrid,
  withSectionCta,
  brandsGridFromConfig,
  isBrandsGridDefault,
  type JsonValue,
  type BrandGridAspect,
  type BrandGridColumns,
  type PageSection,
  type SectionType,
} from "@/lib/cms";
import {
  SECTION_SUBTITLE_SIZES,
  SECTION_TEXT_SIZES,
  cleanSectionStyle,
  isSectionStyleEmpty,
  withSectionStyle,
  type SectionStyle,
} from "@/lib/cms";
import { THEME_FONT_FAMILIES } from "@/lib/store-settings";
import type { SectionInput } from "@/server/cms";

export const Route = createFileRoute("/admin/page-controls")({
  loader: async () => {
    const [sections, brands, products, categories, reviews, settings] = await Promise.all([
      adminSectionsFn(),
      adminBrandsFn(),
      adminProductsFn(),
      adminCategoriesFn(),
      adminReviewsFn(),
      adminSettingsFn(),
    ]);
    return { sections, brands, products, categories, reviews, settings };
  },
  component: AdminPageControls,
});

type Form = {
  type: SectionType;
  title: string;
  subtitle: string;
  imageUrl: string;
  visible: boolean;
  sortOrder: string;
  config: string;
  ctaText: string;
  ctaLink: string;
  secondaryCtaText: string;
  secondaryCtaLink: string;
  style: SectionStyle;
  brandIds: string[];
  brandId: string;
  brandColumns: BrandGridColumns;
  brandAspect: BrandGridAspect;
  brandShowCount: boolean;
  categoryIds: string[];
  productIds: string[];
  reviewIds: string[];
};

const empty: Form = {
  type: "product_grid",
  title: "",
  subtitle: "",
  imageUrl: "",
  visible: true,
  sortOrder: "0",
  config: '{\n  "eyebrow": "",\n  "description": ""\n}',
  ctaText: "",
  ctaLink: "",
  secondaryCtaText: "",
  secondaryCtaLink: "",
  style: {},
  brandIds: [],
  brandId: "",
  brandColumns: DEFAULT_BRANDS_GRID.columns,
  brandAspect: DEFAULT_BRANDS_GRID.aspect,
  brandShowCount: DEFAULT_BRANDS_GRID.showCount,
  categoryIds: [],
  productIds: [],
  reviewIds: [],
};

/** A fresh section form with the shipped button copy for the chosen type. */
function blankForm(type: SectionType = "product_grid"): Form {
  const cta = sectionCtaDefaults(type);
  return {
    ...empty,
    type,
    ctaText: cta.text,
    ctaLink: cta.link,
    secondaryCtaText: cta.secondaryText,
    secondaryCtaLink: cta.secondaryLink,
  };
}

/** Types whose image can sit behind the content. */
const BACKGROUND_LAYOUT_TYPES: SectionType[] = ["promo", "custom_banner", "featured_brand"];

const ASPECT_LABELS: Record<BrandGridAspect, string> = {
  square: "Square",
  portrait: "Portrait",
  landscape: "Landscape",
  auto: "Fit content",
};

function IdChecklist({
  label,
  hint,
  items,
  selected,
  onChange,
  empty,
  imageShape = "square",
}: {
  label: string;
  hint: string;
  items: Array<{ id: string; label: string; meta?: string; image?: string | null }>;
  selected: string[];
  onChange: (ids: string[]) => void;
  empty: ReactNode;
  imageShape?: "square" | "logo";
}) {
  return (
    <div className="border border-border p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.12em]">{label}</p>
          <p className="text-[11px] text-muted-foreground">{hint}</p>
        </div>
        <div className="flex gap-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onChange(items.map((item) => item.id))}
            disabled={items.length === 0}
            className="rounded-none text-[10px] uppercase"
          >
            Select all
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onChange([])}
            className="rounded-none text-[10px] uppercase"
          >
            Clear
          </Button>
        </div>
      </div>
      {items.length === 0 ? (
        <p className="mt-3 text-[11px] text-muted-foreground">{empty}</p>
      ) : (
        <div className="mt-3 grid max-h-56 gap-2 overflow-y-auto sm:grid-cols-2">
          {items.map((item) => (
            <label
              key={item.id}
              className="flex cursor-pointer items-center gap-2 border border-border px-2 py-1.5 text-xs"
            >
              <input
                type="checkbox"
                checked={selected.includes(item.id)}
                onChange={(event) =>
                  onChange(
                    event.target.checked
                      ? [...selected, item.id]
                      : selected.filter((id) => id !== item.id),
                  )
                }
              />
              {item.image && (
                <img
                  src={item.image}
                  alt=""
                  className={
                    imageShape === "logo"
                      ? "h-6 w-8 shrink-0 object-contain"
                      : "h-8 w-8 shrink-0 object-cover"
                  }
                />
              )}
              <span className="min-w-0">
                <span className="block truncate">{item.label}</span>
                {item.meta && (
                  <span className="block truncate text-[10px] text-muted-foreground">
                    {item.meta}
                  </span>
                )}
              </span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

/** Reads the Config (JSON) textarea. Throws when it is not a JSON object. */
function parseConfigJson(raw: string): Record<string, JsonValue> {
  const parsed: unknown = raw.trim() ? JSON.parse(raw) : {};
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Config must be a JSON object.");
  }
  return parsed as Record<string, JsonValue>;
}

/**
 * The config a save writes for this form. The live preview builds the same
 * object, so what the buyer sees is exactly what gets stored.
 */
function configFromForm(formState: Form): Record<string, JsonValue> {
  const config = withSectionCta(
    withSectionStyle(parseConfigJson(formState.config), cleanSectionStyle(formState.style)),
    formState.type,
    {
      text: formState.ctaText,
      link: formState.ctaLink,
      secondaryText: formState.secondaryCtaText,
      secondaryLink: formState.secondaryCtaLink,
    },
  );
  if (formState.type === "brands") {
    config["brand_ids"] = formState.brandIds as JsonValue;
    const withGrid = withBrandsGrid(config, {
      columns: formState.brandColumns,
      aspect: formState.brandAspect,
      showCount: formState.brandShowCount,
    });
    delete config["brands_grid"];
    if (withGrid["brands_grid"]) config["brands_grid"] = withGrid["brands_grid"];
  } else {
    delete config["brand_ids"];
    delete config["brands_grid"];
  }
  if (formState.type === "featured_brand" && formState.brandId) {
    config["brand_id"] = formState.brandId;
  } else {
    delete config["brand_id"];
  }
  if (formState.type === "categories") {
    config["category_ids"] = formState.categoryIds as JsonValue;
  } else {
    delete config["category_ids"];
  }
  if (formState.type === "products") {
    config["product_ids"] = formState.productIds as JsonValue;
  } else {
    delete config["product_ids"];
  }
  if (formState.type === "reviews") {
    config["review_ids"] = formState.reviewIds as JsonValue;
  } else {
    delete config["review_ids"];
  }
  return config;
}

function AdminPageControls() {
  const { sections, brands, products, categories, reviews, settings } = Route.useLoaderData();
  const approvedReviews = reviews.filter((review) => review.status === "approved");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Form>(() => blankForm());
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  /** The type being hovered/focused in the picker; null = the chosen type. */
  const [previewType, setPreviewType] = useState<SectionType | null>(null);
  /** True while the type list is open, so Escape closes the list, not the modal. */
  const [typeListOpen, setTypeListOpen] = useState(false);

  function startCreate() {
    setEditingId(null);
    setForm(blankForm());
    setError("");
    setPreviewType(null);
    setOpen(true);
  }

  function changeType(type: SectionType) {
    const blank = blankForm(type);
    setForm((current) => ({
      ...current,
      type,
      ctaText: blank.ctaText,
      ctaLink: blank.ctaLink,
      secondaryCtaText: blank.secondaryCtaText,
      secondaryCtaLink: blank.secondaryCtaLink,
    }));
  }

  function startEdit(section: (typeof sections)[number]) {
    const restConfig = { ...section.config };
    delete restConfig["style"];
    delete restConfig["brand_ids"];
    delete restConfig["brand_id"];
    delete restConfig["brands_grid"];
    delete restConfig["category_ids"];
    delete restConfig["product_ids"];
    delete restConfig["review_ids"];
    // Button copy is edited by the dedicated fields below, never as raw JSON.
    delete restConfig["cta_text"];
    delete restConfig["cta_link"];
    delete restConfig["secondary_cta_text"];
    delete restConfig["secondary_cta_link"];
    const cta = sectionCtaValues(section.config, section.type);
    const grid = brandsGridFromConfig(section.config);
    setEditingId(section.id);
    setForm({
      type: section.type,
      title: section.title,
      subtitle: section.subtitle,
      imageUrl: section.imageUrl,
      visible: section.visible,
      sortOrder: String(section.sortOrder),
      config: JSON.stringify(restConfig, null, 2),
      ctaText: cta.text,
      ctaLink: cta.link,
      secondaryCtaText: cta.secondaryText,
      secondaryCtaLink: cta.secondaryLink,
      style: cleanSectionStyle(section.config["style"]),
      brandIds: sectionBrandIds(section.config),
      brandId: sectionBrandId(section.config),
      brandColumns: grid.columns,
      brandAspect: grid.aspect,
      brandShowCount: grid.showCount,
      categoryIds: sectionCategoryIds(section.config),
      productIds: sectionProductIds(section.config),
      reviewIds: sectionReviewIds(section.config),
    });
    setError("");
    setPreviewType(null);
    setOpen(true);
  }

  function updateStyle(patch: Record<string, string | number | boolean | undefined>) {
    setForm((current) => {
      const next: Record<string, unknown> = { ...current.style };
      for (const [key, value] of Object.entries(patch)) {
        if (value === undefined || value === "") delete next[key];
        else next[key] = value;
      }
      return { ...current, style: next as SectionStyle };
    });
  }

  function resetDesign() {
    setForm((current) => ({
      ...current,
      style: {},
      brandColumns: DEFAULT_BRANDS_GRID.columns,
      brandAspect: DEFAULT_BRANDS_GRID.aspect,
      brandShowCount: DEFAULT_BRANDS_GRID.showCount,
    }));
  }

  const designIsDefault =
    isSectionStyleEmpty(form.style) &&
    (form.type !== "brands" ||
      isBrandsGridDefault({
        columns: form.brandColumns,
        aspect: form.brandAspect,
        showCount: form.brandShowCount,
      }));

  /** The section the preview paints: current form values, hovered type wins. */
  const preview = useMemo(() => {
    const type = previewType ?? form.type;
    const meta = SECTION_TYPES.find((entry) => entry.value === type) ??
      SECTION_TYPES[0] ?? { value: type, label: type, hint: "" };
    let config: Record<string, JsonValue> = {};
    let configIssue = "";
    try {
      config = configFromForm({ ...form, type });
    } catch {
      configIssue =
        "Config (JSON) is not valid yet — the preview uses an empty config until it parses.";
    }
    const section: PageSection = {
      id: "section-preview",
      key: "section-preview",
      type,
      title: form.title,
      subtitle: form.subtitle,
      imageUrl: form.imageUrl,
      visible: form.visible,
      sortOrder: Number(form.sortOrder) || 0,
      config,
    };
    return { meta, section, configIssue, configKeys: Object.keys(config) };
  }, [form, previewType]);

  const previewData: SectionPreviewData = useMemo(
    () => ({
      products,
      categories,
      brands,
      reviews,
      currency: settings.store_shipping.currency,
      theme: settings.store_theme,
      language: settings.store_locale.language,
    }),
    [products, categories, brands, reviews, settings],
  );

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      const config = configFromForm(form);
      const input: SectionInput = {
        type: form.type,
        title: form.title,
        subtitle: form.subtitle,
        imageUrl: form.imageUrl,
        visible: form.visible,
        sortOrder: Number(form.sortOrder),
        config,
      };
      const result = await adminSaveSectionFn({
        data: { ...(editingId ? { id: editingId } : {}), input },
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setOpen(false);
      await router.invalidate();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Invalid config JSON.");
    } finally {
      setPending(false);
    }
  }

  async function toggleVisible(id: string, section: (typeof sections)[number]) {
    const result = await adminSaveSectionFn({
      data: {
        id,
        input: {
          type: section.type,
          title: section.title,
          subtitle: section.subtitle,
          imageUrl: section.imageUrl,
          visible: !section.visible,
          sortOrder: section.sortOrder,
          config: section.config,
        },
      },
    });
    if (!result.ok) window.alert(result.error);
    else await router.invalidate();
  }

  async function move(id: string, direction: "up" | "down") {
    const result = await adminMoveSectionFn({ data: { id, direction } });
    if (!result.ok) window.alert(result.error);
    else await router.invalidate();
  }

  async function remove(id: string, title: string) {
    if (!window.confirm(`Delete the “${title || "untitled"}” section?`)) return;
    const result = await adminDeleteSectionFn({ data: { id } });
    if (!result.ok) window.alert(result.error);
    else await router.invalidate();
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="PAGE CONTROLS"
        description="The homepage renders these sections in order. Toggle, reorder or edit them — the storefront updates immediately."
        dataTour="page-controls"
        action={
          <Button
            onClick={startCreate}
            className="rounded-none bg-foreground text-[10px] uppercase tracking-[0.08em] text-background hover:bg-hot-pink hover:text-foreground"
          >
            Add section
          </Button>
        }
      />

      {sections.length === 0 ? (
        <AdminCard>
          <AdminEmpty>No sections yet. Add a hero or product grid to start.</AdminEmpty>
        </AdminCard>
      ) : (
        <div className="space-y-3">
          {sections.map((section, index) => (
            <AdminCard key={section.id}>
              <div className="flex flex-wrap items-start gap-4">
                <span className="font-display text-2xl font-bold text-muted-foreground">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-bold">{section.title || "(untitled)"}</h2>
                    <AdminBadge tone="pink">{section.type}</AdminBadge>
                    <AdminBadge tone={section.visible ? "green" : "muted"}>
                      {section.visible ? "visible" : "hidden"}
                    </AdminBadge>
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground">
                    {section.subtitle || JSON.stringify(section.config)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 rounded-none px-2 text-[10px] uppercase"
                    onClick={() => move(section.id, "up")}
                    disabled={index === 0}
                  >
                    ↑
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 rounded-none px-2 text-[10px] uppercase"
                    onClick={() => move(section.id, "down")}
                    disabled={index === sections.length - 1}
                  >
                    ↓
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 rounded-none text-[10px] uppercase"
                    onClick={() => toggleVisible(section.id, section)}
                  >
                    {section.visible ? "Hide" : "Show"}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 rounded-none text-[10px] uppercase"
                    onClick={() => startEdit(section)}
                  >
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 rounded-none text-[10px] uppercase text-destructive"
                    onClick={() => remove(section.id, section.title)}
                  >
                    Delete
                  </Button>
                </div>
              </div>
            </AdminCard>
          ))}
        </div>
      )}

      <AdminCard title="Section config keys">
        <p className="text-[11px] leading-5 text-muted-foreground">
          The config JSON carries advanced section fields: <code>eyebrow</code>,{" "}
          <code>description</code>, <code>filter</code>, <code>featured_id</code>,{" "}
          <code>content</code>, <code>images</code> (array). Button copy and links are edited with
          the Button fields in the section dialog. Design (colours, typography, alignment, layout)
          and brand/category/product/review picks are managed by the panels in the section dialog —
          not typed here.
        </p>
      </AdminCard>

      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setPreviewType(null);
        }}
      >
        <DialogContent
          className="max-h-[92vh] max-w-2xl overflow-y-auto rounded-none lg:max-w-6xl"
          onEscapeKeyDown={(event) => {
            // Radix listens on document capture, so the list claims Escape here.
            if (typeListOpen) event.preventDefault();
          }}
        >
          <DialogHeader>
            <DialogTitle className="font-display text-2xl font-bold">
              {editingId ? "EDIT SECTION" : "NEW SECTION"}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Hover a type to preview the real section. Choose it, set the copy and save.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4 grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,32rem)] lg:items-start">
            <aside className="min-w-0 lg:sticky lg:top-0" aria-label="Section preview">
              <SectionPreview
                meta={preview.meta}
                section={preview.section}
                data={previewData}
                mode={previewType && previewType !== form.type ? "hover" : "selected"}
                configIssue={preview.configIssue}
                configKeys={preview.configKeys}
              />
            </aside>
            <form onSubmit={save} className="min-w-0 space-y-4">
              <SectionTypePicker
                types={SECTION_TYPES}
                value={form.type}
                onSelect={changeType}
                onPreview={setPreviewType}
                onDismiss={() => setPreviewType(null)}
                onOpenChange={setTypeListOpen}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <AdminField label="Title">
                  <input
                    value={form.title}
                    onChange={(event) => setForm({ ...form, title: event.target.value })}
                    className={inputClass}
                  />
                </AdminField>
                <AdminField label="Subtitle">
                  <input
                    value={form.subtitle}
                    onChange={(event) => setForm({ ...form, subtitle: event.target.value })}
                    className={inputClass}
                  />
                </AdminField>
              </div>
              {sectionUsesImage(form.type) && (
                <ImageField
                  value={form.imageUrl}
                  onChange={(imageUrl) => setForm({ ...form, imageUrl })}
                  label="Image"
                />
              )}

              {sectionCtaFields(form.type) && (
                <div className="grid gap-4 border border-border p-4 sm:grid-cols-2">
                  <p className="text-[10px] font-bold uppercase tracking-[0.12em] sm:col-span-2">
                    Button
                  </p>
                  <AdminField
                    label="Button label"
                    hint="The text on this section's button. Blank hides the button."
                  >
                    <input
                      value={form.ctaText}
                      onChange={(event) => setForm({ ...form, ctaText: event.target.value })}
                      className={inputClass}
                    />
                  </AdminField>
                  <AdminField
                    label="Button link"
                    hint="A path like /shop, an anchor like #shop, or a full https:// URL."
                  >
                    <input
                      value={form.ctaLink}
                      onChange={(event) => setForm({ ...form, ctaLink: event.target.value })}
                      className={inputClass}
                    />
                  </AdminField>
                  {sectionCtaFields(form.type)?.secondary && (
                    <>
                      <AdminField label="Second button label" hint="Optional. Blank hides it.">
                        <input
                          value={form.secondaryCtaText}
                          onChange={(event) =>
                            setForm({ ...form, secondaryCtaText: event.target.value })
                          }
                          className={inputClass}
                        />
                      </AdminField>
                      <AdminField label="Second button link">
                        <input
                          value={form.secondaryCtaLink}
                          onChange={(event) =>
                            setForm({ ...form, secondaryCtaLink: event.target.value })
                          }
                          className={inputClass}
                        />
                      </AdminField>
                    </>
                  )}
                </div>
              )}

              {form.type === "brands" && (
                <div className="space-y-4 border border-border p-4">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.12em]">Brand cards</p>
                    <p className="text-[11px] text-muted-foreground">
                      Grid shape for this section. Each card&apos;s colours, photo and layout are
                      set per brand under Brands.
                    </p>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <AdminField label="Columns">
                      <select
                        value={String(form.brandColumns)}
                        onChange={(event) =>
                          setForm({
                            ...form,
                            brandColumns: Number(event.target.value) as BrandGridColumns,
                          })
                        }
                        className={inputClass}
                      >
                        {BRAND_GRID_COLUMNS.map((columns) => (
                          <option key={columns} value={columns}>
                            {columns}
                          </option>
                        ))}
                      </select>
                    </AdminField>
                    <AdminField label="Card height">
                      <select
                        value={form.brandAspect}
                        onChange={(event) =>
                          setForm({ ...form, brandAspect: event.target.value as BrandGridAspect })
                        }
                        className={inputClass}
                      >
                        {BRAND_GRID_ASPECTS.map((aspect) => (
                          <option key={aspect} value={aspect}>
                            {ASPECT_LABELS[aspect]}
                          </option>
                        ))}
                      </select>
                    </AdminField>
                    <AdminField label="Product count" hint="Show how many pieces each brand has.">
                      <label className="flex h-10 items-center gap-2 border border-border px-3 text-xs">
                        <input
                          type="checkbox"
                          checked={form.brandShowCount}
                          onChange={(event) =>
                            setForm({ ...form, brandShowCount: event.target.checked })
                          }
                        />
                        Show count
                      </label>
                    </AdminField>
                  </div>
                </div>
              )}

              {form.type === "brands" && (
                <IdChecklist
                  label="Brands"
                  hint={`${brands.length} available. Leave all unchecked to show every brand.`}
                  items={brands.map((brand) => ({
                    id: brand.id,
                    label: brand.name,
                    image: brand.logoUrl,
                  }))}
                  selected={form.brandIds}
                  onChange={(brandIds) => setForm({ ...form, brandIds })}
                  imageShape="logo"
                  empty={
                    <>
                      No brands yet.{" "}
                      <a href="/admin/brands" className="underline underline-offset-2">
                        Add brands
                      </a>
                      .
                    </>
                  }
                />
              )}

              {form.type === "categories" && (
                <IdChecklist
                  label="Categories"
                  hint={`${categories.length} available. Leave all unchecked to show every category.`}
                  items={categories.map((category) => ({
                    id: category.id,
                    label: category.name,
                    meta: category.slug,
                    image: category.image,
                  }))}
                  selected={form.categoryIds}
                  onChange={(categoryIds) => setForm({ ...form, categoryIds })}
                  empty={<>No categories yet. Add them under Categories.</>}
                />
              )}

              {form.type === "products" && (
                <IdChecklist
                  label="Products"
                  hint={`${products.length} available. Leave all unchecked to show every product.`}
                  items={products.map((product) => ({
                    id: product.id,
                    label: product.name,
                    meta: `${product.color} · $${product.price}`,
                    image: product.image,
                  }))}
                  selected={form.productIds}
                  onChange={(productIds) => setForm({ ...form, productIds })}
                  empty={<>No products yet. Add them under Products.</>}
                />
              )}

              {form.type === "reviews" && (
                <IdChecklist
                  label="Reviews"
                  hint={`${approvedReviews.length} approved. Leave all unchecked to show every approved review.`}
                  items={approvedReviews.map((review) => ({
                    id: review.id,
                    label: `${review.authorName} — ${review.rating}★`,
                    meta: review.title || review.body,
                    image: review.imageUrl,
                  }))}
                  selected={form.reviewIds}
                  onChange={(reviewIds) => setForm({ ...form, reviewIds })}
                  empty={
                    <>
                      No approved reviews yet. Approve them under{" "}
                      <a href="/admin/reviews" className="underline underline-offset-2">
                        Reviews
                      </a>
                      .
                    </>
                  }
                />
              )}

              {form.type === "featured_brand" && (
                <AdminField
                  label="Brand"
                  hint="Fills the logo and name automatically. Your title and eyebrow still override."
                >
                  <select
                    value={form.brandId}
                    onChange={(event) => setForm({ ...form, brandId: event.target.value })}
                    className={inputClass}
                  >
                    <option value="">No brand — use the fields above</option>
                    {brands.map((brand) => (
                      <option key={brand.id} value={brand.id}>
                        {brand.name}
                      </option>
                    ))}
                  </select>
                  {brands.length === 0 && (
                    <p className="mt-2 text-[11px] text-muted-foreground">
                      No brands yet.{" "}
                      <a href="/admin/brands" className="underline underline-offset-2">
                        Add brands
                      </a>
                      .
                    </p>
                  )}
                </AdminField>
              )}

              <div className="space-y-4 border border-border p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.12em]">Design</p>
                    <p className="text-[11px] text-muted-foreground">
                      Optional. Blank fields inherit the site theme.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={resetDesign}
                    disabled={designIsDefault}
                    className="rounded-none text-[10px] uppercase"
                  >
                    Reset design
                  </Button>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <ColorControl
                    label="Background"
                    value={form.style.background}
                    onChange={(background) => updateStyle({ background })}
                  />
                  <ColorControl
                    label="Eyebrow text"
                    value={form.style.eyebrowColor}
                    onChange={(eyebrowColor) => updateStyle({ eyebrowColor })}
                  />
                  <ColorControl
                    label="Title colour"
                    value={form.style.titleColor}
                    onChange={(titleColor) => updateStyle({ titleColor })}
                  />
                  <ColorControl
                    label="Subtitle colour"
                    value={form.style.subtitleColor}
                    onChange={(subtitleColor) => updateStyle({ subtitleColor })}
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <AdminField label="Title typography">
                    <select
                      value={form.style.titleFont ?? ""}
                      onChange={(event) =>
                        updateStyle({ titleFont: event.target.value || undefined })
                      }
                      className={inputClass}
                    >
                      <option value="">Inherit theme</option>
                      {THEME_FONT_FAMILIES.map((font) => (
                        <option key={font} value={font}>
                          {font}
                        </option>
                      ))}
                    </select>
                  </AdminField>
                  <AdminField label="Subtitle typography">
                    <select
                      value={form.style.bodyFont ?? ""}
                      onChange={(event) =>
                        updateStyle({ bodyFont: event.target.value || undefined })
                      }
                      className={inputClass}
                    >
                      <option value="">Inherit theme</option>
                      {THEME_FONT_FAMILIES.map((font) => (
                        <option key={font} value={font}>
                          {font}
                        </option>
                      ))}
                    </select>
                  </AdminField>
                  <AdminField label="Title size">
                    <select
                      value={form.style.titleSize ?? ""}
                      onChange={(event) =>
                        updateStyle({ titleSize: event.target.value || undefined })
                      }
                      className={inputClass}
                    >
                      <option value="">Section default</option>
                      {SECTION_TEXT_SIZES.map((size) => (
                        <option key={size} value={size}>
                          {size}
                        </option>
                      ))}
                    </select>
                  </AdminField>
                  <AdminField label="Subtitle size">
                    <select
                      value={form.style.subtitleSize ?? ""}
                      onChange={(event) =>
                        updateStyle({ subtitleSize: event.target.value || undefined })
                      }
                      className={inputClass}
                    >
                      <option value="">Section default</option>
                      {SECTION_SUBTITLE_SIZES.map((size) => (
                        <option key={size} value={size}>
                          {size}
                        </option>
                      ))}
                    </select>
                  </AdminField>
                  <AdminField label="Text alignment">
                    <select
                      value={form.style.align ?? ""}
                      onChange={(event) => updateStyle({ align: event.target.value || undefined })}
                      className={inputClass}
                    >
                      <option value="">Section default</option>
                      <option value="left">Left</option>
                      <option value="center">Centre</option>
                      <option value="right">Right</option>
                    </select>
                  </AdminField>
                  <label className="flex items-end gap-2 pb-2 text-xs">
                    <input
                      type="checkbox"
                      checked={form.style.uppercase ?? false}
                      onChange={(event) => updateStyle({ uppercase: event.target.checked })}
                    />{" "}
                    Uppercase title
                  </label>
                </div>

                {sectionUsesImage(form.type) && form.type !== "lookbook" && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <AdminField label="Image position">
                      <select
                        value={form.style.imageSide ?? ""}
                        onChange={(event) =>
                          updateStyle({ imageSide: event.target.value || undefined })
                        }
                        className={inputClass}
                      >
                        <option value="">Section default</option>
                        <option value="right">Right of the text</option>
                        <option value="left">Left of the text</option>
                      </select>
                    </AdminField>
                    {BACKGROUND_LAYOUT_TYPES.includes(form.type) && (
                      <>
                        <AdminField label="Banner layout">
                          <select
                            value={form.style.layout ?? ""}
                            onChange={(event) =>
                              updateStyle({ layout: event.target.value || undefined })
                            }
                            className={inputClass}
                          >
                            <option value="">Split — image beside text</option>
                            <option value="split">Split</option>
                            <option value="background">Image behind text</option>
                          </select>
                        </AdminField>
                        <AdminField
                          label={`Image overlay — ${form.style.overlay ?? 45}%`}
                          hint="Darkens the photo so text stays readable."
                        >
                          <input
                            type="range"
                            min={0}
                            max={90}
                            step={5}
                            value={form.style.overlay ?? 45}
                            onChange={(event) =>
                              updateStyle({ overlay: Number(event.target.value) })
                            }
                            className="w-full"
                          />
                        </AdminField>
                      </>
                    )}
                  </div>
                )}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <AdminField label="Sort order">
                  <input
                    type="number"
                    value={form.sortOrder}
                    onChange={(event) => setForm({ ...form, sortOrder: event.target.value })}
                    className={inputClass}
                  />
                </AdminField>
                <label className="flex items-end gap-2 pb-2 text-xs">
                  <input
                    type="checkbox"
                    checked={form.visible}
                    onChange={(event) => setForm({ ...form, visible: event.target.checked })}
                  />{" "}
                  Visible
                </label>
              </div>
              <AdminField label="Config (JSON)" hint="Must be a JSON object.">
                <textarea
                  value={form.config}
                  onChange={(event) => setForm({ ...form, config: event.target.value })}
                  className={`${textareaClass} font-mono text-[11px]`}
                  rows={8}
                />
              </AdminField>
              {error && <AdminNote tone="error">{error}</AdminNote>}
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setOpen(false)}
                  className="rounded-none text-[10px] uppercase"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={pending}
                  className="rounded-none bg-foreground text-[10px] uppercase text-background hover:bg-hot-pink hover:text-foreground"
                >
                  {pending ? "Saving…" : "Save section"}
                </Button>
              </div>
            </form>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
