import React, { useCallback, useEffect, useState } from 'react';
import { AppShell, type TopicAddonAction } from './components/layout/AppShell';
import {
  AgentPromptModal,
  CompareAddonModal,
  ExportPublicModal,
  LocalRunAddonModal,
  NewLocalTopicModal,
} from './components/workbench/LocalModals';
import {
  DEFAULT_THEME,
  applyThemeToDocument,
  readStoredTheme,
  type ThemeId,
} from './config/themes';
import { deleteLocalTopic, loadContentBundle } from './data/contentProvider';
import { useHashRouter } from './hooks/useHashRouter';
import { CatalogPage } from './pages/CatalogPage';
import { ComparePage } from './pages/ComparePage';
import { HomePage } from './pages/HomePage';
import { ResultPage } from './pages/ResultPage';
import { TopicPage } from './pages/TopicPage';
import type { ContentBundle, Topic } from './types/content';

export const App: React.FC = () => {
  const { route, navigate } = useHashRouter();
  const [bundle, setBundle] = useState<ContentBundle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [theme, setTheme] = useState<ThemeId>(() => readStoredTheme());
  const [navQuery, setNavQuery] = useState<string>(() =>
    route.page === 'catalog' && route.q ? route.q : ''
  );

  // 原位轻弹窗状态（本地能力 + 互动 Add-ons）
  const [newTopicOpen, setNewTopicOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [localRunTarget, setLocalRunTarget] = useState<{
    topicId: string;
    trackId: string;
  } | null>(null);
  const [agentPromptTarget, setAgentPromptTarget] = useState<{
    topicId: string;
    trackId: string;
  } | null>(null);
  const [compareAddon, setCompareAddon] = useState<{
    mode: 'blind' | 'curtain';
    topicId: string;
    trackId: string;
  } | null>(null);

  const workbenchEnabled = Boolean(bundle?.workbench?.enabled);
  const activeTheme: ThemeId =
    bundle && !workbenchEnabled ? DEFAULT_THEME : theme;

  useEffect(() => {
    applyThemeToDocument(activeTheme, workbenchEnabled);
  }, [activeTheme, workbenchEnabled]);

  useEffect(() => {
    if (route.page === 'catalog' && typeof route.q === 'string') {
      setNavQuery(route.q);
    }
    setCompareAddon(null);
    setLocalRunTarget(null);
    setAgentPromptTarget(null);
  }, [route]);

  const reloadBundle = useCallback(async () => {
    const data = await loadContentBundle();
    setBundle(data);
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadContentBundle()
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

  const handleOpenAddon = useCallback(
    (addon: TopicAddonAction, topicId: string, trackId: string) => {
      if (addon === 'local-run') {
        setLocalRunTarget({ topicId, trackId });
      } else if (addon === 'agent-prompts') {
        setAgentPromptTarget({ topicId, trackId });
      } else {
        setCompareAddon({ mode: addon, topicId, trackId });
      }
    },
    []
  );

  const handleDeleteLocalTopic = useCallback(
    async (topic: Topic) => {
      if (
        !window.confirm(
          `确认删除本地私有课题 ${topic.id}「${topic.title}」？此操作仅移除本地工作区 JSON 文件，不会影响公开内容仓。`
        )
      ) {
        return;
      }
      try {
        await deleteLocalTopic(topic.id);
        await reloadBundle();
        navigate({ page: 'catalog' });
      } catch (err) {
        window.alert(err instanceof Error ? err.message : String(err));
      }
    },
    [navigate, reloadBundle]
  );

  if (error) {
    return (
      <main className="min-h-screen flex items-center justify-center p-6">
        <div className="pb-card max-w-md p-6 space-y-3 text-center">
          <h1 className="text-base font-bold">评测数据加载失败</h1>
          <p className="text-xs opacity-75">{error}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="pb-btn-primary px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
          >
            重新加载
          </button>
        </div>
      </main>
    );
  }

  if (!bundle) {
    return (
      <main className="min-h-screen flex items-center justify-center p-6">
        <div className="text-xs font-mono-tabular opacity-70">
          LOADING PERSONALBENCH ARCHIVE…
        </div>
      </main>
    );
  }

  /* 公开构建按 publish.json 白名单输出,名单为空时产物不含任何课题(A11:如实标注状态,不渲染空白或报错)。 */
  if (bundle.topics.length === 0) {
    return (
      <main className="min-h-screen flex items-center justify-center p-6">
        <div className="pb-card max-w-md p-6 space-y-3 text-center">
          <h1 className="text-base font-bold">暂无已公开课题</h1>
          <p className="text-xs opacity-75 leading-relaxed">
            本站当前没有可公开展示的课题。课题说明、评分标准与评测结果将在课题正式公开后上线。
          </p>
        </div>
      </main>
    );
  }

  const runTopicObj = localRunTarget
    ? bundle.topics.find((t) => t.id === localRunTarget.topicId)
    : undefined;

  return (
    <>
      <AppShell
        bundle={bundle}
        route={route}
        theme={activeTheme}
        onThemeChange={setTheme}
        navQuery={navQuery}
        onNavQueryChange={setNavQuery}
        onNavigate={(next, opts) => navigate(next, opts)}
        onOpenAddon={handleOpenAddon}
        onOpenNewLocalTopic={
          workbenchEnabled ? () => setNewTopicOpen(true) : undefined
        }
        onOpenExportModal={
          workbenchEnabled ? () => setExportOpen(true) : undefined
        }
        onDeleteLocalTopic={
          workbenchEnabled ? handleDeleteLocalTopic : undefined
        }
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
            onOpenNewLocalTopic={
              workbenchEnabled ? () => setNewTopicOpen(true) : undefined
            }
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
            section={route.section}
            onNavigate={navigate}
            onOpenAddon={handleOpenAddon}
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
            mode={route.mode}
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
            from={route.from}
            onNavigate={(next) => navigate(next)}
          />
        )}
      </AppShell>

      {/* 原位融入的本地轻弹窗（仅本地工作台模式挂载） */}
      {workbenchEnabled && (
        <>
          <NewLocalTopicModal
            open={newTopicOpen}
            bundle={bundle}
            onClose={() => setNewTopicOpen(false)}
            onSaved={async (topicId) => {
              await reloadBundle();
              navigate({ page: 'topic', topicId, tab: 'guide' });
            }}
          />
          <ExportPublicModal
            open={exportOpen}
            bundle={bundle}
            onClose={() => setExportOpen(false)}
          />
          <LocalRunAddonModal
            open={Boolean(localRunTarget)}
            topic={runTopicObj}
            trackId={localRunTarget?.trackId ?? 'S'}
            onClose={() => setLocalRunTarget(null)}
          />
          {agentPromptTarget && (
            <AgentPromptModal
              open
              bundle={bundle}
              topicId={agentPromptTarget.topicId}
              trackId={agentPromptTarget.trackId}
              onClose={() => setAgentPromptTarget(null)}
            />
          )}
        </>
      )}

      {/* 盲测 PK / 拉帘对比 Add-on 纯净浮层（Web & Desktop 通用） */}
      {compareAddon && (
        <CompareAddonModal
          open
          bundle={bundle}
          topicId={compareAddon.topicId}
          trackId={compareAddon.trackId}
          mode={compareAddon.mode}
          onClose={() => setCompareAddon(null)}
          onInspectRun={(tId, trId, rId) =>
            navigate({
              page: 'result',
              topicId: tId,
              trackId: trId,
              runId: rId,
            })
          }
        />
      )}
    </>
  );
};
