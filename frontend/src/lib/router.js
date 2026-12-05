import { useEffect, useState } from 'react';

// Minimal History-API router: no dependency, same SPA-fallback assumption /admin already makes.
function read() {
  const { pathname, search } = window.location;
  return {
    path: pathname.replace(/\/+$/, '') || '/',
    params: Object.fromEntries(new URLSearchParams(search)),
  };
}

export function useRoute() {
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const onPop = () => setRoute(read());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  return route;
}

export function href(path, params = {}) {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''));
  const s = q.toString();
  return s ? `${path}?${s}` : path;
}

export function navigate(to) {
  window.history.pushState({}, '', to);
  window.dispatchEvent(new PopStateEvent('popstate'));
  window.scrollTo(0, 0);
}

