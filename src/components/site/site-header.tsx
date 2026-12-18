import type { CSSProperties, MouseEventHandler, ReactNode } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  ChevronDown,
  Heart,
  LayoutDashboard,
  Menu,
  Search,
  ShoppingBag,
  User,
  X,
} from "lucide-react";

import { WhatsAppFloat } from "@/components/site/whatsapp-order";
import { DemoButton } from "@/components/site/demo-button";
import { Button } from "@/components/ui/button";
import { listCategoriesFn } from "@/lib/api";
import { useCart } from "@/lib/cart";
import { headerCssVars, headerNavItems, type NavItem } from "@/lib/header";
import { useT } from "@/lib/locale";
import { defaultStoreSettings, type StoreSettings } from "@/lib/store-settings";

/**
 * The announcement bar has two slots. `announcementRight` wins when set; older
 * rows only have `announcement`, which used to be split on "/". A slash-less
 * string is shown in full rather than being silently truncated.
 */
export function announcementParts(branding: StoreSettings["store_branding"]): {
  left: string;
  right: string;
} {
  if (branding.announcementRight?.trim()) {
    return { left: branding.announcement, right: branding.announcementRight };
  }
  const [first, ...rest] = branding.announcement.split("/");
  if (rest.length > 0) {
    return { left: first?.trim() ?? "", right: rest.join("/").trim() };
  }
  return { left: branding.announcement, right: "" };
}

function parseHref(href: string): { path: string; search: Record<string, string> } | null {
  if (!href.startsWith("/")) return null;
  const [rawPath, query = ""] = href.split("#")[0]!.split("?");
  const path = rawPath || "/";
  const search: Record<string, string> = {};
  for (const [key, value] of new URLSearchParams(query)) search[key] = value;
  return { path, search };
}

/** Routes this app owns go through the router; anything else is a plain anchor. */
function NavAnchor({
  href,
  className,
  onClick,
  activeProps,
  children,
}: {
  href: string;
  className?: string;
  onClick?: MouseEventHandler<HTMLElement> | undefined;
  activeProps?: { className: string };
  children: ReactNode;
}) {
  const parsed = parseHref(href);

  if (!parsed) {
    return (
      <a href={href} className={className} onClick={onClick}>
        {children}
      </a>
    );
  }

  const active = activeProps ?? {};

  if (parsed.path === "/") {
    return (
      <Link
        to="/"
        className={className}
        onClick={onClick}
        activeOptions={{ exact: true }}
        {...active}
      >
        {children}
      </Link>
    );
  }

  if (parsed.path === "/shop") {
    return (
      <Link
        to="/shop"
        search={
          parsed.search as {
            q?: string;
            category?: string;
            colors?: string;
            price?: string;
            sort?: string;
          }
        }
        className={className}
        onClick={onClick}
        {...active}
      >
        {children}
      </Link>
    );
  }

  if (parsed.path.startsWith("/products/")) {
    return (
      <Link
        to="/products/$productId"
        params={{ productId: parsed.path.slice("/products/".length) }}
        className={className}
        onClick={onClick}
        {...active}
      >
        {children}
      </Link>
    );
  }

  if (parsed.path.startsWith("/pages/")) {
    return (
      <Link
        to="/pages/$pageKey"
        params={{ pageKey: parsed.path.slice("/pages/".length) }}
        className={className}
        onClick={onClick}
        {...active}
      >
        {children}
      </Link>
    );
  }

  return (
    <a href={href} className={className} onClick={onClick}>
      {children}
    </a>
  );
}

/**
 * Keep a clicked top-level item closed through the click cooldown and the
 * destination header's mount guard: the router remounts the header under the
 * pointer and browsers fire fresh hover/focus events there.
 */
const CLICK_HOVER_COOLDOWN_MS = 600;
const MOUNT_HOVER_GUARD_MS = 250;
let suppressHover: { id: string; at: number } | null = null;

function hoverIsSuppressed(id: string, mountedAt: number): boolean {
  if (!suppressHover || suppressHover.id !== id) return false;
  const now = Date.now();
  if (
    now - suppressHover.at >= CLICK_HOVER_COOLDOWN_MS &&
    now - mountedAt >= MOUNT_HOVER_GUARD_MS
  ) {
    suppressHover = null;
    return false;
  }
  return true;
}

export function SiteHeader({
  settings,
  user,
}: {
  settings: StoreSettings;
  user?: { name: string | null; email: string; role?: string } | null;
}) {
  const { bagCount, setBagOpen } = useCart();
  const { t } = useT();
  const branding = settings.store_branding;
  const header = settings.store_header ?? defaultStoreSettings.store_header;
  const isStaff = user?.role === "admin" || user?.role === "moderator";
  const navEnabled = settings.store_megamenu?.enabled ?? true;
  const panelWidth = settings.store_megamenu?.panelWidth ?? "fit";
  const { left, right } = announcementParts(branding);
  const wordmark = branding.logoText.trim() || branding.name;
  const logoSrc = branding.logoUrl?.trim() ?? "";
  const style = headerCssVars(header, settings.store_theme) as CSSProperties;
  const [openItem, setOpenItem] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const closeTimer = useRef<number | null>(null);
  const menuRef = useRef<HTMLElement>(null);
  const mountedAtRef = useRef(Date.now());
  const locationHref = useRouterState({ select: (state) => state.location.href });

  const { data: categories = [] } = useQuery({
    queryKey: ["header-categories"],
    queryFn: () => listCategoriesFn(),
    staleTime: 60_000,
  });

  const items = useMemo(() => headerNavItems(settings, categories), [settings, categories]);
  const openItemData = items.find((item) => item.id === openItem) ?? null;

  function openMenu(id: string) {
    if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
    closeTimer.current = null;
    setOpenItem(id);
  }

  /**
   * A short delay instead of CSS-only hover: the pointer can leave the label,
   * cross the gap and reach the panel before the menu closes.
   */
  function scheduleClose() {
    if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => {
      closeTimer.current = null;
      setOpenItem(null);
    }, 250);
  }

  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setOpenItem(null);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  useEffect(() => {
    setOpenItem(null);
  }, [locationHref]);

  useEffect(
    () => () => {
      if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
    },
    [],
  );

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    const onPointer = (event: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMobileOpen(false);
      }
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [mobileOpen]);

  useEffect(() => {
    const query = window.matchMedia("(min-width: 1024px)");
    const onChange = (event: MediaQueryListEvent) => {
      if (event.matches) setMobileOpen(false);
    };
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  function navLink(item: NavItem, withPanel: boolean, onNavigate?: () => void) {
    return (
      <NavAnchor
        href={item.href}
        onClick={onNavigate}
        className="text-xs font-semibold transition-colors hover:[color:var(--paw-nav-active,var(--hot-pink))]"
        activeProps={{
          className: "text-xs font-semibold [color:var(--paw-nav-active,var(--hot-pink))]",
        }}
      >
        {item.label}
        {withPanel ? <ChevronDown className="ml-1 inline size-3" aria-hidden="true" /> : null}
      </NavAnchor>
    );
  }

  function mobileNav() {
    if (!mobileOpen) return null;
    return (
      <nav
        id="paw-mobile-nav"
        aria-label="Collections, mobile"
        className="max-h-[calc(100vh-68px)] overflow-y-auto overscroll-contain border-t border-border px-5 py-2 lg:hidden"
        style={{
          background: "var(--paw-header-bg, var(--background))",
          color: "var(--paw-nav-color, var(--foreground))",
        }}
        onClick={(event) => {
          if ((event.target as HTMLElement).closest("a")) setMobileOpen(false);
        }}
      >
        <div className="mx-auto flex max-w-[1600px] flex-col">
          {items.map((item) => {
            const hasPanel = item.columns.length > 0 || item.featured.length > 0;
            if (!hasPanel) {
              return (
                <div key={item.id} className="flex flex-col">
                  {navLink(item, false, () => setMobileOpen(false))}
                </div>
              );
            }
            return (
              <details key={item.id} className="border-b border-border">
                <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 text-xs font-semibold uppercase tracking-[0.08em]">
                  <span>{item.label}</span>
                  <ChevronDown className="size-4 shrink-0" aria-hidden="true" />
                </summary>
                <div className="flex flex-col gap-2 pb-3 pl-3">
                  <NavAnchor href={item.href} className="text-xs font-semibold">
                    Shop all {item.label}
                  </NavAnchor>
                  {item.columns.map((column) => (
                    <div key={column.title} className="flex flex-col gap-1.5">
                      <p className="text-[10px] font-bold uppercase tracking-[0.16em] opacity-60">
                        {column.title}
                      </p>
                      {column.links.map((link) => (
                        <NavAnchor
                          key={`${link.label}-${link.href}`}
                          href={link.href}
                          className="text-xs font-semibold"
                        >
                          {link.label}
                        </NavAnchor>
                      ))}
                    </div>
                  ))}
                  {item.featured.map((feature) => (
                    <NavAnchor
                      key={`${feature.label}-${feature.href}`}
                      href={feature.href}
                      className="text-xs font-semibold"
                    >
                      {feature.label}
                    </NavAnchor>
                  ))}
                </div>
              </details>
            );
          })}
          <div className="flex flex-wrap gap-4 pt-3">
            <NavAnchor
              href="/shop"
              className="inline-flex items-center gap-1.5 text-xs font-semibold"
            >
              <Search className="size-4" aria-hidden="true" /> Search
            </NavAnchor>
            <NavAnchor
              href="/account"
              className="inline-flex items-center gap-1.5 text-xs font-semibold"
            >
              <User className="size-4" aria-hidden="true" /> Account
            </NavAnchor>
            <NavAnchor
              href="/account"
              className="inline-flex items-center gap-1.5 text-xs font-semibold"
            >
              <Heart className="size-4" aria-hidden="true" /> Saved
            </NavAnchor>
            {isStaff && (
              <NavAnchor
                href="/admin"
                className="inline-flex items-center gap-1.5 text-xs font-semibold"
              >
                <LayoutDashboard className="size-4" aria-hidden="true" /> Admin
              </NavAnchor>
            )}
          </div>
        </div>
      </nav>
    );
  }

  return (
    <>
      {navEnabled && (left.trim() || right.trim()) && (
        <div
          className="flex min-h-8 items-center justify-center px-4 py-2 text-center text-[10px] font-bold uppercase tracking-[0.16em]"
          style={{
            ...style,
            background: "var(--paw-announcement-bg, var(--foreground))",
            color: "var(--paw-announcement-text, var(--background))",
          }}
        >
          <span>
            {left}
            {right ? (
              <>
                <span className="mx-2 text-hot-pink">/</span>
                {right}
              </>
            ) : null}
          </span>
        </div>
      )}

      <header
        ref={menuRef}
        className={`${header.sticky ? "sticky top-0" : "relative"} z-30 border-b border-border backdrop-blur-md`}
        style={{
          ...style,
          background: "var(--paw-header-bg, var(--background))",
          color: "var(--paw-nav-color, var(--foreground))",
        }}
      >
        <div className="relative mx-auto flex h-[68px] max-w-[1600px] items-center justify-between gap-2 px-4 sm:px-8 lg:px-14">
          <div className="flex min-w-0 items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-9 shrink-0 lg:hidden"
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileOpen}
              aria-controls="paw-mobile-nav"
              onClick={() => setMobileOpen((value) => !value)}
            >
              {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
            </Button>
            <Link
              to="/"
              aria-label={`${branding.name} home`}
              className="min-w-0 truncate whitespace-nowrap font-display text-xl font-extrabold leading-none tracking-[0.02em] sm:text-[28px]"
              style={{ color: "var(--paw-logo-color, inherit)" }}
            >
              {logoSrc ? (
                <img
                  src={logoSrc}
                  alt={branding.name}
                  className="h-8 w-auto"
                  width={180}
                  height={32}
                  style={header.logoSize ? { height: `${header.logoSize}px` } : {}}
                  decoding="async"
                />
              ) : (
                <>
                  {wordmark}
                  <span className="text-hot-pink">.</span>
                </>
              )}
            </Link>
          </div>

          <nav
            aria-label="Collections"
            className="hidden items-center gap-7 lg:flex"
            style={{
              fontFamily: "var(--paw-nav-font, inherit)",
              fontSize: "var(--paw-nav-size, 0.75rem)",
              letterSpacing: "var(--paw-nav-tracking, normal)",
              textTransform: header.navUppercase ? "uppercase" : undefined,
            }}
          >
            {items.map((item) => {
              const hasPanel = item.columns.length > 0 || item.featured.length > 0;
              if (!hasPanel) return <span key={item.id}>{navLink(item, false)}</span>;
              return (
                <div
                  key={item.id}
                  className="flex items-center"
                  onMouseEnter={() => {
                    if (!hoverIsSuppressed(item.id, mountedAtRef.current)) openMenu(item.id);
                  }}
                  onMouseLeave={() => {
                    if (
                      suppressHover?.id === item.id &&
                      Date.now() - suppressHover.at >= CLICK_HOVER_COOLDOWN_MS
                    ) {
                      suppressHover = null;
                    }
                    scheduleClose();
                  }}
                  onFocus={() => {
                    if (!hoverIsSuppressed(item.id, mountedAtRef.current)) openMenu(item.id);
                  }}
                  onBlur={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                      scheduleClose();
                    }
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") {
                      setOpenItem(null);
                      (event.target as HTMLElement).blur();
                    }
                  }}
                >
                  {navLink(item, true, () => {
                    suppressHover = { id: item.id, at: Date.now() };
                    setOpenItem(null);
                  })}
                </div>
              );
            })}
          </nav>

          <div
            className="flex shrink-0 items-center gap-0.5 sm:gap-2 [&_svg]:size-[var(--paw-icon-size,19px)]"
            style={{ color: "var(--paw-icon-color, inherit)" }}
          >
            {isStaff && (
              <Button
                asChild
                variant="outline"
                size="sm"
                className="hidden h-8 rounded-none px-2 text-[9px] font-bold uppercase tracking-[0.08em] sm:inline-flex"
              >
                <Link to="/admin" aria-label="Open the store admin">
                  <LayoutDashboard className="size-3.5" />
                  <span className="hidden sm:inline">Admin</span>
                </Link>
              </Button>
            )}
            <DemoButton isStaff={isStaff} />
            <Button
              asChild
              variant="ghost"
              size="icon"
              aria-label="Search the collection"
              className="hidden sm:inline-flex"
            >
              <Link to="/shop">
                <Search />
              </Link>
            </Button>
            <Button
              asChild
              variant="ghost"
              size="icon"
              aria-label={user ? `Account, ${user.email}` : "Sign in"}
              className="hidden sm:inline-flex"
            >
              <Link to="/account">
                <User />
              </Link>
            </Button>
            <Button
              asChild
              variant="ghost"
              size="icon"
              aria-label="Saved pieces"
              className="hidden sm:inline-flex"
            >
              <Link to="/account">
                <Heart />
              </Link>
            </Button>
            <Button
              variant="ghost"
              onClick={() => setBagOpen(true)}
              aria-label={`Shopping bag, ${bagCount} items`}
              className="relative flex h-10 items-center gap-1 px-1.5 sm:gap-2 sm:px-2"
            >
              <ShoppingBag />
              <span className="hidden text-xs sm:inline">{t("header.cart")}</span>
              <span className="flex size-5 items-center justify-center rounded-full bg-hot-pink text-[10px] font-bold text-foreground">
                {bagCount}
              </span>
            </Button>
          </div>

          {openItemData && (
            <div
              className="absolute inset-x-5 top-full z-40 hidden border border-border border-t-0 bg-[var(--paw-panel-bg,#fff)] text-[var(--paw-panel-text,var(--foreground))] shadow-xl lg:block lg:inset-x-14"
              role="group"
              aria-label={`${openItemData.label} menu`}
              onMouseEnter={() => openMenu(openItemData.id)}
              onMouseLeave={scheduleClose}
              onFocus={() => openMenu(openItemData.id)}
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                  scheduleClose();
                }
              }}
            >
              <div
                className={`flex flex-wrap gap-8 p-6 ${
                  panelWidth === "fit" ? "w-fit max-w-full" : "w-full justify-between"
                }`}
              >
                {openItemData.columns.map((column) => (
                  <div key={column.title} className="min-w-[150px]">
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] opacity-60">
                      {column.title}
                    </p>
                    <div className="mt-2 space-y-1">
                      {column.links.map((link) => (
                        <NavAnchor
                          key={`${link.label}-${link.href}`}
                          href={link.href}
                          onClick={() => setOpenItem(null)}
                          className="block text-sm font-semibold transition-colors hover:text-hot-pink"
                        >
                          {link.label}
                        </NavAnchor>
                      ))}
                    </div>
                  </div>
                ))}

                {openItemData.featured.length > 0 ? (
                  <div className="flex flex-wrap gap-4">
                    {openItemData.featured.map((feature) => (
                      <NavAnchor
                        key={`${feature.label}-${feature.href}`}
                        href={feature.href}
                        onClick={() => setOpenItem(null)}
                        className="group block w-[180px]"
                      >
                        {feature.image ? (
                          <img
                            src={feature.image}
                            alt=""
                            loading="lazy"
                            decoding="async"
                            className="h-[110px] w-full object-cover"
                          />
                        ) : (
                          <span
                            className="block h-[110px] w-full bg-secondary"
                            aria-hidden="true"
                          />
                        )}
                        <span className="mt-2 block text-sm font-semibold">{feature.label}</span>
                        <span className="mt-1 flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.12em] text-hot-pink">
                          Shop now <ArrowRight className="size-3" aria-hidden="true" />
                        </span>
                      </NavAnchor>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          )}
        </div>

        {mobileNav()}
      </header>
      <WhatsAppFloat settings={settings.store_whatsapp} />
    </>
  );
}
