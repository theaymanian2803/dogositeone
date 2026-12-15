import { useEffect, useState } from "react";
import { createFileRoute, useRouter } from "@tanstack/react-router";

import {
  AdminBadge,
  AdminCard,
  AdminField,
  AdminNote,
  AdminPageHeader,
  ImageField,
  inputClass,
  textareaClass,
} from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import {
  adminClearR2Fn,
  adminEmailStatusFn,
  adminMediaStorageFn,
  adminSaveR2Fn,
  adminSaveSettingFn,
  adminSendTestEmailFn,
  adminSettingsFn,
  adminTestR2Fn,
} from "@/lib/admin-api";
import type {
  DeliveryZone,
  StoreBranding,
  StoreContact,
  StoreDemo,
  StoreFooter,
  StoreLocale,
  StoreMegamenu,
  StorePopup,
  StoreReviews,
  StoreShipping,
  StoreWhatsApp,
} from "@/lib/store-settings";

export const Route = createFileRoute("/admin/settings")({
  loader: async () => {
    const [settings, email] = await Promise.all([adminSettingsFn(), adminEmailStatusFn()]);
    return { settings, email };
  },
  component: AdminSettings,
});

function AdminSettings() {
  const { settings, email } = Route.useLoaderData();

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="SETTINGS"
        description="Branding, contact details, shipping and storefront behaviour. Changes apply to the public store immediately."
        dataTour="settings"
      />
      <BrandingCard initial={settings.store_branding} />
      <ContactCard initial={settings.store_contact} />
      <ShippingCard initial={settings.store_shipping} />
      <WhatsAppCard initial={settings.store_whatsapp} />
      <LocaleCard initial={settings.store_locale} />
      <MediaCard initial={settings.store_media} />
      <EmailCard initial={email} />
      <ReviewsCard initial={settings.store_reviews} />
      <PopupCard initial={settings.store_popup} />
      <MegamenuCard initial={settings.store_megamenu} />
      <DemoCard initial={settings.store_demo} />
      <FooterCard initial={settings.store_footer} />
    </div>
  );
}

function DemoCard({ initial }: { initial: StoreDemo }) {
  const [form, setForm] = useState(initial);
  const { save, message, tone, pending } = useSaveSetting();
  return (
    <AdminCard
      title="Public demo tour"
      description="Let visitors explore a read-only admin walkthrough and add sales links to its final card."
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void save("store_demo", form);
        }}
        className="space-y-4"
      >
        <label className="flex items-start gap-2 text-xs">
          <input
            type="checkbox"
            checked={form.enabled}
            onChange={(event) => setForm({ ...form, enabled: event.target.checked })}
            className="mt-0.5"
          />
          <span>
            <span className="font-semibold">Public demo tour</span>
            <span className="block text-muted-foreground">
              Visitors can open the admin walkthrough without signing in.
            </span>
          </span>
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <AdminField
            label="Buy this store URL"
            hint="Leave blank to use this store's product page (/store/<LICENSE_PRODUCT>)."
          >
            <input
              type="url"
              value={form.purchaseUrl}
              onChange={(event) => setForm({ ...form, purchaseUrl: event.target.value })}
              className={inputClass}
              placeholder="https://…"
            />
          </AdminField>
          <AdminField
            label="Hosting offer URL"
            hint="Leave blank to use the hosting page (/hosting)."
          >
            <input
              type="url"
              value={form.hostingUrl}
              onChange={(event) => setForm({ ...form, hostingUrl: event.target.value })}
              className={inputClass}
              placeholder="https://…"
            />
          </AdminField>
        </div>
        <Footer {...{ message, tone, pending }} />
      </form>
    </AdminCard>
  );
}

function EmailCard({
  initial,
}: {
  initial: {
    configured: boolean;
    provider: string;
    from: string;
    ownerConfigured: boolean;
    testRecipientConfigured: boolean;
    testRecipient: string | null;
  };
}) {
  const [to, setTo] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const [pending, setPending] = useState(false);

  async function send() {
    setPending(true);
    setMessage("");
    setError(false);
    const result = await adminSendTestEmailFn({ data: to.trim() ? { to: to.trim() } : {} });
    setPending(false);
    if (!result.ok) {
      setError(true);
      setMessage(result.error);
      return;
    }
    setMessage(`Test email sent to ${result.to}.`);
  }

  return (
    <AdminCard
      title="Email (Resend)"
      description="Order confirmations, owner alerts and password reset codes."
      action={
        <AdminBadge tone={initial.configured ? "green" : "amber"}>
          {initial.configured ? "configured" : "not configured"}
        </AdminBadge>
      }
    >
      <div className="space-y-1 text-[11px] leading-5 text-muted-foreground">
        <p>
          Provider: <strong className="text-foreground">{initial.provider}</strong>
        </p>
        <p>
          From: <strong className="text-foreground">{initial.from || "not set"}</strong>
        </p>
        <p>
          Owner alerts: {initial.ownerConfigured ? "enabled" : "uses the store contact email"} ·
          Test recipient: {initial.testRecipient ?? "not set"}
        </p>
      </div>

      <div className="mt-4 flex flex-wrap items-end gap-3">
        <AdminField label="Send a test to">
          <input
            className={inputClass}
            value={to}
            onChange={(event) => setTo(event.target.value)}
            placeholder={initial.testRecipient ?? "you@example.com"}
            type="email"
          />
        </AdminField>
        <Button type="button" onClick={send} disabled={pending || !initial.configured}>
          {pending ? "Sending…" : "Send test email"}
        </Button>
      </div>

      {message ? (
        <p className={`mt-3 text-[11px] ${error ? "text-destructive" : "text-emerald-700"}`}>
          {message}
        </p>
      ) : null}

      <AdminNote>
        The API key stays server-side. If email is not configured, checkout still succeeds and the
        admin-issued password reset code remains the fallback.
      </AdminNote>
    </AdminCard>
  );
}

type R2Status = Awaited<ReturnType<typeof adminMediaStorageFn>>;

function MediaCard({ initial }: { initial: { storage: "auto" | "r2" | "database" } }) {
  const [mode, setMode] = useState(initial.storage);
  const [status, setStatus] = useState<R2Status | null>(null);
  const [form, setForm] = useState({
    accountId: "",
    bucket: "",
    accessKeyId: "",
    secretAccessKey: "",
    publicDomain: "",
    prefix: "",
  });
  const [r2Message, setR2Message] = useState("");
  const [r2Tone, setR2Tone] = useState<"success" | "error">("success");
  const [r2Pending, setR2Pending] = useState(false);
  const { save, message, tone, pending } = useSaveSetting();

  async function refresh() {
    const value = await adminMediaStorageFn();
    setStatus(value);
    setForm((current) => ({
      ...current,
      accountId: value.stored?.accountId ?? "",
      bucket: value.stored?.bucket ?? "",
      publicDomain: value.stored?.publicDomain ?? "",
      prefix: value.stored?.prefix ?? "",
      accessKeyId: "",
      secretAccessKey: "",
    }));
  }

  useEffect(() => {
    let active = true;
    adminMediaStorageFn()
      .then((value) => {
        if (!active) return;
        setStatus(value);
        setForm((current) => ({
          ...current,
          accountId: value.stored?.accountId ?? "",
          bucket: value.stored?.bucket ?? "",
          publicDomain: value.stored?.publicDomain ?? "",
          prefix: value.stored?.prefix ?? "",
        }));
      })
      .catch(() => {
        if (active) setStatus(null);
      });
    return () => {
      active = false;
    };
  }, []);

  async function saveCredentials() {
    setR2Pending(true);
    setR2Message("");
    const result = await adminSaveR2Fn({ data: form });
    setR2Pending(false);
    if (!result.ok) {
      setR2Tone("error");
      setR2Message(result.error);
      return;
    }
    await refresh();
    setR2Tone("success");
    setR2Message("Credentials saved and verified against the bucket.");
  }

  async function testConnection() {
    setR2Pending(true);
    setR2Message("");
    const result = await adminTestR2Fn({ data: form });
    setR2Pending(false);
    if (!result.ok) {
      setR2Tone("error");
      setR2Message(result.error);
      return;
    }
    setR2Tone("success");
    setR2Message(`Connection works — sample objects found: ${result.objects}.`);
  }

  async function clearCredentials() {
    if (
      !window.confirm(
        "Remove the admin-saved R2 credentials and use environment variables instead?",
      )
    ) {
      return;
    }
    setR2Pending(true);
    setR2Message("");
    await adminClearR2Fn();
    setR2Pending(false);
    await refresh();
    setR2Tone("success");
    setR2Message("Admin credentials removed. Environment variables are used if present.");
  }

  const sourceLabel =
    status?.source === "admin"
      ? "Saved in the admin."
      : status?.source === "env"
        ? "Using server environment variables."
        : "Not configured.";

  return (
    <AdminCard>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void save("store_media", { storage: mode });
        }}
        className="space-y-4"
      >
        <div>
          <h2 className="font-display text-lg font-semibold">Image storage</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Where product images, page media and seller uploads are saved.
          </p>
        </div>
        <AdminField label="Storage">
          <select
            value={mode}
            onChange={(event) => setMode(event.target.value as typeof mode)}
            className={inputClass}
          >
            <option value="auto">Automatic — R2 when configured, otherwise the database</option>
            <option value="r2">Cloudflare R2 only</option>
            <option value="database">Database only</option>
          </select>
        </AdminField>
        <AdminNote tone={status && !status.configured ? "error" : "muted"}>
          {status === null
            ? "Checking the R2 configuration…"
            : status.configured
              ? `Cloudflare R2 is configured (${sourceLabel.toLowerCase()}). Public URLs come from ${status.publicDomain}.`
              : "No R2 credentials yet. Media stays in the database until you add them below or on the server."}
        </AdminNote>

        <div className="space-y-3 border-t border-border pt-4">
          <div>
            <h3 className="text-sm font-bold uppercase tracking-[0.08em]">
              Cloudflare R2 credentials
            </h3>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Paste your own R2 details here — no source code or server access needed. Keys are
              stored in the database and never sent to the storefront. Leave a key blank to keep the
              stored one.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <AdminField label="Account ID">
              <input
                value={form.accountId}
                onChange={(event) => setForm({ ...form, accountId: event.target.value })}
                placeholder="Cloudflare account ID"
                className={inputClass}
              />
            </AdminField>
            <AdminField label="Bucket">
              <input
                value={form.bucket}
                onChange={(event) => setForm({ ...form, bucket: event.target.value })}
                placeholder="petpals-media"
                className={inputClass}
              />
            </AdminField>
            <AdminField
              label="Access Key ID"
              {...(status?.stored?.hasAccessKey ? { hint: "Stored — leave blank to keep." } : {})}
            >
              <input
                value={form.accessKeyId}
                onChange={(event) => setForm({ ...form, accessKeyId: event.target.value })}
                placeholder={status?.stored?.hasAccessKey ? "Stored" : "R2 token access key"}
                autoComplete="off"
                className={inputClass}
              />
            </AdminField>
            <AdminField
              label="Secret Access Key"
              {...(status?.stored?.hasSecret ? { hint: "Stored — leave blank to keep." } : {})}
            >
              <input
                type="password"
                value={form.secretAccessKey}
                onChange={(event) => setForm({ ...form, secretAccessKey: event.target.value })}
                placeholder={status?.stored?.hasSecret ? "Stored" : "R2 token secret"}
                autoComplete="new-password"
                className={inputClass}
              />
            </AdminField>
            <AdminField
              label="Public domain"
              hint="r2.dev URL or your media domain, no trailing slash."
            >
              <input
                value={form.publicDomain}
                onChange={(event) => setForm({ ...form, publicDomain: event.target.value })}
                placeholder="https://pub-xxxx.r2.dev"
                className={inputClass}
              />
            </AdminField>
            <AdminField label="Prefix" hint="Folder for this site, e.g. petpals.">
              <input
                value={form.prefix}
                onChange={(event) => setForm({ ...form, prefix: event.target.value })}
                placeholder="petpals"
                className={inputClass}
              />
            </AdminField>
          </div>

          {r2Message && <AdminNote tone={r2Tone}>{r2Message}</AdminNote>}

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              disabled={r2Pending}
              onClick={saveCredentials}
              className="rounded-none bg-foreground text-[10px] uppercase tracking-[0.08em] text-background hover:bg-hot-pink hover:text-foreground"
            >
              {r2Pending ? "Checking…" : "Save & test credentials"}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={r2Pending}
              onClick={testConnection}
              className="rounded-none text-[10px] uppercase tracking-[0.08em]"
            >
              Test connection
            </Button>
            {status?.stored ? (
              <Button
                type="button"
                variant="ghost"
                disabled={r2Pending}
                onClick={clearCredentials}
                className="rounded-none text-[10px] uppercase tracking-[0.08em]"
              >
                Remove admin credentials
              </Button>
            ) : null}
          </div>
        </div>

        <Footer {...{ message, tone, pending }} />
      </form>
    </AdminCard>
  );
}

function useSaveSetting() {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [tone, setTone] = useState<"success" | "error">("success");
  const [pending, setPending] = useState(false);

  async function save(key: string, value: unknown, onSaved?: (value: unknown) => void) {
    setPending(true);
    setMessage("");
    const result = await adminSaveSettingFn({ data: { key: key as never, value } });
    setPending(false);
    if (!result.ok) {
      setTone("error");
      setMessage(result.error);
      return;
    }
    if (onSaved && result.value !== undefined) onSaved(JSON.parse(result.value));
    setTone("success");
    setMessage("Saved.");
    await router.invalidate();
  }

  return { save, message, tone, pending };
}

function Footer({
  message,
  tone,
  pending,
}: {
  message: string;
  tone: "success" | "error";
  pending: boolean;
}) {
  return (
    <div className="mt-4 space-y-2">
      {message && <AdminNote tone={tone}>{message}</AdminNote>}
      <Button
        type="submit"
        disabled={pending}
        className="rounded-none bg-foreground text-[10px] uppercase tracking-[0.08em] text-background hover:bg-hot-pink hover:text-foreground"
      >
        {pending ? "Saving…" : "Save"}
      </Button>
    </div>
  );
}

function BrandingCard({ initial }: { initial: StoreBranding }) {
  const [form, setForm] = useState<StoreBranding>({ ...initial, logoUrl: initial.logoUrl ?? "" });
  const { save, message, tone, pending } = useSaveSetting();
  return (
    <AdminCard
      title="Branding"
      description="The store name, the header wordmark, the logo and the announcement bar."
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void save("store_branding", form, (value) => setForm(value as StoreBranding));
        }}
        className="space-y-4"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <AdminField label="Store name" hint="Page titles and the footer copyright.">
            <input
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              className={inputClass}
            />
          </AdminField>
          <AdminField
            label="Logo text"
            hint="Header and footer wordmark. Blank uses the store name."
          >
            <input
              value={form.logoText}
              onChange={(event) => setForm({ ...form, logoText: event.target.value })}
              className={inputClass}
            />
          </AdminField>
          <AdminField label="Announcement" hint="Shown only while navigation is enabled.">
            <input
              value={form.announcement}
              onChange={(event) => setForm({ ...form, announcement: event.target.value })}
              className={inputClass}
            />
          </AdminField>
          <AdminField
            label="Announcement (right)"
            hint="Optional second slot, separated by a slash in the bar."
          >
            <input
              value={form.announcementRight ?? ""}
              onChange={(event) => setForm({ ...form, announcementRight: event.target.value })}
              className={inputClass}
            />
          </AdminField>
        </div>
        <ImageField
          label="Logo image (optional — replaces the wordmark)"
          value={form.logoUrl ?? ""}
          onChange={(logoUrl) => setForm({ ...form, logoUrl })}
        />
        <AdminNote tone="muted">
          Clear the image to show the logo text again. A dead image URL falls back to the wordmark.
        </AdminNote>
        <Footer {...{ message, tone, pending }} />
      </form>
    </AdminCard>
  );
}

function ContactCard({ initial }: { initial: StoreContact }) {
  const [form, setForm] = useState(initial);
  const { save, message, tone, pending } = useSaveSetting();
  return (
    <AdminCard title="Contact" description="Shown in the footer and on the contact page.">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void save("store_contact", form);
        }}
        className="space-y-4"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <AdminField label="Email">
            <input
              type="email"
              value={form.email}
              onChange={(event) => setForm({ ...form, email: event.target.value })}
              className={inputClass}
            />
          </AdminField>
          <AdminField label="Phone">
            <input
              value={form.phone}
              onChange={(event) => setForm({ ...form, phone: event.target.value })}
              className={inputClass}
            />
          </AdminField>
          <AdminField label="Address">
            <input
              value={form.address}
              onChange={(event) => setForm({ ...form, address: event.target.value })}
              className={inputClass}
            />
          </AdminField>
          <AdminField label="Hours">
            <input
              value={form.hours}
              onChange={(event) => setForm({ ...form, hours: event.target.value })}
              className={inputClass}
            />
          </AdminField>
        </div>
        <Footer {...{ message, tone, pending }} />
      </form>
    </AdminCard>
  );
}

function ShippingCard({ initial }: { initial: StoreShipping }) {
  const [form, setForm] = useState(initial);
  const { save, message, tone, pending } = useSaveSetting();

  const zonesText = form.zones
    .map((zone) => `${zone.city}|${zone.fee}|${zone.freeThreshold ?? ""}`)
    .join("\n");

  function setZones(value: string) {
    const zones: DeliveryZone[] = value
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [city, fee, freeThreshold] = line.split("|").map((part) => part.trim());
        if (!city || !fee) return null;
        const feeValue = Number(fee);
        if (!Number.isFinite(feeValue)) return null;
        const freeValue = freeThreshold ? Number(freeThreshold) : undefined;
        return {
          city,
          fee: feeValue,
          ...(Number.isFinite(freeValue) ? { freeThreshold: freeValue } : {}),
        } as DeliveryZone;
      })
      .filter((zone): zone is DeliveryZone => Boolean(zone));
    setForm({ ...form, zones });
  }

  return (
    <AdminCard
      title="Shipping and cash on delivery"
      description="Used by checkout to calculate delivery on the server. Leave zones empty to use the flat rate for every city."
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void save("store_shipping", form);
        }}
        className="space-y-4"
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <AdminField label="Flat rate">
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.flatRate}
              onChange={(event) => setForm({ ...form, flatRate: Number(event.target.value) })}
              className={inputClass}
            />
          </AdminField>
          <AdminField label="Free over">
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.freeThreshold}
              onChange={(event) => setForm({ ...form, freeThreshold: Number(event.target.value) })}
              className={inputClass}
            />
          </AdminField>
          <AdminField label="Currency">
            <input
              value={form.currency}
              onChange={(event) => setForm({ ...form, currency: event.target.value.toUpperCase() })}
              className={inputClass}
              maxLength={3}
            />
          </AdminField>
          <AdminField label="COD label">
            <input
              value={form.codLabel}
              onChange={(event) => setForm({ ...form, codLabel: event.target.value })}
              className={inputClass}
            />
          </AdminField>
          <AdminField label="Minimum order" hint="0 = no minimum.">
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.minOrder}
              onChange={(event) => setForm({ ...form, minOrder: Number(event.target.value) })}
              className={inputClass}
            />
          </AdminField>
          <AdminField label="Delivery time">
            <input
              value={form.deliveryTime}
              onChange={(event) => setForm({ ...form, deliveryTime: event.target.value })}
              className={inputClass}
            />
          </AdminField>
        </div>
        <AdminField
          label="Delivery zones"
          hint="One per line: City|fee|free threshold. Empty = flat rate for every city."
        >
          <textarea
            value={zonesText}
            onChange={(event) => setZones(event.target.value)}
            rows={4}
            className={textareaClass}
            placeholder={"Casablanca|30|500\nRabat|40|500"}
          />
        </AdminField>
        <Footer {...{ message, tone, pending }} />
      </form>
    </AdminCard>
  );
}

function WhatsAppCard({ initial }: { initial: StoreWhatsApp }) {
  const [form, setForm] = useState(initial);
  const { save, message, tone, pending } = useSaveSetting();
  return (
    <AdminCard
      title="WhatsApp orders"
      description="Customer-facing WhatsApp button and the number that receives new-order alerts."
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void save("store_whatsapp", form);
        }}
        className="space-y-4"
      >
        <label className="flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={form.enabled}
            onChange={(event) => setForm({ ...form, enabled: event.target.checked })}
          />
          Show the WhatsApp order button
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <AdminField label="Shop WhatsApp number" hint="International digits, e.g. 2126…">
            <input
              value={form.number}
              onChange={(event) => setForm({ ...form, number: event.target.value })}
              className={inputClass}
            />
          </AdminField>
          <AdminField
            label="Owner alert number"
            hint="Used by the Meta Cloud API for new-order alerts."
          >
            <input
              value={form.ownerNumber}
              onChange={(event) => setForm({ ...form, ownerNumber: event.target.value })}
              className={inputClass}
            />
          </AdminField>
          <AdminField label="Button label">
            <input
              value={form.buttonLabel}
              onChange={(event) => setForm({ ...form, buttonLabel: event.target.value })}
              className={inputClass}
            />
          </AdminField>
        </div>
        <AdminField label="Opening message">
          <textarea
            value={form.orderMessage}
            onChange={(event) => setForm({ ...form, orderMessage: event.target.value })}
            rows={3}
            className={textareaClass}
          />
        </AdminField>
        <AdminNote>
          New-order alerts need `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` and
          `WHATSAPP_OWNER_NUMBER` in `.env`. Without them the order is still stored.
        </AdminNote>
        <Footer {...{ message, tone, pending }} />
      </form>
    </AdminCard>
  );
}

function LocaleCard({ initial }: { initial: StoreLocale }) {
  const [form, setForm] = useState(initial);
  const { save, message, tone, pending } = useSaveSetting();
  return (
    <AdminCard
      title="Language"
      description="Storefront language. Content pages and products stay editable in either language."
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void save("store_locale", form);
        }}
        className="space-y-4"
      >
        <AdminField label="Storefront language">
          <select
            value={form.language}
            onChange={(event) =>
              setForm({ ...form, language: event.target.value as StoreLocale["language"] })
            }
            className={inputClass}
          >
            <option value="en">English</option>
            <option value="fr">Français</option>
          </select>
        </AdminField>
        <Footer {...{ message, tone, pending }} />
      </form>
    </AdminCard>
  );
}

function ReviewsCard({ initial }: { initial: StoreReviews }) {
  const [form, setForm] = useState(initial);
  const { save, message, tone, pending } = useSaveSetting();
  return (
    <AdminCard title="Reviews" description="Control whether new reviews wait for approval.">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void save("store_reviews", form);
        }}
        className="space-y-4"
      >
        <label className="flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={form.requireApproval}
            onChange={(event) => setForm({ requireApproval: event.target.checked })}
          />{" "}
          Require admin approval before publishing
        </label>
        <Footer {...{ message, tone, pending }} />
      </form>
    </AdminCard>
  );
}

function PopupCard({ initial }: { initial: StorePopup }) {
  const [form, setForm] = useState(initial);
  const { save, message, tone, pending } = useSaveSetting();
  return (
    <AdminCard title="Promo popup" description="Optional welcome popup on the storefront.">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void save("store_popup", form);
        }}
        className="space-y-4"
      >
        <label className="flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={form.enabled}
            onChange={(event) => setForm({ ...form, enabled: event.target.checked })}
          />{" "}
          Show the popup
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <AdminField label="Title">
            <input
              value={form.title}
              onChange={(event) => setForm({ ...form, title: event.target.value })}
              className={inputClass}
            />
          </AdminField>
          <AdminField label="Code">
            <input
              value={form.code}
              onChange={(event) => setForm({ ...form, code: event.target.value.toUpperCase() })}
              className={inputClass}
            />
          </AdminField>
          <AdminField label="Body">
            <textarea
              value={form.body}
              onChange={(event) => setForm({ ...form, body: event.target.value })}
              className={textareaClass}
              rows={3}
            />
          </AdminField>
          <AdminField label="Delay (seconds)">
            <input
              type="number"
              min="0"
              value={form.delaySeconds}
              onChange={(event) => setForm({ ...form, delaySeconds: Number(event.target.value) })}
              className={inputClass}
            />
          </AdminField>
        </div>
        <Footer {...{ message, tone, pending }} />
      </form>
    </AdminCard>
  );
}

function MegamenuCard({ initial }: { initial: StoreMegamenu }) {
  const [form, setForm] = useState(initial);
  const { save, message, tone, pending } = useSaveSetting();
  return (
    <AdminCard
      title="Announcement & navigation"
      description="Controls the announcement bar and the full navigation."
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void save("store_megamenu", form, (value) => setForm(value as StoreMegamenu));
        }}
        className="space-y-4"
      >
        <label className="flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={form.enabled}
            onChange={(event) => setForm({ ...form, enabled: event.target.checked })}
          />{" "}
          Show the announcement bar and full navigation
        </label>
        <AdminNote tone="muted">
          When this is off the store keeps its logo, the catalog and the contact page, so it is
          never left without a way to reach the shop.
        </AdminNote>
        <Footer {...{ message, tone, pending }} />
      </form>
    </AdminCard>
  );
}

function linkListFromJson(text: string, label: string): Array<{ label: string; href: string }> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error(`${label} is not valid JSON. Nothing was saved.`);
  }
  if (!Array.isArray(parsed)) {
    throw new Error(`${label} must be a JSON array of { "label", "href" } objects.`);
  }
  return parsed.map((item, index) => {
    const entry = (item ?? {}) as Record<string, unknown>;
    const entryLabel = typeof entry["label"] === "string" ? entry["label"].trim() : "";
    const href = typeof entry["href"] === "string" ? entry["href"].trim() : "";
    if (!entryLabel || !href) {
      throw new Error(`${label} item ${index + 1} needs both a label and a link.`);
    }
    return { label: entryLabel, href };
  });
}

function FooterCard({ initial }: { initial: StoreFooter }) {
  const [socials, setSocials] = useState(JSON.stringify(initial.socials, null, 2));
  const [links, setLinks] = useState(JSON.stringify(initial.companyLinks, null, 2));
  const [note, setNote] = useState(initial.note);
  const [error, setError] = useState("");
  const { save, message, tone, pending } = useSaveSetting();

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    try {
      const socialList = linkListFromJson(socials, "Social links");
      const companyList = linkListFromJson(links, "Company links");
      void save(
        "store_footer",
        { socials: socialList, companyLinks: companyList, note },
        (value) => {
          const saved = value as StoreFooter;
          setSocials(JSON.stringify(saved.socials, null, 2));
          setLinks(JSON.stringify(saved.companyLinks, null, 2));
          setNote(saved.note);
        },
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "That JSON is not valid.");
    }
  }

  return (
    <AdminCard
      title="Footer"
      description="Social icons and company links as JSON arrays. Icon labels also become the accessible names."
    >
      <form onSubmit={submit} className="space-y-4">
        <AdminField label="Social links (JSON)">
          <textarea
            value={socials}
            onChange={(event) => setSocials(event.target.value)}
            className={`${textareaClass} font-mono text-[11px]`}
            rows={4}
          />
        </AdminField>
        <AdminField label="Company links (JSON)">
          <textarea
            value={links}
            onChange={(event) => setLinks(event.target.value)}
            className={`${textareaClass} font-mono text-[11px]`}
            rows={4}
          />
        </AdminField>
        <AdminField label="Footer note">
          <input
            value={note}
            onChange={(event) => setNote(event.target.value)}
            className={inputClass}
          />
        </AdminField>
        {error && <AdminNote tone="error">{error}</AdminNote>}
        <Footer {...{ message, tone, pending }} />
      </form>
    </AdminCard>
  );
}
