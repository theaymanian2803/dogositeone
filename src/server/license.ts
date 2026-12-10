import { compactVerify, decodeJwt, importJWK } from "jose";
import { getRequest } from "@tanstack/react-start/server";

import { AuthError } from "./auth";
import { getBaseDb } from "./db";

/**
 * License state for this deployment.
 *
 * Verification is offline: the activation server returns an EdDSA-signed grant
 * that this file verifies with a public key. The activation server is only
 * contacted when a key is first pasted, so a store that is already activated
 * keeps working even if that server is down.
 *
 * Read-only demo behaviour is tied to "licensing is configured but there is no
 * valid grant". A template install with no license variables at all stays
 * writable, so a buyer is never bricked before they finish setup.
 */

export type LicenseState =
  "disabled" | "active" | "grace" | "expired" | "missing" | "invalid" | "domain";

export type LicenseStatus = {
  enabled: boolean;
  /** A key is present and its signature and domain check out. */
  licensed: boolean;
  /** What actually governs writes: licensed, or inside the expiry grace window. */
  writeAllowed: boolean;
  state: LicenseState;
  product: string;
  domain?: string;
  mode?: string;
  reason?: string;
  /** Days of grace left when the grant has expired. */
  daysLeft?: number;
  /** One sentence the banner and the admin both show verbatim. */
  message: string;
};

export type GrantPayload = {
  key: string;
  product: string;
  domain: string;
  mode: "forever" | "managed";
  iat: number;
  exp?: number;
};

const DEFAULT_GRACE_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

function licenseConfig() {
  return {
    serverUrl: (process.env["LICENSE_SERVER_URL"] ?? "").replace(/\/$/, ""),
    publicKey: process.env["LICENSE_PUBLIC_KEY"] ?? "",
    product: process.env["LICENSE_PRODUCT"] ?? "petpals123",
    disabled: process.env["LICENSE_DISABLED"] === "1",
    graceDays: (() => {
      const raw = Number(process.env["LICENSE_GRACE_DAYS"] ?? "");
      return Number.isFinite(raw) && raw >= 0 ? raw : DEFAULT_GRACE_DAYS;
    })(),
  };
}

export function licenseEnabled(): boolean {
  const config = licenseConfig();
  return !config.disabled && Boolean(config.serverUrl && config.publicKey);
}

export function currentHost(): string {
  try {
    return normalizeHost(new URL(getRequest().url).host);
  } catch {
    return "";
  }
}

export function normalizeHost(input: string): string {
  let value = String(input ?? "")
    .trim()
    .toLowerCase();
  try {
    if (value.includes("://")) value = new URL(value).host;
  } catch {
    // treat as a bare host
  }
  return value.split("/")[0]!.replace(/:\d+$/, "").replace(/\.$/, "");
}

/**
 * Whole days of grace left after a grant expired, counting from the expiry
 * moment. A live grant is not in grace; `graceDays` 0 disables grace entirely.
 */
export function graceDaysLeft(expiresAtMs: number, nowMs: number, graceDays: number): number {
  if (graceDays <= 0) return 0;
  const elapsedDays = Math.floor(Math.max(0, nowMs - expiresAtMs) / DAY_MS);
  return Math.max(0, graceDays - elapsedDays);
}

/** The expiry moment of a grant, or null when it never expires. */
export function grantExpiry(token: string): number | null {
  try {
    const payload = decodeJwt(token) as { exp?: unknown };
    return typeof payload.exp === "number" ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

export async function verifyGrant(
  token: string,
  host: string,
  publicJwk: string,
): Promise<{
  ok: boolean;
  reason?: "domain" | "expired" | "bad_signature";
  payload?: GrantPayload;
  expiresAt?: number;
}> {
  try {
    // The signature is checked with `compactVerify` rather than `jwtVerify`:
    // an expired grant must still yield its payload so grace can be applied.
    const key = await importJWK(JSON.parse(publicJwk), "EdDSA");
    const { payload: bytes } = await compactVerify(token, key, { algorithms: ["EdDSA"] });
    const grant = JSON.parse(new TextDecoder().decode(bytes)) as GrantPayload;
    if (normalizeHost(grant.domain) !== normalizeHost(host)) return { ok: false, reason: "domain" };

    const expiresAt = typeof grant.exp === "number" ? grant.exp * 1000 : undefined;
    if (expiresAt && expiresAt < Date.now()) {
      return { ok: false, reason: "expired", payload: grant, expiresAt };
    }
    return { ok: true, payload: grant };
  } catch {
    return { ok: false, reason: "bad_signature" };
  }
}

export async function readGrant(): Promise<string | null> {
  try {
    const result = await getBaseDb().execute({
      sql: "SELECT value FROM settings WHERE key = 'license_grant'",
      args: [],
    });
    const value = result.rows[0]?.["value"];
    return value ? String(value) : null;
  } catch {
    return null;
  }
}

export async function writeGrant(token: string): Promise<void> {
  await getBaseDb().execute({
    sql: "INSERT INTO settings (key, value) VALUES ('license_grant', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    args: [token],
  });
}

export async function clearGrant(): Promise<void> {
  await getBaseDb().execute("DELETE FROM settings WHERE key = 'license_grant'");
}

const DEMO_MESSAGE = "Demo store — sample products and images. Editing needs an activation key.";

export async function getLicenseStatus(): Promise<LicenseStatus> {
  const config = licenseConfig();
  const host = currentHost();

  if (!licenseEnabled()) {
    return {
      enabled: false,
      licensed: true,
      writeAllowed: true,
      state: "disabled",
      product: config.product,
      domain: host,
      mode: "disabled",
      message: "",
    };
  }

  const token = await readGrant();
  if (!token) {
    return {
      enabled: true,
      licensed: false,
      writeAllowed: false,
      state: "missing",
      product: config.product,
      domain: host,
      reason: "missing",
      message: DEMO_MESSAGE,
    };
  }

  const verified = await verifyGrant(token, host, config.publicKey);

  if (verified.ok) {
    return {
      enabled: true,
      licensed: true,
      writeAllowed: true,
      state: "active",
      product: config.product,
      domain: host,
      ...(verified.payload?.mode ? { mode: verified.payload.mode } : {}),
      message: "",
    };
  }

  if (verified.reason === "expired" && verified.expiresAt) {
    const daysLeft = graceDaysLeft(verified.expiresAt, Date.now(), config.graceDays);
    if (daysLeft > 0) {
      return {
        enabled: true,
        licensed: false,
        writeAllowed: true,
        state: "grace",
        product: config.product,
        domain: host,
        reason: "expired",
        daysLeft,
        message: `License expired — ${daysLeft} day${daysLeft === 1 ? "" : "s"} of grace left before editing locks. Renew to keep working.`,
      };
    }
    return {
      enabled: true,
      licensed: false,
      writeAllowed: false,
      state: "expired",
      product: config.product,
      domain: host,
      reason: "expired",
      daysLeft: 0,
      message: "License expired. Editing is locked until it is renewed.",
    };
  }

  if (verified.reason === "domain") {
    return {
      enabled: true,
      licensed: false,
      writeAllowed: false,
      state: "domain",
      product: config.product,
      domain: host,
      reason: "domain",
      message:
        "This activation key belongs to another domain. Activate a key for this domain to edit.",
    };
  }

  return {
    enabled: true,
    licensed: false,
    writeAllowed: false,
    state: "invalid",
    product: config.product,
    domain: host,
    reason: "bad_signature",
    message: "The saved activation key is not valid for this store. Activate a new key to edit.",
  };
}

export async function activateLicense(key: string): Promise<LicenseStatus> {
  const config = licenseConfig();
  if (!licenseEnabled()) throw new AuthError("Licensing is not configured for this store.", 400);

  const host = currentHost();
  const response = await fetch(`${config.serverUrl}/v1/activate`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ key: key.trim(), product: config.product, domain: host }),
  });

  const data = (await response.json().catch(() => null)) as {
    grant?: string;
    mode?: string;
    error?: string;
  } | null;

  if (!response.ok || !data?.grant) {
    throw new AuthError(data?.error ?? "That key could not be activated.", 400);
  }

  const verified = await verifyGrant(data.grant, host, config.publicKey);
  if (!verified.ok) {
    throw new AuthError(`License verification failed (${verified.reason ?? "invalid"}).`, 400);
  }

  await writeGrant(data.grant);
  return getLicenseStatus();
}

/** Gate for admin writes: allowed while active or inside the grace window. */
export async function requireLicense(): Promise<void> {
  if (!licenseEnabled()) return;
  const status = await getLicenseStatus();
  if (!status.writeAllowed) {
    throw new AuthError(status.message || "Activate a license before making changes.", 402);
  }
}

/** Checkout is closed while a store is read-only, so a demo never takes an order. */
export async function assertCheckoutOpen(): Promise<void> {
  if (!licenseEnabled()) return;
  const status = await getLicenseStatus();
  if (!status.writeAllowed) {
    throw new AuthError(
      "This is a demo store, so checkout is closed. Activate a license to take orders.",
      402,
    );
  }
}
