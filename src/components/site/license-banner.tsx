import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { KeyRound, Lock } from "lucide-react";

import { licenseStatusFn, type LicenseView } from "@/lib/license-api";

/**
 * The line at the top of every page that says what this deployment is.
 *
 * Visible while the store cannot be edited (no key, wrong domain, expired beyond
 * grace) and while it is running on grace. Silent when edited is unlocked, so a
 * live shop never carries a banner.
 */
export function LicenseBanner() {
  const [view, setView] = useState<LicenseView | null>(null);

  useEffect(() => {
    let cancelled = false;
    licenseStatusFn()
      .then((result) => {
        if (!cancelled) setView(result);
      })
      .catch(() => {
        if (!cancelled) setView(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!view || !view.enabled) return null;
  if (view.writeAllowed && view.state !== "grace") return null;

  const locked = !view.writeAllowed;

  return (
    <div
      role="status"
      className={`relative z-50 border-b px-4 py-2 text-[11px] leading-relaxed ${
        locked
          ? "border-amber-300 bg-amber-50 text-amber-900"
          : "border-sky-300 bg-sky-50 text-sky-900"
      }`}
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center">
        {locked ? (
          <Lock className="size-3.5 shrink-0" />
        ) : (
          <KeyRound className="size-3.5 shrink-0" />
        )}
        <span className="font-medium">{view.message}</span>
        <Link
          to="/admin/setup"
          className="rounded-full border border-current/40 px-2.5 py-0.5 font-semibold uppercase tracking-[0.08em] hover:bg-black/5"
        >
          {locked ? "Activate" : "Renew"}
        </Link>
      </div>
    </div>
  );
}
