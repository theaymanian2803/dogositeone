import type { StoreTheme } from "@/lib/store-settings";
import { themeCssVariables } from "@/lib/theme";

export function ThemeStyle({ theme }: { theme: StoreTheme }) {
  return <style dangerouslySetInnerHTML={{ __html: themeCssVariables(theme) }} />;
}
