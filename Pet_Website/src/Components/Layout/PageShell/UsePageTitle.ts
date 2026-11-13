import { useContext, useEffect } from "react";
import { PageShellContext } from "./PageShellContext";

const SEP = "\u0001";

/**
 * Sets the header breadcrumb (and browser tab title) from inside a page. Use it when
 * the title depends on loaded data:
 *
 *     usePageTitle(pet ? ["My Pets", pet.name] : null);
 *
 * Pass null (or don't call it) to keep the default from the route.
 */
export function usePageTitle(crumbs: string[] | null): void {
  const ctx = useContext(PageShellContext);
  const key = crumbs ? crumbs.join(SEP) : null;

  useEffect(() => {
    if (!ctx) return;
    ctx.setCrumbs(key === null ? null : key.split(SEP));
    return () => ctx.setCrumbs(null);
  }, [ctx, key]);
}
