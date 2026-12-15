import type { CSSProperties } from "react";
import { useState } from "react";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { Heart, Search, ShoppingBag } from "lucide-react";

import {
  AdminCard,
  AdminField,
  AdminNote,
  AdminPageHeader,
  ImageField,
  inputClass,
} from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { listCategoriesFn } from "@/lib/api";
import { adminSaveSettingFn, adminSettingsFn } from "@/lib/admin-api";
import { headerCssVars } from "@/lib/header";
import {
  THEME_FONT_FAMILIES,
  defaultStoreSettings,
  type MegaItem,
  type StoreHeader,
  type StoreMegamenu,
  type StoreSettings as StoreSettingsShape,
} from "@/lib/store-settings";
import { parseColorInput, pickerHex } from "@/lib/theme";

type AdminCategory = {
  id: string;
  name: string;
  slug: string;
  image: string | null;
  productCount?: number;
};

export const Route = createFileRoute("/admin/header")({
  loader: async () => {
    const [settings, categories] = await Promise.all([adminSettingsFn(), listCategoriesFn()]);
    return { settings, categories };
  },
  component: AdminHeader,
});

type HeaderColourKey =
  | "background"
  | "text"
  | "active"
  | "icon"
  | "logo"
  | "announcementBackground"
  | "announcementText"
  | "panelBackground"
  | "panelText";

function withCleanColours(header: StoreHeader): {
  value: StoreHeader;
  errors: Partial<Record<HeaderColourKey, string>>;
} {
  const errors: Partial<Record<HeaderColourKey, string>> = {};
  const value = { ...header };
  for (const field of COLOUR_FIELDS) {
    const parsed = parseColorInput(header[field.key]);
    if (parsed === null) errors[field.key] = "Hex expected, e.g. #1f2937.";
    else value[field.key] = parsed;
  }
  return { value, errors };
}

const COLOUR_FIELDS: Array<{ key: HeaderColourKey; label: string }> = [
  { key: "background", label: "Header background" },
  { key: "text", label: "Nav text" },
  { key: "active", label: "Active / current link" },
  { key: "icon", label: "Icons" },
  { key: "logo", label: "Logo" },
  { key: "announcementBackground", label: "Announcement background" },
  { key: "announcementText", label: "Announcement text" },
  { key: "panelBackground", label: "Mega menu background" },
  { key: "panelText", label: "Mega menu text" },
];

function useSaveSetting() {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [tone, setTone] = useState<"success" | "error">("success");
  const [pending, setPending] = useState(false);

  async function save(
    key: string,
    value: unknown,
  ): Promise<{ ok: boolean; value?: StoreSettingsShape[keyof StoreSettingsShape] }> {
    setPending(true);
    setMessage("");
    const result = await adminSaveSettingFn({ data: { key: key as never, value } });
    setPending(false);
    if (!result.ok) {
      setTone("error");
      setMessage(result.error);
      return { ok: false };
    }
    setTone("success");
    setMessage("Saved. The storefront updates on its next load.");
    await router.invalidate();
    if (!result.value) return { ok: true };
    return {
      ok: true,
      value: JSON.parse(result.value) as StoreSettingsShape[keyof StoreSettingsShape],
    };
  }

  return { save, message, tone, pending, setMessage, setTone };
}

function SaveFooter({
  message,
  tone,
  pending,
  onReset,
}: {
  message: string;
  tone: "success" | "error";
  pending: boolean;
  onReset?: () => void;
}) {
  return (
    <div className="mt-4 space-y-2">
      {message && <AdminNote tone={tone}>{message}</AdminNote>}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="submit"
          disabled={pending}
          className="rounded-none bg-foreground text-[10px] uppercase tracking-[0.08em] text-background hover:bg-hot-pink hover:text-foreground"
        >
          {pending ? "Saving…" : "Save"}
        </Button>
        {onReset ? (
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={onReset}
            className="rounded-none border-foreground text-[10px] uppercase tracking-[0.08em]"
          >
            Reset to defaults
          </Button>
        ) : null}
      </div>
    </div>
  );
}

function ColorField({
  label,
  hint,
  value,
  error,
  onChange,
  onCommit,
}: {
  label: string;
  hint?: string;
  value: string;
  error?: string | undefined;
  onChange: (value: string) => void;
  onCommit: (value: string) => void;
}) {
  return (
    <AdminField label={label} {...(hint ? { hint } : {})}>
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={`${label} colour`}
          value={pickerHex(value)}
          onChange={(event) => onChange(event.target.value)}
          className="h-10 w-14 border border-border bg-background p-1"
        />
        <input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={(event) => onCommit(event.target.value)}
          placeholder="Theme default"
          className={inputClass}
        />
        <button
          type="button"
          onClick={() => onChange("")}
          className="shrink-0 text-[10px] uppercase tracking-[0.06em] underline underline-offset-4"
        >
          Theme
        </button>
      </div>
      {error ? <p className="mt-1 text-[10px] text-destructive">{error}</p> : null}
    </AdminField>
  );
}

function AdminHeader() {
  const { settings, categories } = Route.useLoaderData();
  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="HEADER"
        description="The announcement bar, navigation appearance and the mega menu. Everything here is storefront-facing."
      />
      <AppearanceCard initial={settings.store_header} />
      <MegamenuCard initial={settings.store_megamenu} categories={categories as AdminCategory[]} />
    </div>
  );
}

function AppearanceCard({ initial }: { initial: StoreHeader }) {
  const [form, setForm] = useState<StoreHeader>(initial);
  const [errors, setErrors] = useState<Partial<Record<HeaderColourKey, string>>>({});
  const { save, message, tone, pending, setMessage, setTone } = useSaveSetting();
  const previewVars = headerCssVars(form) as CSSProperties;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    await saveAppearance();
  }

  async function saveAppearance() {
    const { value, errors } = withCleanColours(form);
    setErrors(errors);
    if (Object.keys(errors).length > 0) {
      setTone("error");
      setMessage("Certaines couleurs ne sont pas des hex valides — rien n'a été enregistré.");
      return;
    }
    setForm(value);
    const result = await save("store_header", value);
    if (result.ok) setErrors({});
    if (result.ok && result.value) setForm(result.value as StoreHeader);
  }

  function updateColour(key: HeaderColourKey, raw: string) {
    // Functional update: dragging the native picker fires several events per
    // frame, and a stale `form` would undo the previous field.
    setForm((current) => ({ ...current, [key]: raw }));
    setErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  function commitColour(key: HeaderColourKey, raw: string) {
    const parsed = parseColorInput(raw);
    if (parsed === null) {
      setErrors((current) => ({ ...current, [key]: "Hex expected, e.g. #1f2937." }));
      return;
    }
    setForm((current) => ({ ...current, [key]: parsed }));
    setErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  async function resetAppearance() {
    if (
      !window.confirm(
        "Reset the header colours, font, sizes and sticky state to the defaults? The mega menu content is not changed.",
      )
    ) {
      return;
    }
    const result = await save("store_header", defaultStoreSettings.store_header);
    if (result.ok) setErrors({});
    if (result.ok && result.value) setForm(result.value as StoreHeader);
  }

  return (
    <AdminCard
      title="Navigation appearance"
      description="Colours, font, sizes and icons for the announcement bar and the header. Leave a colour empty to inherit the theme."
    >
      <form onSubmit={submit} className="space-y-5">
        <div className="grid gap-4 md:grid-cols-2">
          <ColorField
            label="Header background"
            value={form.background}
            error={errors["background"]}
            onChange={(background) => updateColour("background", background)}
            onCommit={(background) => commitColour("background", background)}
          />
          <ColorField
            label="Nav text"
            value={form.text}
            error={errors["text"]}
            onChange={(text) => updateColour("text", text)}
            onCommit={(text) => commitColour("text", text)}
          />
          <ColorField
            label="Active / current link"
            value={form.active}
            error={errors["active"]}
            onChange={(active) => updateColour("active", active)}
            onCommit={(active) => commitColour("active", active)}
          />
          <ColorField
            label="Icons"
            hint="Search, account, wishlist and bag."
            value={form.icon}
            error={errors["icon"]}
            onChange={(icon) => updateColour("icon", icon)}
            onCommit={(icon) => commitColour("icon", icon)}
          />
          <ColorField
            label="Logo"
            value={form.logo}
            error={errors["logo"]}
            onChange={(logo) => updateColour("logo", logo)}
            onCommit={(logo) => commitColour("logo", logo)}
          />
          <ColorField
            label="Announcement background"
            value={form.announcementBackground}
            error={errors["announcementBackground"]}
            onChange={(announcementBackground) =>
              updateColour("announcementBackground", announcementBackground)
            }
            onCommit={(announcementBackground) =>
              commitColour("announcementBackground", announcementBackground)
            }
          />
          <ColorField
            label="Announcement text"
            value={form.announcementText}
            error={errors["announcementText"]}
            onChange={(announcementText) => updateColour("announcementText", announcementText)}
            onCommit={(announcementText) => commitColour("announcementText", announcementText)}
          />
          <ColorField
            label="Mega menu background"
            value={form.panelBackground}
            error={errors["panelBackground"]}
            onChange={(panelBackground) => updateColour("panelBackground", panelBackground)}
            onCommit={(panelBackground) => commitColour("panelBackground", panelBackground)}
          />
          <ColorField
            label="Mega menu text"
            value={form.panelText}
            error={errors["panelText"]}
            onChange={(panelText) => updateColour("panelText", panelText)}
            onCommit={(panelText) => commitColour("panelText", panelText)}
          />
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <AdminField label="Nav font" hint="Leave on Body font to use the theme's body face.">
            <select
              value={form.navFont}
              onChange={(event) => setForm({ ...form, navFont: event.target.value })}
              className={inputClass}
            >
              <option value="">Body font (theme)</option>
              {THEME_FONT_FAMILIES.map((font) => (
                <option key={font} value={font}>
                  {font}
                </option>
              ))}
            </select>
          </AdminField>
          <AdminField label="Nav size" hint="0 keeps the template size (12px).">
            <input
              type="number"
              min={0}
              max={22}
              step={1}
              value={form.navSize}
              onChange={(event) => setForm({ ...form, navSize: Number(event.target.value) })}
              className={inputClass}
            />
          </AdminField>
          <AdminField label="Letter spacing (em)" hint="0 keeps normal tracking.">
            <input
              type="number"
              min={0}
              max={0.3}
              step={0.01}
              value={form.navTracking}
              onChange={(event) => setForm({ ...form, navTracking: Number(event.target.value) })}
              className={inputClass}
            />
          </AdminField>
          <AdminField label="Logo size (px)" hint="0 keeps the template size (32px).">
            <input
              type="number"
              min={0}
              max={64}
              step={1}
              value={form.logoSize}
              onChange={(event) => setForm({ ...form, logoSize: Number(event.target.value) })}
              className={inputClass}
            />
          </AdminField>
          <AdminField label="Icon size (px)" hint="0 keeps 20px.">
            <input
              type="number"
              min={0}
              max={32}
              step={1}
              value={form.iconSize}
              onChange={(event) => setForm({ ...form, iconSize: Number(event.target.value) })}
              className={inputClass}
            />
          </AdminField>
          <div className="flex flex-col justify-end gap-2">
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={form.navUppercase}
                onChange={(event) => setForm({ ...form, navUppercase: event.target.checked })}
              />
              Uppercase navigation
            </label>
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={form.sticky}
                onChange={(event) => setForm({ ...form, sticky: event.target.checked })}
              />
              Sticky header on scroll
            </label>
          </div>
        </div>

        <div className="border border-border">
          <div
            className="flex items-center justify-between px-4 py-2 text-[11px]"
            style={{
              background: form.announcementBackground || "#0e1216",
              color: form.announcementText || "#ffffff",
            }}
          >
            <span>Announcement</span>
            <span>Free shipping over $75</span>
          </div>
          <div
            className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
            style={{
              background: form.background || "#ffffff",
              color: form.text || "#0e1216",
            }}
          >
            <span
              className="font-semibold uppercase tracking-widest"
              style={{
                fontFamily: "var(--font-display, sans-serif)",
                fontSize: form.logoSize ? Math.min(form.logoSize, 40) : 24,
                color: form.logo || undefined,
              }}
            >
              PetPals
            </span>
            <span
              className="flex items-center gap-4 text-[11px]"
              style={{
                fontFamily: form.navFont ? `"${form.navFont}", system-ui, sans-serif` : undefined,
                fontSize: form.navSize || 12,
                letterSpacing: form.navTracking ? `${form.navTracking}em` : undefined,
                textTransform: form.navUppercase ? "uppercase" : undefined,
              }}
            >
              <span style={{ color: form.active || "#ea8a3a" }}>Shop</span>
              <span>Dogs</span>
              <span>Journal</span>
            </span>
            <span className="flex items-center gap-3" style={{ color: form.icon || undefined }}>
              <Search style={{ width: form.iconSize || 16, height: form.iconSize || 16 }} />
              <Heart style={{ width: form.iconSize || 16, height: form.iconSize || 16 }} />
              <ShoppingBag style={{ width: form.iconSize || 16, height: form.iconSize || 16 }} />
            </span>
          </div>
          <div className="px-4 py-2 text-[9px] uppercase tracking-[0.1em] opacity-60">
            Preview — uses the saved fonts once you save
          </div>
        </div>

        <details className="text-[10px] opacity-70">
          <summary className="cursor-pointer uppercase tracking-[0.08em]">Generated CSS</summary>
          <pre className="mt-2 overflow-x-auto bg-secondary p-3">
            {JSON.stringify(previewVars, null, 2)}
          </pre>
        </details>

        <SaveFooter message={message} tone={tone} pending={pending} onReset={resetAppearance} />
      </form>
    </AdminCard>
  );
}

function MegamenuCard({
  initial,
  categories,
}: {
  initial: StoreMegamenu;
  categories: AdminCategory[];
}) {
  const [menu, setMenu] = useState<StoreMegamenu>(initial);
  const { save, message, tone, pending } = useSaveSetting();

  function updateItem(index: number, patch: Partial<MegaItem>) {
    setMenu((current) => ({
      ...current,
      items: current.items.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    }));
  }

  function moveItem(index: number, delta: number) {
    setMenu((current) => {
      const next = [...current.items];
      const target = index + delta;
      if (target < 0 || target >= next.length) return current;
      const [item] = next.splice(index, 1);
      if (item) next.splice(target, 0, item);
      return { ...current, items: next };
    });
  }

  function addItem() {
    setMenu((current) => ({
      ...current,
      items: [
        ...current.items,
        {
          id: `item-${current.items.length + 1}-${Date.now().toString(36)}`,
          label: "New item",
          href: "/shop",
          columns: [],
          featured: [],
        },
      ],
    }));
  }

  function generateFromCategories() {
    const categoryLinks = categories.map((category) => ({
      label: category.name,
      href: `/shop?category=${category.slug}`,
    }));
    const featured = categories
      .filter((category) => category.image)
      .slice(0, 2)
      .map((category) => ({
        label: category.name,
        href: `/shop?category=${category.slug}`,
        ...(category.image ? { image: category.image } : {}),
      }));

    setMenu((current) => ({
      ...current,
      items: [
        {
          id: "shop-all",
          label: "Shop All",
          href: "/shop",
          columns: [{ title: "Collections", links: categoryLinks }],
          featured,
        },
        ...categories.map((category) => ({
          id: `category-${category.slug}`,
          label: category.name,
          href: `/shop?category=${category.slug}`,
          columns: [],
          featured: category.image
            ? [
                {
                  label: category.name,
                  href: `/shop?category=${category.slug}`,
                  image: category.image,
                },
              ]
            : [],
        })),
        {
          id: "contact",
          label: "Contact",
          href: "/pages/contact",
          columns: [],
          featured: [],
        },
      ],
    }));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const result = await save("store_megamenu", menu);
    if (result.ok && result.value) setMenu(result.value as StoreMegamenu);
  }

  return (
    <AdminCard
      title="Mega menu"
      description="Build the navigation the storefront uses. Each item can open a panel with link columns and featured image cards."
    >
      <form onSubmit={submit} className="space-y-4">
        <label className="flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={menu.enabled}
            onChange={(event) => setMenu({ ...menu, enabled: event.target.checked })}
          />
          Show the announcement bar and full navigation
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <AdminField
            label="Panel width"
            hint="Fit content hugs the links. Full width spans the header for large menus."
          >
            <select
              value={menu.panelWidth}
              onChange={(event) =>
                setMenu({ ...menu, panelWidth: event.target.value as "fit" | "full" })
              }
              className={inputClass}
            >
              <option value="fit">Fit content</option>
              <option value="full">Full width</option>
            </select>
          </AdminField>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={generateFromCategories}>
            Generate from categories
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={addItem}>
            Add item
          </Button>
          <span className="self-center text-[10px] opacity-60">
            {menu.items.length === 0
              ? "No custom menu yet — the storefront falls back to Home, Shop, categories and pages."
              : `${menu.items.length} item${menu.items.length === 1 ? "" : "s"}`}
          </span>
        </div>

        {menu.items.map((item, index) => (
          <div key={item.id} className="border border-border p-4">
            <div className="grid gap-3 sm:grid-cols-[1fr_1.2fr_auto]">
              <AdminField label="Label">
                <input
                  value={item.label}
                  onChange={(event) => updateItem(index, { label: event.target.value })}
                  className={inputClass}
                />
              </AdminField>
              <AdminField label="Link">
                <input
                  value={item.href}
                  onChange={(event) => updateItem(index, { href: event.target.value })}
                  placeholder="/shop?category=dogs"
                  className={inputClass}
                />
              </AdminField>
              <div className="flex items-end gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => moveItem(index, -1)}
                  disabled={index === 0}
                  aria-label="Move up"
                >
                  ↑
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => moveItem(index, 1)}
                  disabled={index === menu.items.length - 1}
                  aria-label="Move down"
                >
                  ↓
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    setMenu((current) => ({
                      ...current,
                      items: current.items.filter((_, i) => i !== index),
                    }))
                  }
                >
                  Remove
                </Button>
              </div>
            </div>

            <div className="mt-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.1em]">Dropdown columns</p>
              {item.columns.map((column, columnIndex) => (
                <div
                  key={`${item.id}-col-${columnIndex}`}
                  className="mt-2 border border-border p-3"
                >
                  <div className="flex gap-2">
                    <input
                      value={column.title}
                      onChange={(event) =>
                        updateItem(index, {
                          columns: item.columns.map((entry, i) =>
                            i === columnIndex ? { ...entry, title: event.target.value } : entry,
                          ),
                        })
                      }
                      placeholder="Column title"
                      className={inputClass}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        updateItem(index, {
                          columns: item.columns.filter((_, i) => i !== columnIndex),
                        })
                      }
                    >
                      Remove
                    </Button>
                  </div>
                  {column.links.map((link, linkIndex) => (
                    <div
                      key={`${item.id}-col-${columnIndex}-${linkIndex}`}
                      className="mt-2 flex gap-2"
                    >
                      <input
                        value={link.label}
                        onChange={(event) =>
                          updateItem(index, {
                            columns: item.columns.map((entry, i) =>
                              i === columnIndex
                                ? {
                                    ...entry,
                                    links: entry.links.map((row, li) =>
                                      li === linkIndex
                                        ? { ...row, label: event.target.value }
                                        : row,
                                    ),
                                  }
                                : entry,
                            ),
                          })
                        }
                        placeholder="Label"
                        className={inputClass}
                      />
                      <input
                        value={link.href}
                        onChange={(event) =>
                          updateItem(index, {
                            columns: item.columns.map((entry, i) =>
                              i === columnIndex
                                ? {
                                    ...entry,
                                    links: entry.links.map((row, li) =>
                                      li === linkIndex ? { ...row, href: event.target.value } : row,
                                    ),
                                  }
                                : entry,
                            ),
                          })
                        }
                        placeholder="/shop?category=dogs"
                        className={inputClass}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          updateItem(index, {
                            columns: item.columns.map((entry, i) =>
                              i === columnIndex
                                ? {
                                    ...entry,
                                    links: entry.links.filter((_, li) => li !== linkIndex),
                                  }
                                : entry,
                            ),
                          })
                        }
                      >
                        ×
                      </Button>
                    </div>
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="mt-2"
                    onClick={() =>
                      updateItem(index, {
                        columns: item.columns.map((entry, i) =>
                          i === columnIndex
                            ? { ...entry, links: [...entry.links, { label: "", href: "" }] }
                            : entry,
                        ),
                      })
                    }
                  >
                    Add link
                  </Button>
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-2"
                onClick={() =>
                  updateItem(index, {
                    columns: [...item.columns, { title: "New column", links: [] }],
                  })
                }
              >
                Add column
              </Button>
            </div>

            <div className="mt-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.1em]">Featured cards</p>
              {item.featured.map((feature, featureIndex) => (
                <div
                  key={`${item.id}-feature-${featureIndex}`}
                  className="mt-2 grid gap-2 border border-border p-3 sm:grid-cols-[1fr_1fr_auto]"
                >
                  <input
                    value={feature.label}
                    onChange={(event) =>
                      updateItem(index, {
                        featured: item.featured.map((entry, i) =>
                          i === featureIndex ? { ...entry, label: event.target.value } : entry,
                        ),
                      })
                    }
                    placeholder="Label"
                    className={inputClass}
                  />
                  <input
                    value={feature.href}
                    onChange={(event) =>
                      updateItem(index, {
                        featured: item.featured.map((entry, i) =>
                          i === featureIndex ? { ...entry, href: event.target.value } : entry,
                        ),
                      })
                    }
                    placeholder="/shop?category=dogs"
                    className={inputClass}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      updateItem(index, {
                        featured: item.featured.filter((_, i) => i !== featureIndex),
                      })
                    }
                  >
                    Remove
                  </Button>
                  <div className="sm:col-span-3">
                    <ImageField
                      label="Image"
                      value={feature.image ?? ""}
                      onChange={(image) =>
                        updateItem(index, {
                          featured: item.featured.map((entry, i) =>
                            i === featureIndex ? { ...entry, image } : entry,
                          ),
                        })
                      }
                    />
                  </div>
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-2"
                onClick={() => {
                  const image = categories[0]?.image;
                  updateItem(index, {
                    featured: [
                      ...item.featured,
                      { label: "", href: "", ...(image ? { image } : {}) },
                    ],
                  });
                }}
              >
                Add featured card
              </Button>
            </div>
          </div>
        ))}

        <AdminNote>
          Items with a link column or a featured card open a mega panel on desktop; their links are
          also listed in the Shop by Category drawer on mobile. Use
          <code className="mx-1">/shop?category=&lt;slug&gt;</code> links so the category filter
          applies. Leave the menu empty to keep the automatic navigation.
        </AdminNote>

        <SaveFooter message={message} tone={tone} pending={pending} />
      </form>
    </AdminCard>
  );
}
