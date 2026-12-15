import { useState } from "react";
import { createFileRoute, useRouter } from "@tanstack/react-router";

import {
  AdminCard,
  AdminEmpty,
  AdminField,
  AdminNote,
  AdminPageHeader,
  AdminTable,
  ImageField,
  inputClass,
} from "@/components/admin/ui";
import { ColorControl } from "@/components/admin/color-control";
import { BrandCard } from "@/components/site/brand-card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { adminBrandsFn, adminDeleteBrandFn, adminSaveBrandFn } from "@/lib/admin-api";
import {
  DEFAULT_BRAND_DESIGN,
  isBrandLookDefault,
  resetBrandLook,
  type BrandDesign,
} from "@/lib/brand-design";
import {
  BRAND_CARD_ALIGNS,
  BRAND_CARD_LAYOUTS,
  BRAND_TEXT_POSITIONS,
  type Brand,
  type BrandCardAlign,
  type BrandCardLayout,
  type BrandTextPosition,
} from "@/lib/storefront";

export const Route = createFileRoute("/admin/brands")({
  loader: () => adminBrandsFn(),
  component: AdminBrands,
});

const LAYOUT_LABELS: Record<BrandCardLayout, string> = {
  overlay: "Photo fills the card, text on the photo",
  stacked: "Photo inside the box, text underneath",
  banded: "Photo fills, text in a band below",
};

const POSITION_LABELS: Record<BrandTextPosition, string> = {
  top: "Top",
  center: "Middle",
  bottom: "Bottom",
};

const ALIGN_LABELS: Record<BrandCardAlign, string> = {
  left: "Left",
  center: "Center",
  right: "Right",
};

type BrandForm = {
  name: string;
  logoUrl: string | null;
} & BrandDesign;

const blankForm: BrandForm = {
  name: "",
  logoUrl: null,
  ...DEFAULT_BRAND_DESIGN,
};

function fromBrand(brand: Brand): BrandForm {
  return {
    name: brand.name,
    logoUrl: brand.logoUrl,
    tagline: brand.tagline,
    coverUrl: brand.coverUrl,
    cardLayout: brand.cardLayout,
    cardBackground: brand.cardBackground,
    cardTextColor: brand.cardTextColor,
    cardMutedColor: brand.cardMutedColor,
    cardBandColor: brand.cardBandColor,
    cardOverlay: brand.cardOverlay,
    cardAlign: brand.cardAlign,
    cardTextPosition: brand.cardTextPosition,
    linkUrl: brand.linkUrl,
  };
}

function AdminBrands() {
  const brands = Route.useLoaderData();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<BrandForm>(blankForm);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  function startCreate() {
    setEditingId(null);
    setForm(blankForm);
    setError("");
    setOpen(true);
  }

  function startEdit(brand: Brand) {
    setEditingId(brand.id);
    setForm(fromBrand(brand));
    setError("");
    setOpen(true);
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    const result = await adminSaveBrandFn({
      data: {
        ...(editingId ? { id: editingId } : {}),
        ...form,
        name: form.name,
        logoUrl: form.logoUrl || null,
        coverUrl: form.coverUrl || null,
      },
    });
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setOpen(false);
    await router.invalidate();
  }

  async function remove(id: string, label: string) {
    if (!window.confirm(`Delete the brand “${label}”?`)) return;
    const result = await adminDeleteBrandFn({ data: { id } });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    await router.invalidate();
  }

  const previewBrand: Brand = {
    id: "preview",
    name: form.name.trim() || "Your brand",
    logoUrl: form.logoUrl,
    tagline: form.tagline,
    coverUrl: form.coverUrl,
    cardLayout: form.cardLayout,
    cardBackground: form.cardBackground,
    cardTextColor: form.cardTextColor,
    cardMutedColor: form.cardMutedColor,
    cardBandColor: form.cardBandColor,
    cardOverlay: form.cardOverlay,
    cardAlign: form.cardAlign,
    cardTextPosition: form.cardTextPosition,
    linkUrl: form.linkUrl,
    productCount: 3,
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="BRANDS"
        description="Brands appear on product pages and in brand-driven sections. Each brand designs its own card."
        action={
          <Button
            onClick={startCreate}
            className="rounded-none bg-foreground text-[10px] uppercase tracking-[0.08em] text-background hover:bg-hot-pink hover:text-foreground"
          >
            New brand
          </Button>
        }
      />

      <AdminCard>
        {error && (
          <div className="mb-3">
            <AdminNote tone="error">{error}</AdminNote>
          </div>
        )}
        {brands.length === 0 ? (
          <AdminEmpty>No brands yet.</AdminEmpty>
        ) : (
          <AdminTable headers={["Brand", "Layout", "Products", "Actions"]}>
            {brands.map((brand) => (
              <tr key={brand.id} className="border-b border-border last:border-b-0">
                <td className="py-3 pr-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-16 items-center justify-center overflow-hidden bg-secondary">
                      {(brand.coverUrl ?? brand.logoUrl) ? (
                        <img
                          src={(brand.coverUrl ?? brand.logoUrl) as string}
                          alt=""
                          className="max-h-full max-w-full object-cover"
                        />
                      ) : (
                        <span className="text-[9px] text-muted-foreground">
                          {brand.name.slice(0, 2)}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <span className="block truncate font-semibold">{brand.name}</span>
                      {brand.tagline ? (
                        <span className="block truncate text-[10px] text-muted-foreground">
                          {brand.tagline}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </td>
                <td className="py-3 pr-4 text-[10px] uppercase tracking-[0.08em] text-muted-foreground">
                  {brand.cardLayout}
                </td>
                <td className="py-3 pr-4">{brand.productCount ?? 0}</td>
                <td className="py-3">
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => startEdit(brand)}
                      className="h-7 rounded-none text-[10px] uppercase"
                    >
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => remove(brand.id, brand.name)}
                      className="h-7 rounded-none text-[10px] uppercase text-destructive"
                    >
                      Delete
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </AdminTable>
        )}
      </AdminCard>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto rounded-none">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl font-bold">
              {editingId ? "EDIT BRAND" : "NEW BRAND"}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Brand names are matched to products by name. Everything on the card is designed here.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={save} className="mt-4 grid gap-6 md:grid-cols-[minmax(0,1fr)_280px]">
            <div className="space-y-5">
              <AdminField label="Name">
                <input
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                  className={inputClass}
                  required
                />
              </AdminField>

              <div className="grid gap-4 sm:grid-cols-2">
                <ImageField
                  value={form.logoUrl ?? ""}
                  onChange={(logoUrl) => setForm({ ...form, logoUrl: logoUrl || null })}
                  label="Brand image (optional)"
                />
                <ImageField
                  value={form.coverUrl ?? ""}
                  onChange={(coverUrl) => setForm({ ...form, coverUrl: coverUrl || null })}
                  label="Card photo (optional)"
                />
              </div>
              <p className="-mt-3 text-[10px] leading-4 text-muted-foreground">
                The card photo fills the card in the photo layouts. When it is blank, the brand
                image is used instead.
              </p>

              <AdminField label="Tagline" hint="One short line under the name. Blank hides it.">
                <input
                  value={form.tagline}
                  maxLength={140}
                  onChange={(event) => setForm({ ...form, tagline: event.target.value })}
                  className={inputClass}
                />
              </AdminField>

              <AdminField label="Link" hint="Blank makes the card non-clickable.">
                <input
                  value={form.linkUrl}
                  onChange={(event) => setForm({ ...form, linkUrl: event.target.value })}
                  className={inputClass}
                />
              </AdminField>

              <div className="space-y-4 border border-border p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.12em]">Card design</p>
                    <p className="text-[11px] text-muted-foreground">
                      Blank colours inherit the site theme. The background also tints the photo
                      scrim.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setForm((current) => ({ ...current, ...resetBrandLook(current) }))
                    }
                    disabled={isBrandLookDefault(form)}
                    className="shrink-0 rounded-none text-[10px] uppercase"
                  >
                    Reset design
                  </Button>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <AdminField label="Layout">
                    <select
                      value={form.cardLayout}
                      onChange={(event) =>
                        setForm({ ...form, cardLayout: event.target.value as BrandCardLayout })
                      }
                      className={inputClass}
                    >
                      {BRAND_CARD_LAYOUTS.map((layout) => (
                        <option key={layout} value={layout}>
                          {LAYOUT_LABELS[layout]}
                        </option>
                      ))}
                    </select>
                  </AdminField>
                  <AdminField label="Text alignment">
                    <select
                      value={form.cardAlign}
                      onChange={(event) =>
                        setForm({ ...form, cardAlign: event.target.value as BrandCardAlign })
                      }
                      className={inputClass}
                    >
                      {BRAND_CARD_ALIGNS.map((align) => (
                        <option key={align} value={align}>
                          {ALIGN_LABELS[align]}
                        </option>
                      ))}
                    </select>
                  </AdminField>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <ColorControl
                    label="Background"
                    value={form.cardBackground ?? undefined}
                    hint="Hex like #123456 — blank inherits the theme. Also tints the photo scrim."
                    onChange={(cardBackground) =>
                      setForm({ ...form, cardBackground: cardBackground ?? null })
                    }
                  />
                  <ColorControl
                    label="Title colour"
                    value={form.cardTextColor ?? undefined}
                    onChange={(cardTextColor) =>
                      setForm({ ...form, cardTextColor: cardTextColor ?? null })
                    }
                  />
                  <ColorControl
                    label="Secondary text"
                    value={form.cardMutedColor ?? undefined}
                    onChange={(cardMutedColor) =>
                      setForm({ ...form, cardMutedColor: cardMutedColor ?? null })
                    }
                  />
                  {form.cardLayout === "banded" && (
                    <ColorControl
                      label="Band background"
                      value={form.cardBandColor ?? undefined}
                      hint="Blank falls back to the card background."
                      onChange={(cardBandColor) =>
                        setForm({ ...form, cardBandColor: cardBandColor ?? null })
                      }
                    />
                  )}
                </div>

                {form.cardLayout === "overlay" && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <AdminField label="Text position">
                      <select
                        value={form.cardTextPosition}
                        onChange={(event) =>
                          setForm({
                            ...form,
                            cardTextPosition: event.target.value as BrandTextPosition,
                          })
                        }
                        className={inputClass}
                      >
                        {BRAND_TEXT_POSITIONS.map((position) => (
                          <option key={position} value={position}>
                            {POSITION_LABELS[position]}
                          </option>
                        ))}
                      </select>
                    </AdminField>
                    <AdminField
                      label={`Photo scrim — ${form.cardOverlay}%`}
                      hint="A stronger scrim keeps the text readable on a busy photo."
                    >
                      <input
                        type="range"
                        min={0}
                        max={90}
                        step={5}
                        value={form.cardOverlay}
                        onChange={(event) =>
                          setForm({ ...form, cardOverlay: Number(event.target.value) })
                        }
                        className="h-10 w-full accent-hot-pink"
                      />
                    </AdminField>
                  </div>
                )}
              </div>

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
                  {pending ? "Saving…" : "Save"}
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-[0.12em]">Preview</p>
              <div className="pointer-events-none max-w-[280px]">
                <BrandCard brand={previewBrand} showCount className="aspect-[3/4]" />
              </div>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
