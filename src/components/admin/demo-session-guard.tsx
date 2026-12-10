import { useEffect } from "react";

import { endDemoFn } from "@/lib/admin-api";

export function DemoSessionGuard({ demo }: { demo: boolean }) {
  useEffect(
    () => () => {
      if (demo && !window.location.pathname.startsWith("/admin")) {
        void endDemoFn().catch(() => {});
      }
    },
    [demo],
  );

  return null;
}
