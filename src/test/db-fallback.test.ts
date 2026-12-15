// @vitest-environment node
import { describe, expect, it } from "vitest";

import { seedBrandList, seedCategoryList } from "@/server/catalog";
import { databaseFailureReason, DEFAULT_DB_URL, readWithDefaults } from "@/server/db";
import { defaultPageContent, defaultPageSections } from "@/server/defaults";
import { seedProducts } from "@/server/seed";

/**
 * A deployed worker has no filesystem: libSQL's web client rejects `file:`
 * outright (URL_SCHEME_NOT_SUPPORTED). The storefront must still render from the
 * seeded defaults instead of returning a 500 on every page.
 */
describe("database unavailable", () => {
  it("names the remote URL a deployed runtime needs", () => {
    const reason = databaseFailureReason(DEFAULT_DB_URL);
    expect(reason).toContain("libsql://");
    expect(reason).toContain("TURSO_DATABASE_URL");
    // The URL itself is never echoed into an error message.
    expect(reason).not.toContain("petpals.db");
  });

  it("points at the credentials when the URL is remote", () => {
    const reason = databaseFailureReason("libsql://store-example.turso.io");
    expect(reason).toContain("TURSO_DATABASE_URL");
    expect(reason).toContain("TURSO_AUTH_TOKEN");
  });

  it("falls back to the seeded content when a read fails", async () => {
    const result = await readWithDefaults(
      () => ["seed"],
      async () => {
        throw new Error("URL_SCHEME_NOT_SUPPORTED");
      },
    );
    expect(result).toEqual(["seed"]);
  });

  it("returns the stored rows when the database answers", async () => {
    await expect(
      readWithDefaults(
        () => ["seed"],
        async () => ["stored"],
      ),
    ).resolves.toEqual(["stored"]);
  });

  it("renders the shipped homepage without a database", () => {
    const visible = defaultPageSections.filter((section) => section.visible);
    expect(visible.map((section) => section.type)).toEqual([
      "hero",
      "product_grid",
      "promo",
      "categories",
      "reviews",
    ]);
    expect(defaultPageContent("about")?.title).toBe("About PetPals");
    expect(seedCategoryList()).toHaveLength(6);
    expect(seedCategoryList().find((category) => category.slug === "dogs")?.productCount).toBe(
      seedProducts.filter((product) => product.category === "dogs").length,
    );
    expect(seedBrandList().map((brand) => brand.name)).toEqual(["PetPals"]);
  });
});
