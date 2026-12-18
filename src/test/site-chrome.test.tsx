import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader, announcementParts } from "@/components/site/site-header";
import { CartProvider } from "@/lib/cart";
import { LocaleProvider } from "@/lib/locale";
import { defaultStoreSettings, type StoreSettings } from "@/lib/store-settings";

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    to,
    search: _search,
    params: _params,
    hash: _hash,
    ...rest
  }: {
    children: ReactNode;
    to?: string;
    search?: unknown;
    params?: unknown;
    hash?: string;
    [key: string]: unknown;
  }) => (
    <a href={typeof to === "string" ? to : "/"} {...rest}>
      {children}
    </a>
  ),
  useNavigate: () => () => Promise.resolve(),
  useRouterState: ({ select }: { select?: (state: { location: { href: string } }) => unknown }) => {
    const state = { location: { href: "/" } };
    return select ? select(state) : state;
  },
}));

// The header reads the category list through react-query; categories are not
// what this suite asserts, so the query resolves an empty list.
vi.mock("@/lib/api", () => ({
  listCategoriesFn: () => Promise.resolve([]),
}));

vi.mock("@/lib/admin-api", () => ({
  demoStateFn: () => Promise.resolve({ enabled: false, demo: false }),
  startDemoFn: vi.fn(),
}));

/**
 * The header ignores hover on the clicked item for a cooldown after navigation
 * so the remounted header can't reopen its panel under a stationary pointer.
 */
function clearHoverGuard(element: Element) {
  const spy = vi.spyOn(Date, "now").mockReturnValue(Date.now() + 1000);
  fireEvent.mouseLeave(element);
  spy.mockRestore();
}

function settings(overrides: {
  branding?: Partial<StoreSettings["store_branding"]>;
  footer?: Partial<StoreSettings["store_footer"]>;
  nav?: boolean;
}): StoreSettings {
  return {
    ...defaultStoreSettings,
    store_branding: { ...defaultStoreSettings.store_branding, ...overrides.branding },
    store_footer: { ...defaultStoreSettings.store_footer, ...overrides.footer },
    store_megamenu: { ...defaultStoreSettings.store_megamenu, enabled: overrides.nav ?? true },
  };
}

function renderHeader(value: StoreSettings) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <LocaleProvider language="en">
        <CartProvider>
          <SiteHeader settings={value} />
        </CartProvider>
      </LocaleProvider>
    </QueryClientProvider>,
  );
}

describe("announcementParts", () => {
  it("keeps a slash-less sentence in full", () => {
    expect(
      announcementParts(settings({ branding: { announcement: "Free returns" } }).store_branding),
    ).toEqual({ left: "Free returns", right: "" });
  });

  it("supports an explicit right slot", () => {
    const value = settings({
      branding: { announcement: "Left", announcementRight: "Right" },
    }).store_branding;
    expect(announcementParts(value)).toEqual({ left: "Left", right: "Right" });
  });

  it("still understands the legacy slash separator", () => {
    const value = settings({ branding: { announcement: "Left / Right" } }).store_branding;
    expect(announcementParts(value)).toEqual({ left: "Left", right: "Right" });
  });
});

describe("storefront chrome reads the admin settings", () => {
  it("renders the logo text as the wordmark", () => {
    renderHeader(settings({ branding: { name: "Store", logoText: "PETPALS" } }));

    expect(screen.getAllByText("PETPALS").length).toBeGreaterThan(0);
  });

  it("falls back to the store name when the logo text is blank", () => {
    renderHeader(settings({ branding: { name: "Fallback Store", logoText: "  " } }));

    expect(screen.getAllByText("Fallback Store").length).toBeGreaterThan(0);
  });

  it("renders the logo image with the store name as alt text", () => {
    renderHeader(
      settings({ branding: { name: "Image Store", logoText: "IGNORED", logoUrl: "/logo.svg" } }),
    );

    expect(screen.getByAltText("Image Store")).toHaveAttribute("src", "/logo.svg");
  });

  it("renders a slash-less announcement in full", () => {
    renderHeader(settings({ branding: { announcement: "Free delivery over 500 MAD" } }));

    expect(screen.getByText("Free delivery over 500 MAD")).toBeInTheDocument();
  });

  it("hides the announcement when navigation is off", () => {
    renderHeader(settings({ nav: false, branding: { announcement: "BIG SALE" } }));

    expect(screen.queryByText("BIG SALE")).not.toBeInTheDocument();
  });

  it("applies the admin announcement colours to the announcement bar", () => {
    renderHeader({
      ...defaultStoreSettings,
      store_branding: {
        ...defaultStoreSettings.store_branding,
        announcement: "BIG SALE",
        announcementRight: "",
      },
      store_header: {
        ...defaultStoreSettings.store_header,
        announcementBackground: "#111111",
        announcementText: "#eeeeee",
      },
    });

    const bar = screen.getByText("BIG SALE").closest('div[class*="min-h-8"]');
    const style = bar?.getAttribute("style") ?? "";
    expect(style).toContain("--paw-announcement-bg");
    expect(style).toContain("#111111");
    expect(style).toContain("--paw-announcement-text");
    expect(style).toContain("#eeeeee");
  });

  it("renders footer social links with accessible names", () => {
    render(
      <LocaleProvider language="en">
        <SiteFooter
          settings={settings({
            footer: {
              socials: [
                { label: "Instagram", href: "https://instagram.com/shop" },
                { label: "Facebook", href: "https://facebook.com/shop" },
              ],
            },
          })}
        />
      </LocaleProvider>,
    );

    expect(screen.getByLabelText("Instagram")).toHaveAttribute(
      "href",
      "https://instagram.com/shop",
    );
    expect(screen.getByLabelText("Facebook")).toHaveAttribute("href", "https://facebook.com/shop");
  });
});

describe("admin-built mega menu", () => {
  function menuSettings(): StoreSettings {
    return {
      ...defaultStoreSettings,
      store_megamenu: {
        enabled: true,
        panelWidth: "full",
        items: [
          {
            id: "shop",
            label: "Shop",
            href: "/shop",
            columns: [
              {
                title: "Collections",
                links: [{ label: "Dogs", href: "/shop?category=dogs" }],
              },
            ],
            featured: [{ label: "New arrivals", href: "/shop", image: "/products/dog.jpg" }],
          },
          { id: "contact", label: "Contact", href: "/pages/contact", columns: [], featured: [] },
        ],
      },
    };
  }

  it("opens the panel with its columns and featured card on hover", () => {
    renderHeader(menuSettings());

    expect(screen.queryByText("Collections")).not.toBeInTheDocument();
    const link = screen.getAllByText("Shop")[0]!;
    fireEvent.mouseEnter(link.parentElement!);

    expect(screen.getByText("Collections")).toBeInTheDocument();
    expect(screen.getByText("New arrivals")).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Shop menu" })).toBeInTheDocument();
  });

  it("keeps the panel closed for an item without columns", () => {
    renderHeader(menuSettings());

    const contact = screen.getAllByText("Contact")[0]!;
    fireEvent.mouseEnter(contact.parentElement!);

    expect(screen.queryByRole("group", { name: "Contact menu" })).not.toBeInTheDocument();
  });

  it("closes the panel when its top-level link is clicked", () => {
    renderHeader(menuSettings());
    const link = screen.getAllByText("Shop")[0]!;
    fireEvent.mouseEnter(link.parentElement!);
    expect(screen.getByRole("group", { name: "Shop menu" })).toBeInTheDocument();

    fireEvent.click(link);

    expect(screen.queryByRole("group", { name: "Shop menu" })).not.toBeInTheDocument();
    clearHoverGuard(link.parentElement!);
  });

  it("stays closed when the destination header mounts under the pointer", () => {
    const first = renderHeader(menuSettings());
    const link = screen.getAllByText("Shop")[0]!;
    fireEvent.mouseEnter(link.parentElement!);
    expect(screen.getByRole("group", { name: "Shop menu" })).toBeInTheDocument();
    fireEvent.click(link);
    first.unmount();

    renderHeader(menuSettings());
    const remounted = screen.getAllByText("Shop")[0]!;
    fireEvent.mouseEnter(remounted.parentElement!);
    expect(screen.queryByRole("group", { name: "Shop menu" })).not.toBeInTheDocument();
    clearHoverGuard(remounted.parentElement!);
  });

  it("closes the panel on an outside press", () => {
    renderHeader(menuSettings());
    const link = screen.getAllByText("Shop")[0]!;
    fireEvent.mouseEnter(link.parentElement!);
    expect(screen.getByRole("group", { name: "Shop menu" })).toBeInTheDocument();

    fireEvent.mouseDown(document.body);

    expect(screen.queryByRole("group", { name: "Shop menu" })).not.toBeInTheDocument();
    clearHoverGuard(link.parentElement!);
  });

  it("falls back to Shop all and the pages when the admin menu is empty", () => {
    renderHeader(settings({}));

    expect(screen.getAllByText("Shop all").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Contact").length).toBeGreaterThan(0);
  });
});
