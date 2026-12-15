// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const deleteR2Object = vi.fn(async (_key: string) => {});

vi.mock("@/server/r2", () => ({
  deleteR2Object: (key: string) => deleteR2Object(key),
  r2Configured: () => true,
  listR2Images: async () => [],
  uploadImageToR2: async () => {
    throw new Error("not used in this test");
  },
}));

vi.mock("@/server/r2-credentials", () => ({
  resolveR2Config: async () => ({
    config: {
      accountId: "account",
      bucket: "bucket",
      accessKeyId: "key",
      secretAccessKey: "secret",
      publicDomain: "https://cdn.example.com",
      prefix: "rugsites",
    },
    source: "admin",
  }),
}));

import { deleteMediaEntry } from "@/server/media";

function fakeClient() {
  return { execute: vi.fn(async () => ({ rows: [] })) };
}

describe("deleting media entries", () => {
  beforeEach(() => {
    deleteR2Object.mockClear();
  });

  it("deletes an R2 object from the bucket by its key", async () => {
    const client = fakeClient();
    await deleteMediaEntry(client as never, "rugsites/2026/abc123.webp");

    expect(deleteR2Object).toHaveBeenCalledWith("rugsites/2026/abc123.webp");
    expect(client.execute).not.toHaveBeenCalled();
  });

  it("deletes a database row for a bare hex id", async () => {
    const client = fakeClient();
    await deleteMediaEntry(client as never, "f944e389315b40ffbfd7d0e2598d2a79");

    expect(deleteR2Object).not.toHaveBeenCalled();
    expect(client.execute).toHaveBeenCalledWith({
      sql: "DELETE FROM media WHERE id = ?",
      args: ["f944e389315b40ffbfd7d0e2598d2a79"],
    });
  });
});
