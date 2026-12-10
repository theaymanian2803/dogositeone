import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { LayoutDashboard } from "lucide-react";

import { Button } from "@/components/ui/button";
import { demoStateFn, startDemoFn } from "@/lib/admin-api";

export function DemoButton({ isStaff }: { isStaff: boolean }) {
  const navigate = useNavigate();
  const [enabled, setEnabled] = useState(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let active = true;
    demoStateFn()
      .then((state) => {
        if (active) setEnabled(state.enabled);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  if (isStaff || !enabled) return null;

  async function enterDemo() {
    if (pending) return;
    setPending(true);
    try {
      const result = await startDemoFn();
      if (result.ok) await navigate({ to: "/admin" });
    } catch {
      // Keep the storefront available if the demo is temporarily unavailable.
    } finally {
      setPending(false);
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      aria-label="See the admin"
      disabled={pending}
      onClick={() => void enterDemo()}
      className="h-8 rounded-none px-2 text-[9px] font-bold uppercase tracking-[0.08em]"
    >
      <LayoutDashboard className="size-3.5" />
      <span className="hidden sm:inline">See the admin</span>
    </Button>
  );
}
