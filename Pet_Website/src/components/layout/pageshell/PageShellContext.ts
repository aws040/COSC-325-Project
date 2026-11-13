import { createContext } from "react";

export interface PageShellContextValue {
  /** Replace the header's breadcrumb trail (null = go back to the route's default). */
  setCrumbs: (crumbs: string[] | null) => void;
}

export const PageShellContext = createContext<PageShellContextValue | null>(null);
