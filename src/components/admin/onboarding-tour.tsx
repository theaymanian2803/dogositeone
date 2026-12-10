import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { adminActivateLicenseFn, adminLicenseFn, demoLinksFn, endDemoFn } from "@/lib/admin-api";
import {
  ONBOARDING_RESTART_EVENT,
  isOnboarded,
  markOnboarded,
  tourSteps,
  type TourStep,
} from "@/lib/onboarding";

export function OnboardingTour({ demo = false }: { demo?: boolean }) {
  const navigate = useNavigate();
  const [index, setIndex] = useState<number | null>(null);
  const [writeAllowed, setWriteAllowed] = useState(false);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const steps = tourSteps({ demo, writeAllowed });

  const finish = useCallback(async () => {
    if (demo) {
      try {
        await endDemoFn();
      } finally {
        await navigate({ to: "/" });
      }
      return;
    }
    markOnboarded();
    setIndex(null);
  }, [demo, navigate]);

  useEffect(() => {
    if (demo || !isOnboarded()) setIndex(0);
  }, [demo]);

  useEffect(() => {
    function restart() {
      setIndex(0);
    }
    window.addEventListener(ONBOARDING_RESTART_EVENT, restart);
    return () => window.removeEventListener(ONBOARDING_RESTART_EVENT, restart);
  }, []);

  // The activation step only makes sense while editing is locked; a licensed or
  // license-free install should never be told to activate.
  useEffect(() => {
    let cancelled = false;
    adminLicenseFn()
      .then((view) => {
        if (!cancelled) setWriteAllowed(view.writeAllowed);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const step = index === null ? null : steps[index];

  const measure = useCallback(() => {
    if (!step?.target) {
      setRect(null);
      return;
    }
    const element = document.querySelector(step.target);
    setRect(element ? element.getBoundingClientRect() : null);
  }, [step]);

  useEffect(() => {
    if (!step) return;
    if (step.href) void navigate({ to: step.href });
    const timer = setTimeout(measure, step.href ? 750 : 120);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [step, measure, navigate]);

  useEffect(() => {
    if (index === null) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") void finish();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [finish, index]);

  if (index === null || !step) return null;

  function next() {
    if (index === null) return;
    if (index >= steps.length - 1) {
      void finish();
      return;
    }
    setIndex(index + 1);
  }

  const isLast = index === steps.length - 1;

  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[60] bg-foreground/25"
      />
      {rect && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed z-[65] border-2 border-hot-pink transition-all duration-300"
          style={{
            left: Math.max(8, rect.left - 6),
            top: Math.max(8, rect.top - 6),
            width: Math.min(window.innerWidth - 16, rect.width + 12),
            height: rect.height + 12,
          }}
        />
      )}

      <div className="fixed inset-x-0 bottom-5 z-[70] flex justify-center px-4">
        <div
          role="dialog"
          aria-modal="false"
          aria-labelledby="onboarding-title"
          className="w-full max-w-md border border-foreground bg-background p-5 shadow-2xl"
        >
          <div className="flex items-start justify-between gap-3">
            <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-hot-pink">
              Tour · {index + 1} / {steps.length}
            </p>
            <button
              type="button"
              onClick={() => void finish()}
              aria-label="Skip the tour"
              className="text-muted-foreground transition-colors hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          </div>
          <h2 id="onboarding-title" className="font-display mt-2 text-2xl font-bold leading-none">
            {step.title}
          </h2>
          <p className="mt-3 text-xs leading-5 text-muted-foreground">{step.body}</p>

          {step.panel === "license" && <TourActivation demo={demo} onDone={() => void finish()} />}

          <div className="mt-5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                onClick={() => void finish()}
                className="rounded-none text-[10px] uppercase tracking-[0.08em] text-muted-foreground"
              >
                Skip tour
              </Button>
              {demo && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setIndex(0)}
                  className="rounded-none text-[10px] uppercase tracking-[0.08em]"
                >
                  Restart
                </Button>
              )}
            </div>
            <div className="flex items-center gap-2">
              {index > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIndex((index ?? 0) - 1)}
                  className="rounded-none text-[10px] uppercase tracking-[0.08em]"
                >
                  <ArrowLeft className="size-3.5" /> Back
                </Button>
              )}
              <Button
                type="button"
                onClick={next}
                className="rounded-none bg-foreground text-[10px] font-bold uppercase tracking-[0.08em] text-background hover:bg-hot-pink hover:text-foreground"
              >
                {isLast ? "Finish" : "Next"} <ArrowRight className="size-3.5" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

/**
 * The activation form that closes the tour.
 *
 * It is the same server call the Setup page makes, so there is one activation
 * path. On success the page reloads: the banner disappears and every save button
 * starts working, which is a clearer signal than a toast.
 */
function TourActivation({ demo, onDone }: { demo: boolean; onDone: () => void }) {
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  const [links, setLinks] = useState<{ purchaseUrl: string; hostingUrl: string } | null>(null);

  useEffect(() => {
    if (!demo) return;
    let active = true;
    demoLinksFn()
      .then((value) => {
        if (active) setLinks(value);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [demo]);

  async function activate() {
    if (!key.trim() || busy) return;
    setBusy(true);
    setMessage("");
    try {
      const result = await adminActivateLicenseFn({ data: { key: key.trim() } });
      if (result.ok === false) {
        setMessage(result.error);
        return;
      }
      setDone(true);
      setMessage("Activated. Editing is unlocked on this domain.");
      setTimeout(() => {
        window.location.reload();
      }, 900);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "That key could not be activated.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 space-y-2 border-t border-border pt-4">
      <label
        htmlFor="tour-license"
        className="text-[9px] font-bold uppercase tracking-[0.14em] text-muted-foreground"
      >
        Activation key
      </label>
      {demo && (
        <div className="space-y-2">
          <p className="text-[10px] leading-4 text-muted-foreground">
            This PetPals preview is read-only. Buy the store to receive your activation key by
            email, then paste it here once your own copy is hosted.
          </p>
          {links && (
            <div className="flex flex-wrap gap-3 text-[10px] font-bold uppercase tracking-[0.06em]">
              <a href={links.purchaseUrl} target="_blank" rel="noreferrer" className="underline">
                Get this store
              </a>
              <a href={links.hostingUrl} target="_blank" rel="noreferrer" className="underline">
                Have it hosted for me
              </a>
            </div>
          )}
        </div>
      )}
      <input
        id="tour-license"
        value={key}
        onChange={(event) => setKey(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") void activate();
        }}
        placeholder="Paste the key you were given"
        disabled={done}
        className="w-full border border-border bg-background px-3 py-2 font-mono text-xs"
      />
      <button
        type="button"
        onClick={() => void activate()}
        disabled={busy || done || !key.trim()}
        className="w-full bg-foreground px-3 py-2 text-[10px] font-bold uppercase tracking-[0.08em] text-background transition-colors hover:bg-hot-pink hover:text-foreground disabled:opacity-50"
      >
        {done ? "Activated" : busy ? "Activating…" : "Activate this store"}
      </button>
      {message && (
        <p className={(done ? "text-emerald-600" : "text-destructive") + " text-[11px] leading-4"}>
          {message}
        </p>
      )}
      <p className="text-[10px] leading-4 text-muted-foreground">
        {demo
          ? "The key arrives by email after purchase. Keep browsing the demo or activate your own copy."
          : "No key yet? Close this and keep browsing — the demo stays read-only. You can activate any time from Setup."}
      </p>
      <button
        type="button"
        onClick={onDone}
        className="text-[10px] uppercase tracking-[0.08em] text-muted-foreground underline underline-offset-4 hover:text-foreground"
      >
        Keep browsing the demo
      </button>
    </div>
  );
}
