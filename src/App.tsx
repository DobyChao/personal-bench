import React, { useEffect, useState } from 'react';
import { AppShell } from './components/layout/AppShell';
import { useHashRouter } from './hooks/useHashRouter';
import { CatalogPage } from './pages/CatalogPage';
import { ComparePage } from './pages/ComparePage';
import { HomePage } from './pages/HomePage';
import { ResultPage } from './pages/ResultPage';
import { TopicPage } from './pages/TopicPage';
import type { ContentBundle } from './types/content';

export const App: React.FC = () => {
  const { route, navigate } = useHashRouter();
  const [bundle, setBundle] = useState<ContentBundle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [navQuery, setNavQuery] = useState<string>(() =>
    route.page === 'catalog' && route.q ? route.q : ''
  );

  useEffect(() => {
    if (route.page === 'catalog' && typeof route.q === 'string') {
      setNavQuery(route.q);
    }
  }, [route]);

  useEffect(() => {
    let cancelled = false;
    fetch('./data/content.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<ContentBundle>;
      })
      .then((data) => {
        if (!cancelled) setBundle(data);
      })
      .catch((err) => {
        if (!cancelled) setError(String(err));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!bundle) return;
    if (route.page === 'home') {
      document.title = 'PersonalBench — 个人 AI 课题评测档案';
    } else if (route.page === 'catalog') {
      document.title = '题库与复现标准 · PersonalBench';
    } else {
      const t = bundle.topics.find((x) => x.id === route.topicId);
      const prefix =
        route.page === 'compare'
          ? `${route.topicId} 作品对照`
          : route.page === 'result'
            ? `${route.runId} 结果详情`
            : t
              ? `${t.id} ${t.title}`
              : route.topicId;
      document.title = `${prefix} · PersonalBench`;
    }
  }, [bundle, route]);

  if (error) {
    return (
      <main className="min-h-screen bg-[#f6f5f1] flex items-center justify-center p-6">
        <div className="max-w-md rounded-lg border border-[#dcdad1] bg-white p-6 space-y-3 text-center">
          <h1 className="text-base font-bold text-[#141413]">
            评测数据加载失败
          </h1>
          <p className="text-xs text-[#66645d]">{error}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded border border-[#141413] bg-[#141413] px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
          >
            重新加载
          </button>
        </div>
      </main>
    );
  }

  if (!bundle) {
    return (
      <main className="min-h-screen bg-[#f6f5f1] flex items-center justify-center p-6">
        <div className="text-xs font-mono-tabular text-[#66645d]">
          LOADING PERSONALBENCH ARCHIVE…
        </div>
      </main>
    );
  }

  /* 公开构建按 publish.json 白名单输出,名单为空时产物不含任何课题(A11:如实标注状态,不渲染空白或报错)。 */
  if (bundle.topics.length === 0) {
    return (
      <main className="min-h-screen bg-[#f6f5f1] flex items-center justify-center p-6">
        <div className="max-w-md rounded-lg border border-[#dcdad1] bg-white p-6 space-y-3 text-center">
          <h1 className="text-base font-bold text-[#141413]">暂无已公开课题</h1>
          <p className="text-xs text-[#66645d] leading-relaxed">
            本站当前没有可公开展示的课题。课题说明、评分标准与评测结果将在课题正式公开后上线。
          </p>
        </div>
      </main>
    );
  }

  return (
    <AppShell
      bundle={bundle}
      route={route}
      navQuery={navQuery}
      onNavQueryChange={setNavQuery}
      onNavigate={(next) => navigate(next)}
    >
      {route.page === 'home' && (
        <HomePage bundle={bundle} onNavigate={(next) => navigate(next)} />
      )}
      {route.page === 'catalog' && (
        <CatalogPage
          bundle={bundle}
          query={navQuery}
          onQueryChange={setNavQuery}
          onNavigate={(next) => navigate(next)}
        />
      )}
      {route.page === 'topic' && (
        <TopicPage
          bundle={bundle}
          topicId={route.topicId}
          trackId={route.trackId}
          tab={route.tab}
          setId={route.setId}
          runId={route.runId}
          onNavigate={navigate}
        />
      )}
      {route.page === 'compare' && (
        <ComparePage
          bundle={bundle}
          topicId={route.topicId}
          trackId={route.trackId}
          a={route.a}
          b={route.b}
          setId={route.setId}
          onNavigate={navigate}
        />
      )}
      {route.page === 'result' && (
        <ResultPage
          bundle={bundle}
          topicId={route.topicId}
          trackId={route.trackId}
          runId={route.runId}
          setId={route.setId}
          onNavigate={(next) => navigate(next)}
        />
      )}
    </AppShell>
  );
};
