// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const listR2Images = vi.fn(async (_limit: number, _config: unknown) => [] as unknown[]);
const envR2Config = vi.fn<() => unknown>(() => null);

vi.mock("@/server/r2", () => ({
  envR2Config: () => envR2Config(),
  listR2Images: (limit: number, config: unknown) => listR2Images(limit, config),
  deleteR2Object: async () => {},
  uploadImageToR2: async () => {
    throw new Error("not used");
  },
}));

import {
  candidateR2Config,
  clearR2Credentials,
  r2CredentialStatus,
  saveR2Credentials,
} from "@/server/r2-credentials";

const input = {
  accountId: "0123456789abcdef0123456789abcdef",
  bucket: "my-store-media",
  accessKeyId: "access-key-id",
  secretAccessKey: "super-secret",
  publicDomain: "https://pub-test.r2.dev/",
  prefix: "my-store",
};

function fakeDb(stored: Record<string, unknown> | null = null) {
  const state = { value: stored };
  const client = {
    execute: vi.fn(async (statement: { sql: string; args?: unknown[] }) => {
      const sql = statement.sql;
      if (sql.startsWith("SELECT value FROM settings")) {
        return { rows: state.value ? [{ value: JSON.stringify(state.value) }] : [] };
      }
      if (sql.startsWith("INSERT INTO settings")) {
        state.value = JSON.parse(String(statement.args?.[1]));
        return { rows: [] };
      }
      if (sql.startsWith("DELETE FROM settings")) {
        state.value = null;
        return { rows: [] };
      }
      return { rows: [] };
    }),
  };
  return { client: client as never, state };
}

describe("admin-managed R2 credentials", () => {
  beforeEach(() => {
    listR2Images.mockClear();
    envR2Config.mockReset();
    envR2Config.mockReturnValue(null);
  });

  it("reports nothing configured when neither admin nor env has credentials", async () => {
    const { client } = fakeDb();
    const status = await r2CredentialStatus(client);
    expect(status).toMatchObject({ source: "none", configured: false, stored: null });
  });

  it("saves credentials after proving the connection", async () => {
    const { client, state } = fakeDb();
    await saveR2Credentials(client, input);

    expect(listR2Images).toHaveBeenCalledTimes(1);
    expect(state.value).toMatchObject({ bucket: "my-store-media", prefix: "my-store" });
    expect((state.value as Record<string, unknown>)["publicDomain"]).toBe(
      "https://pub-test.r2.dev",
    );
  });

  it("does not store credentials when the bucket rejects them", async () => {
    const { client, state } = fakeDb();
    listR2Images.mockRejectedValueOnce(new Error("R2 list failed (403)."));
    await expect(saveR2Credentials(client, input)).rejects.toThrow(/403/);
    expect(state.value).toBeNull();
  });

  it("keeps the stored secret when the field is blank", async () => {
    const { client } = fakeDb({
      ...input,
      publicDomain: "https://pub-test.r2.dev",
      secretAccessKey: "stored-secret",
    });
    const config = await candidateR2Config(client, { ...input, secretAccessKey: "" });
    expect(config.secretAccessKey).toBe("stored-secret");
  });

  it("rejects a bad bucket or public domain before any network call", async () => {
    const { client } = fakeDb();
    await expect(candidateR2Config(client, { ...input, bucket: "Not A Bucket" })).rejects.toThrow(
      /Bucket name/,
    );
    await expect(
      candidateR2Config(client, { ...input, publicDomain: "pub-test.r2.dev" }),
    ).rejects.toThrow(/https/);
    expect(listR2Images).not.toHaveBeenCalled();
  });

  it("never exposes the keys in the admin status", async () => {
    const { client } = fakeDb({
      ...input,
      publicDomain: "https://pub-test.r2.dev",
    });
    const status = await r2CredentialStatus(client);
    const serialised = JSON.stringify(status);
    expect(serialised).not.toContain("super-secret");
    expect(serialised).not.toContain("access-key-id");
    expect(status.stored).toMatchObject({ hasAccessKey: true, hasSecret: true });
  });

  it("falls back to env credentials after clearing the admin copy", async () => {
    envR2Config.mockReturnValue({
      accountId: "env-account",
      bucket: "env-bucket",
      accessKeyId: "env-key",
      secretAccessKey: "env-secret",
      publicDomain: "https://env.r2.dev",
      prefix: "env",
    });
    const { client, state } = fakeDb({ ...input, publicDomain: "https://pub-test.r2.dev" });
    await clearR2Credentials(client);
    expect(state.value).toBeNull();

    const status = await r2CredentialStatus(client);
    expect(status).toMatchObject({
      source: "env",
      configured: true,
      publicDomain: "https://env.r2.dev",
    });
  });
});
