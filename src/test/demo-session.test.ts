// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Client } from "@libsql/client";

const cookieState = vi.hoisted(() => ({
  token: null as string | null,
  options: null as { maxAge?: number } | null,
}));

vi.mock("@tanstack/react-start/server", () => ({
  getCookie: () => cookieState.token ?? undefined,
  setCookie: (_name: string, token: string, options: { maxAge?: number }) => {
    cookieState.token = token;
    cookieState.options = options;
  },
  deleteCookie: () => {
    cookieState.token = null;
  },
}));

import {
  assertNotDemo,
  AuthError,
  createDemoSession,
  createOwner,
  createSession,
  DEMO_SESSION_TTL_SECONDS,
  endDemoSession,
  getSessionUser,
  hashToken,
  isDemoToken,
  newSessionToken,
  requireAdmin,
  setSessionCookie,
} from "@/server/auth";
import { createDb, ensureDatabase } from "@/server/db";

const clients: Client[] = [];
const makeDb = () => {
  const client = createDb(":memory:");
  clients.push(client);
  return client;
};

afterEach(() => {
  cookieState.token = null;
  cookieState.options = null;
  for (const client of clients.splice(0)) client.close();
});

describe("demo sessions", () => {
  it("recognizes only tokens with the demo prefix", () => {
    expect(isDemoToken("demo_abc")).toBe(true);
    expect(isDemoToken(newSessionToken())).toBe(false);
    expect(isDemoToken(null)).toBe(false);
  });

  it("creates a two-hour admin sentinel session and matching cookie", async () => {
    const db = makeDb();
    await ensureDatabase(db, { seed: false });

    const { token } = await createDemoSession(db);
    cookieState.token = token;

    expect(await requireAdmin(db)).toMatchObject({ id: "demo", role: "admin", demo: true });
    const row = await db.execute("SELECT user_id, expires_at FROM sessions");
    expect(row.rows[0]?.["user_id"]).toBe("demo");
    const hours =
      (new Date(String(row.rows[0]?.["expires_at"])).getTime() - Date.now()) / 3_600_000;
    expect(hours).toBeGreaterThan(1.9);
    expect(hours).toBeLessThan(2.1);

    setSessionCookie(token, DEMO_SESSION_TTL_SECONDS);
    expect(cookieState.options?.maxAge).toBe(DEMO_SESSION_TTL_SECONDS);
  });

  it("does not resolve an expired demo session", async () => {
    const db = makeDb();
    await ensureDatabase(db, { seed: false });
    const token = `demo_${newSessionToken()}`;
    await db.execute({
      sql: "INSERT INTO sessions (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)",
      args: [crypto.randomUUID(), "demo", await hashToken(token), new Date(0).toISOString()],
    });

    await expect(getSessionUser(db, token)).resolves.toBeNull();
  });

  it("ends the demo by deleting its row and clearing its cookie", async () => {
    const db = makeDb();
    await ensureDatabase(db, { seed: false });
    const { token } = await createDemoSession(db);
    cookieState.token = token;

    await endDemoSession(db);

    const rows = await db.execute("SELECT COUNT(*) AS count FROM sessions");
    expect(Number(rows.rows[0]?.["count"])).toBe(0);
    expect(cookieState.token).toBeNull();
  });

  it("refuses demo users but leaves normal admins writable", () => {
    expect(() =>
      assertNotDemo({
        id: "demo",
        email: "demo@example.test",
        name: "Demo visitor",
        role: "admin",
        demo: true,
      }),
    ).toThrow(
      new AuthError("This is a read-only demo. Activation in your own copy turns editing on.", 403),
    );
    expect(() =>
      assertNotDemo({ id: "owner", email: "owner@example.test", name: "Owner", role: "admin" }),
    ).not.toThrow();
  });

  it("keeps real admin sessions separate from the demo identity", async () => {
    const db = makeDb();
    const owner = await createOwner(db, {
      email: "demo-real-owner@petpals.test",
      password: "a-strong-password",
    });
    const session = await createSession(db, owner.id);
    cookieState.token = session.token;

    expect(await requireAdmin(db)).toMatchObject({ id: owner.id, role: "admin" });
    expect((await requireAdmin(db)).demo).toBeUndefined();
  });
});
