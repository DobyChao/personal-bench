import { useCallback, useEffect, useState } from 'react';

export type TopicTab = 'works' | 'scores' | 'guide';
export type CompareInitialMode = 'blind' | 'curtain' | 'live';

export type RouteState =
  | { page: 'home' }
  | { page: 'catalog'; q?: string }
  | {
      page: 'topic';
      topicId: string;
      trackId?: string;
      tab?: TopicTab;
      setId?: string;
      runId?: string;
      section?: string;
    }
  | {
      page: 'compare';
      topicId: string;
      trackId?: string;
      a?: string;
      b?: string;
      setId?: string;
      mode?: CompareInitialMode;
    }
  | {
      page: 'result';
      topicId: string;
      trackId?: string;
      runId: string;
      setId?: string;
      from?: 'works' | 'scores';
    };

export function parseHashRoute(hash: string): RouteState {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  const [pathname, search = ''] = raw.split('?');
  const parts = pathname.split('/').filter(Boolean).map(decodeURIComponent);
  const params = new URLSearchParams(search);

  if (parts.length === 0) {
    return { page: 'home' };
  }

  if (parts[0] === 'topics') {
    if (parts.length === 1) {
      return { page: 'catalog', q: params.get('q') ?? undefined };
    }

    const topicId = parts[1];
    const view = parts[2];

    if (view === 'compare') {
      const m = params.get('mode');
      const mode: CompareInitialMode | undefined =
        m === 'blind' || m === 'curtain' || m === 'live' ? m : undefined;
      return {
        page: 'compare',
        topicId,
        trackId: params.get('track') ?? undefined,
        a: params.get('a') ?? undefined,
        b: params.get('b') ?? undefined,
        setId: params.get('set') ?? undefined,
        mode,
      };
    }

    if (view === 'result' && parts[3]) {
      const fromParam = params.get('from');
      const from: 'works' | 'scores' | undefined =
        fromParam === 'works' || fromParam === 'scores' ? fromParam : undefined;
      return {
        page: 'result',
        topicId,
        runId: parts[3],
        trackId: params.get('track') ?? undefined,
        setId: params.get('set') ?? undefined,
        from,
      };
    }

    const tabParam = params.get('tab');
    let tab: TopicTab | undefined;
    if (tabParam === 'works' || tabParam === 'scores' || tabParam === 'guide') {
      tab = tabParam;
    } else if (tabParam === 'results') {
      // 兼容旧深链 ?tab=results
      tab = 'scores';
    }

    return {
      page: 'topic',
      topicId,
      trackId: params.get('track') ?? undefined,
      tab,
      setId: params.get('set') ?? undefined,
      runId: params.get('run') ?? undefined,
      section: params.get('section') ?? undefined,
    };
  }

  return { page: 'home' };
}

export function buildHashHref(route: RouteState): string {
  switch (route.page) {
    case 'home':
      return '#/';
    case 'catalog': {
      const p = new URLSearchParams();
      if (route.q) p.set('q', route.q);
      const qs = p.toString();
      return `#/topics${qs ? `?${qs}` : ''}`;
    }
    case 'topic': {
      const p = new URLSearchParams();
      if (route.trackId) p.set('track', route.trackId);
      if (route.tab) p.set('tab', route.tab);
      if (route.setId) p.set('set', route.setId);
      if (route.runId) p.set('run', route.runId);
      if (route.section) p.set('section', route.section);
      const qs = p.toString();
      return `#/topics/${encodeURIComponent(route.topicId)}${qs ? `?${qs}` : ''}`;
    }
    case 'compare': {
      const p = new URLSearchParams();
      if (route.trackId) p.set('track', route.trackId);
      if (route.a) p.set('a', route.a);
      if (route.b) p.set('b', route.b);
      if (route.setId) p.set('set', route.setId);
      if (route.mode) p.set('mode', route.mode);
      const qs = p.toString();
      return `#/topics/${encodeURIComponent(route.topicId)}/compare${qs ? `?${qs}` : ''}`;
    }
    case 'result': {
      const p = new URLSearchParams();
      if (route.trackId) p.set('track', route.trackId);
      if (route.setId) p.set('set', route.setId);
      if (route.from && route.from !== 'works') p.set('from', route.from);
      const qs = p.toString();
      return `#/topics/${encodeURIComponent(route.topicId)}/result/${encodeURIComponent(route.runId)}${qs ? `?${qs}` : ''}`;
    }
  }
}

export function useHashRouter() {
  const [route, setRoute] = useState<RouteState>(() =>
    parseHashRoute(window.location.hash)
  );

  useEffect(() => {
    const onHashChange = () => {
      const next = parseHashRoute(window.location.hash);
      setRoute((prev) => {
        const nextTopic = 'topicId' in next ? next.topicId : '';
        const prevTopic = 'topicId' in prev ? prev.topicId : '';
        if (prev.page !== next.page || prevTopic !== nextTopic) {
          window.scrollTo({ top: 0, behavior: 'auto' });
        }
        return next;
      });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback(
    (next: RouteState, options?: { replace?: boolean; preserveScroll?: boolean }) => {
      const href = buildHashHref(next);
      if (options?.replace) {
        window.history.replaceState(null, '', href);
        setRoute(next);
      } else {
        window.location.hash = href;
      }
      if (!options?.preserveScroll) {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    },
    []
  );

  return { route, navigate };
}
