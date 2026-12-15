import type { Client } from "@libsql/client";

import { envR2Config, listR2Images, type R2Config } from "./r2";

/**
 * Admin-managed R2 credentials. They live in the `settings` table under a key
 * that is deliberately NOT part of `defaultStoreSettings`, so the public
 * storefront snapshot and `getSettings()` ignore them. They never reach a
 * storefront response; only the masked status below is returned to the admin.
 */
const R2_SETTINGS_KEY = "store_r2";

export type R2CredentialsInput = {
  accountId: string;
  bucket: string;
  accessKeyId: string;
  /** Blank keeps the stored secret when one exists. */
  secretAccessKey: string;
  publicDomain: string;
  prefix: string;
};

type StoredR2 = R2CredentialsInput;

export type R2CredentialStatus = {
  source: "admin" | "env" | "none";
  configured: boolean;
  /** Non-secret values currently stored in the admin (never the keys). */
  stored: {
    accountId: string;
    bucket: string;
    publicDomain: string;
    prefix: string;
    hasAccessKey: boolean;
    hasSecret: boolean;
  } | null;
  /** Active public domain, whichever source wins. */
  publicDomain: string;
  bucket: string;
};

const ACCOUNT_ID = /^[a-zA-Z0-9-]{10,64}$/;
const BUCKET = /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/;
const PREFIX = /^[a-zA-Z0-9._-]+$/;

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function cleanDomain(value: unknown): string {
  const raw = text(value).replace(/\/+$/, "");
  if (!raw) throw new Error("Public domain is required.");
  if (!/^https?:\/\//i.test(raw)) {
    throw new Error("Public domain must start with https:// (or http:// for local testing).");
  }
  return raw;
}

function normalise(input: R2CredentialsInput): R2CredentialsInput {
  const accountId = text(input.accountId);
  const bucket = text(input.bucket);
  const accessKeyId = text(input.accessKeyId);
  const secretAccessKey = text(input.secretAccessKey);
  const prefix = text(input.prefix).replace(/^\/+|\/+$/g, "") || "petpals";

  if (!ACCOUNT_ID.test(accountId)) throw new Error("Account ID looks wrong.");
  if (!BUCKET.test(bucket)) {
    throw new Error("Bucket name must be 3–63 lowercase letters, numbers or hyphens.");
  }
  if (accessKeyId.length < 10) throw new Error("Access Key ID looks too short.");
  if (!PREFIX.test(prefix)) throw new Error("Prefix may only contain letters, numbers, . _ -");

  return {
    accountId,
    bucket,
    accessKeyId,
    secretAccessKey,
    publicDomain: cleanDomain(input.publicDomain),
    prefix,
  };
}

async function readStored(client: Client): Promise<StoredR2 | null> {
  const result = await client.execute({
    sql: "SELECT value FROM settings WHERE key = ?",
    args: [R2_SETTINGS_KEY],
  });
  const raw = result.rows[0]?.["value"];
  if (!raw) return null;
  try {
    const parsed = JSON.parse(String(raw)) as Partial<StoredR2>;
    const value = {
      accountId: text(parsed.accountId),
      bucket: text(parsed.bucket),
      accessKeyId: text(parsed.accessKeyId),
      secretAccessKey: text(parsed.secretAccessKey),
      publicDomain: text(parsed.publicDomain),
      prefix: text(parsed.prefix),
    };
    if (!value.accountId || !value.bucket || !value.accessKeyId || !value.secretAccessKey) {
      return null;
    }
    return value;
  } catch {
    return null;
  }
}

function toConfig(stored: StoredR2): R2Config {
  return {
    accountId: stored.accountId,
    bucket: stored.bucket,
    accessKeyId: stored.accessKeyId,
    secretAccessKey: stored.secretAccessKey,
    publicDomain: stored.publicDomain.replace(/\/+$/, ""),
    prefix: stored.prefix || "media",
  };
}

/** Admin credentials win when complete; otherwise the server env vars are used. */
export async function resolveR2Config(
  client: Client,
): Promise<{ config: R2Config | null; source: "admin" | "env" | "none" }> {
  const stored = await readStored(client);
  if (stored) return { config: toConfig(stored), source: "admin" };
  const env = envR2Config();
  return env ? { config: env, source: "env" } : { config: null, source: "none" };
}

export async function r2CredentialStatus(client: Client): Promise<R2CredentialStatus> {
  const stored = await readStored(client);
  const env = envR2Config();
  const config = stored ? toConfig(stored) : env;
  return {
    source: stored ? "admin" : env ? "env" : "none",
    configured: config !== null,
    stored: stored
      ? {
          accountId: stored.accountId,
          bucket: stored.bucket,
          publicDomain: stored.publicDomain,
          prefix: stored.prefix,
          hasAccessKey: stored.accessKeyId.length > 0,
          hasSecret: stored.secretAccessKey.length > 0,
        }
      : null,
    publicDomain: config?.publicDomain ?? "",
    bucket: config?.bucket ?? "",
  };
}

/**
 * Merges the submitted fields with the stored secret when the field is blank,
 * validates everything and returns the config to test. Nothing is written.
 */
export async function candidateR2Config(
  client: Client,
  input: R2CredentialsInput,
): Promise<R2Config> {
  const previous = await readStored(client);
  const accessKeyId = text(input.accessKeyId) || previous?.accessKeyId || "";
  const secretAccessKey = text(input.secretAccessKey) || previous?.secretAccessKey || "";
  if (!accessKeyId) throw new Error("Access Key ID is required.");
  if (!secretAccessKey) throw new Error("Secret Access Key is required.");
  return toConfig(normalise({ ...input, accessKeyId, secretAccessKey }));
}

/**
 * Validates and stores the credentials. A blank secret keeps the previously
 * stored one, so the admin can edit the bucket/domain without re-pasting it.
 */
export async function saveR2Credentials(
  client: Client,
  input: R2CredentialsInput,
): Promise<R2Config> {
  const config = await candidateR2Config(client, input);

  // Prove the credentials before storing them. A wrong token must not replace
  // a working configuration.
  await listR2Images(1, config);

  const value: StoredR2 = {
    accountId: config.accountId,
    bucket: config.bucket,
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
    publicDomain: config.publicDomain,
    prefix: config.prefix,
  };
  await client.execute({
    sql: "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    args: [R2_SETTINGS_KEY, JSON.stringify(value)],
  });
  return config;
}

/** Removes the admin copy, falling back to the server env vars (if any). */
export async function clearR2Credentials(client: Client): Promise<void> {
  await client.execute({ sql: "DELETE FROM settings WHERE key = ?", args: [R2_SETTINGS_KEY] });
}

/** Checks a candidate configuration without saving it. */
export async function testR2Config(config: R2Config): Promise<number> {
  const objects = await listR2Images(1, config);
  return objects.length;
}
