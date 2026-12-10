import { useNavigate } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";
import { endDemoFn } from "@/lib/admin-api";
import { restartOnboarding } from "@/lib/onboarding";

export function DemoBanner({ demo }: { demo: boolean }) {
  const navigate = useNavigate();
  if (!demo) return null;

  async function exitDemo() {
    await endDemoFn();
    await navigate({ to: "/" });
  }

  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border border-foreground bg-background px-3 py-2">
      <p className="text-[10px] font-bold uppercase tracking-[0.08em]">
        Demo — read-only. Nothing you change here is saved.
      </p>
      <div className="flex items-center gap-1">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={restartOnboarding}
          className="h-7 rounded-none px-2 text-[9px] font-bold uppercase tracking-[0.06em]"
        >
          Restart tour
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void exitDemo()}
          className="h-7 rounded-none px-2 text-[9px] font-bold uppercase tracking-[0.06em]"
        >
          Exit demo
        </Button>
      </div>
    </div>
  );
}
