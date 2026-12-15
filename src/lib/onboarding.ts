export const ONBOARDING_KEY = "pace_onboarded";
export const ONBOARDING_RESTART_EVENT = "pace:onboarding-restart";

export type TourStep = {
  id: string;
  title: string;
  body: string;
  href: string | null;
  target: string | null;
  /** Renders a form inside the card instead of just text. */
  panel?: "license";
};

export const TOUR_STEPS: TourStep[] = [
  {
    id: "welcome",
    title: "WELCOME TO YOUR STORE.",
    body: "This is the admin. Five quick stops: the dashboard, page controls, products, settings and setup. The storefront stays live the whole time.",
    href: null,
    target: null,
  },
  {
    id: "dashboard",
    title: "DASHBOARD",
    body: "Revenue, orders, customers, low stock and the latest orders at a glance.",
    href: "/admin",
    target: '[data-tour="admin-dashboard"]',
  },
  {
    id: "page-controls",
    title: "PAGE CONTROLS",
    body: "The homepage is built from these sections. Add, edit, hide or reorder them and the store updates immediately.",
    href: "/admin/page-controls",
    target: '[data-tour="page-controls"]',
  },
  {
    id: "products",
    title: "PRODUCTS",
    body: "Your catalog. The prices, stock and copy here are exactly what the storefront and checkout use.",
    href: "/admin/products",
    target: '[data-tour="products"]',
  },
  {
    id: "settings",
    title: "SETTINGS",
    body: "Branding, contact details, shipping, reviews, the promo popup and footer all live here.",
    href: "/admin/settings",
    target: '[data-tour="settings"]',
  },
  {
    id: "setup",
    title: "SETUP",
    body: "Connect your own database, change the owner credentials and work the launch checklist. You can restart this tour from here.",
    href: "/admin/setup",
    target: '[data-tour="setup"]',
  },
  {
    id: "done",
    title: "THAT'S THE TOUR.",
    body: "The storefront is always public; admin changes are live. Everything else lives in the sidebar.",
    href: null,
    target: null,
  },
  {
    id: "activate",
    title: "UNLOCK EDITING.",
    body: "This install is not activated yet, so it is running as a read-only demo: you can open every screen, but nothing can be saved. Paste the activation key for this domain to turn editing on.",
    href: null,
    target: null,
    panel: "license",
  },
];

export function tourSteps(input: { demo: boolean; writeAllowed: boolean }): TourStep[] {
  if (input.demo || !input.writeAllowed) return TOUR_STEPS;
  return TOUR_STEPS.filter((step) => step.panel !== "license");
}

export function isOnboarded(): boolean {
  try {
    return localStorage.getItem(ONBOARDING_KEY) === "1";
  } catch {
    return true;
  }
}

export function markOnboarded(): void {
  try {
    localStorage.setItem(ONBOARDING_KEY, "1");
  } catch {
    // Tour state is a nicety; storage can be unavailable.
  }
}

export function restartOnboarding(): void {
  try {
    localStorage.removeItem(ONBOARDING_KEY);
  } catch {
    // ignore
  }
  if (typeof window !== "undefined") window.dispatchEvent(new Event(ONBOARDING_RESTART_EVENT));
}
