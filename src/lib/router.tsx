'use client';
// Minimal hash router. The prototype is exported as one static page so it can be
// previewed anywhere (including sandboxed hosting), so routes live in location.hash.
// Route paths mirror the PRD sitemap (e.g. #/projects/[slug]) so they can move to
// Next.js App Router files later without changing the views.
import { createContext, useContext, useEffect, useState, type ReactNode, type MouseEvent } from 'react';

export interface Route { path: string; parts: string[]; query: URLSearchParams }

function parse(): Route {
  const raw = typeof window === 'undefined' ? '/' : window.location.hash.replace(/^#/, '') || '/';
  const [p, q = ''] = raw.split('?');
  const path = p.startsWith('/') ? p : '/' + p;
  return { path, parts: path.split('/').filter(Boolean), query: new URLSearchParams(q) };
}

const RouteCtx = createContext<Route>({ path: '/', parts: [], query: new URLSearchParams() });

export function RouterProvider({ children }: { children: ReactNode }) {
  const [route, setRoute] = useState<Route>({ path: '/', parts: [], query: new URLSearchParams() });
  useEffect(() => {
    const on = () => {
      setRoute(parse());
      window.scrollTo({ top: 0 });
    };
    on();
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return <RouteCtx.Provider value={route}>{children}</RouteCtx.Provider>;
}

export const useRoute = () => useContext(RouteCtx);

export function navigate(to: string) {
  window.location.hash = to;
}

export function Link({ to, className, children, title, onClick }: {
  to: string; className?: string; children: ReactNode; title?: string; onClick?: (e: MouseEvent) => void;
}) {
  return (
    <a href={'#' + to} className={className} title={title} onClick={onClick}>
      {children}
    </a>
  );
}
