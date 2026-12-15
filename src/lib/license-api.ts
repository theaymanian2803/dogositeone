import { createServerFn } from "@tanstack/react-start";

import { getLicenseStatus } from "@/server/license";

/**
 * Public license view for the storefront banner.
 *
 * Carries no secrets: no key, no grant, no public key. Only enough for a visitor
 * to understand whether this shop is a demo and what unlocks editing.
 */
export type LicenseView = {
  enabled: boolean;
  licensed: boolean;
  writeAllowed: boolean;
  state: "disabled" | "active" | "grace" | "expired" | "missing" | "invalid" | "domain";
  daysLeft?: number;
  product: string;
  domain?: string;
  message: string;
};

export const licenseStatusFn = createServerFn({ method: "GET" }).handler(
  async (): Promise<LicenseView> => {
    const status = await getLicenseStatus();
    return {
      enabled: status.enabled,
      licensed: status.licensed,
      writeAllowed: status.writeAllowed,
      state: status.state,
      product: status.product,
      message: status.message,
      ...(typeof status.daysLeft === "number" ? { daysLeft: status.daysLeft } : {}),
      ...(status.domain ? { domain: status.domain } : {}),
    };
  },
);
