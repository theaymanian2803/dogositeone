import { useState } from "react";
import { createFileRoute, useRouter } from "@tanstack/react-router";

import {
  AdminCard,
  AdminField,
  AdminNote,
  AdminPageHeader,
  inputClass,
} from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { adminSaveSettingFn, adminSettingsFn } from "@/lib/admin-api";
import {
  THEME_FONTS,
  THEME_FONT_FAMILIES,
  defaultStoreSettings,
  type StoreTheme,
} from "@/lib/store-settings";
import { normaliseTheme, parseColorInput, readableInk } from "@/lib/theme";

export const Route = createFileRoute("/admin/theme")({
  loader: () => adminSettingsFn(),
  component: AdminTheme,
});

function AdminTheme() {
  const settings = Route.useLoaderData();
  const initial = settings.store_theme;
  const router = useRouter();
  const [form, setForm] = useState<StoreTheme>(initial);
  const [message, setMessage] = useState("");
  const [tone, setTone] = useState<"success" | "error">("success");
  const [pending, setPending] = useState(false);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    const accent = parseColorInput(form.accent);
    if (accent === null) {
      setTone("error");
      setMessage("Accent: hex expected, e.g. #ea8a3a.");
      return;
    }
    const ink = parseColorInput(form.ink);
    if (ink === null) {
      setTone("error");
      setMessage("Body ink: hex expected, e.g. #0e1216.");
      return;
    }
    if (ink && readableInk(ink) !== ink) {
      setTone("error");
      setMessage("Body ink is too pale on white (under 4.5:1). Pick a darker colour.");
      return;
    }
    const next: StoreTheme = { ...form, accent, ink };
    setForm(next);
    setPending(true);
    setMessage("");
    const result = await adminSaveSettingFn({ data: { key: "store_theme", value: next } });
    setPending(false);
    if (!result.ok) {
      setTone("error");
      setMessage(result.error);
      return;
    }
    setTone("success");
    if (result.value) setForm(normaliseTheme(JSON.parse(result.value) as Partial<StoreTheme>));
    setMessage("Theme saved.");
    await router.invalidate();
  }

  async function resetTheme() {
    if (!window.confirm("Reset the fonts and colours to the template defaults?")) return;
    setPending(true);
    setMessage("");
    const result = await adminSaveSettingFn({
      data: { key: "store_theme", value: defaultStoreSettings.store_theme },
    });
    setPending(false);
    if (!result.ok) {
      setTone("error");
      setMessage(result.error);
      return;
    }
    setTone("success");
    if (result.value) setForm(normaliseTheme(JSON.parse(result.value) as Partial<StoreTheme>));
    setMessage("Theme reset to the defaults.");
    await router.invalidate();
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="THEME"
        description="Display and body fonts plus the accent colour used across the storefront."
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
        <AdminCard title="Fonts & accent">
          <form onSubmit={save} className="space-y-4">
            <AdminField label="Font pairing">
              <select
                value={`${form.displayFont}|${form.bodyFont}`}
                onChange={(event) => {
                  const [displayFont, bodyFont] = event.target.value.split("|");
                  setForm({
                    ...form,
                    displayFont: displayFont ?? form.displayFont,
                    bodyFont: bodyFont ?? form.bodyFont,
                  });
                }}
                className={inputClass}
              >
                {THEME_FONTS.map((pair) => (
                  <option key={pair.label} value={`${pair.display}|${pair.body}`}>
                    {pair.label}
                  </option>
                ))}
              </select>
            </AdminField>
            <div className="grid gap-4 sm:grid-cols-2">
              <AdminField label="Display font">
                <select
                  value={form.displayFont}
                  onChange={(event) => setForm({ ...form, displayFont: event.target.value })}
                  className={inputClass}
                >
                  {THEME_FONT_FAMILIES.map((font) => (
                    <option key={font} value={font}>
                      {font}
                    </option>
                  ))}
                </select>
              </AdminField>
              <AdminField label="Body font">
                <select
                  value={form.bodyFont}
                  onChange={(event) => setForm({ ...form, bodyFont: event.target.value })}
                  className={inputClass}
                >
                  {THEME_FONT_FAMILIES.map((font) => (
                    <option key={font} value={font}>
                      {font}
                    </option>
                  ))}
                </select>
              </AdminField>
            </div>
            <AdminField label="Accent colour" hint="Hover states, links and highlights. Hex only.">
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={form.accent}
                  onChange={(event) => setForm({ ...form, accent: event.target.value })}
                  className="h-10 w-14 border border-border bg-background p-1"
                />
                <input
                  value={form.accent}
                  onChange={(event) => setForm({ ...form, accent: event.target.value })}
                  className={inputClass}
                />
              </div>
            </AdminField>
            <AdminField
              label="Body ink"
              hint="Headings and body text. Too pale for the white ground falls back on save."
            >
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={form.ink}
                  onChange={(event) => setForm({ ...form, ink: event.target.value })}
                  className="h-10 w-14 border border-border bg-background p-1"
                />
                <input
                  value={form.ink}
                  onChange={(event) => setForm({ ...form, ink: event.target.value })}
                  className={inputClass}
                />
              </div>
            </AdminField>
            {message && <AdminNote tone={tone}>{message}</AdminNote>}
            <div className="flex flex-wrap gap-2">
              <Button
                type="submit"
                disabled={pending}
                className="rounded-none bg-foreground text-[10px] uppercase text-background hover:bg-hot-pink hover:text-foreground"
              >
                {pending ? "Saving…" : "Save theme"}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={pending}
                onClick={resetTheme}
                className="rounded-none border-foreground text-[10px] uppercase tracking-[0.08em]"
              >
                Reset to defaults
              </Button>
            </div>
          </form>
        </AdminCard>

        <AdminCard title="Preview" description="A quick look at the current pairing.">
          <div
            className="border border-border p-6"
            style={{
              fontFamily: `"${form.bodyFont}", sans-serif`,
              color: form.ink,
              ["--preview-accent" as string]: form.accent,
            }}
          >
            <p
              className="text-[10px] font-bold uppercase tracking-[0.16em]"
              style={{ color: form.accent }}
            >
              Collection / Preview
            </p>
            <p
              className="mt-2 text-[38px] font-extrabold leading-[0.9]"
              style={{ fontFamily: `"${form.displayFont}", sans-serif` }}
            >
              YOUR NEW FAVOURITE.
            </p>
            <p className="mt-3 text-xs leading-5 text-muted-foreground">
              Thoughtful food, durable toys and everyday essentials for happy pets.
            </p>
            <span
              className="mt-4 inline-flex px-4 py-2 text-[10px] font-bold uppercase tracking-[0.1em] text-background"
              style={{ backgroundColor: form.accent }}
            >
              Shop the collection
            </span>
          </div>
        </AdminCard>
      </div>
    </div>
  );
}
