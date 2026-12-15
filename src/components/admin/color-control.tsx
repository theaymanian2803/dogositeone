import { Button } from "@/components/ui/button";

import { AdminField, inputClass } from "./ui";

/**
 * Hex colour picker used by section design and brand cards: blank means
 * "inherit the theme", never a hard-coded default.
 */
export function ColorControl({
  label,
  value,
  hint,
  onChange,
}: {
  label: string;
  value: string | undefined;
  hint?: string;
  onChange: (value: string | undefined) => void;
}) {
  return (
    <AdminField label={label} hint={hint ?? "Hex like #ff2d95 — blank inherits the theme."}>
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={`${label} picker`}
          value={value ?? "#ffffff"}
          onChange={(event) => onChange(event.target.value)}
          className="h-9 w-10 shrink-0 cursor-pointer border border-border bg-background p-0.5"
        />
        <input
          value={value ?? ""}
          onChange={(event) => onChange(event.target.value || undefined)}
          placeholder="Inherit"
          className={inputClass}
        />
        {value && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onChange(undefined)}
            className="rounded-none text-[10px] uppercase"
          >
            Clear
          </Button>
        )}
      </div>
    </AdminField>
  );
}
