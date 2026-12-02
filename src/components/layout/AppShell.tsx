import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Github,
  LayoutDashboard,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { SITE_REPO_URL } from '../../config/site';
import { getRunIdentity } from '../../config/palette';
import { THEMES, type ThemeId } from '../../config/themes';
import {
  filterTopicsByQuery,
  getEmptyStatusText,
  getGuideSections,
  getReleaseForTrack,
  getTopicModules,
  getTopicReleases,
  getTrackCountLabel,
  isPresentationTrack,
  resolveActiveScoringSet,
  resolveTrack,
  type GuideSectionId,
} from '../../data/selectors';
import {
  buildHashHref,
  type RouteState,
  type TopicTab,
} from '../../hooks/useHashRouter';
import {
  DIALOG_LIGHT_DISMISS_ATTR,
  useModalDialog,
} from '../../hooks/useModalDialog';
import type { ContentBundle, Topic } from '../../types/content';

export type TopicAddonAction = 'blind' | 'curtain' | 'local-run' | 'agent-prompts';

interface AppShellProps {
  bundle: ContentBundle;
  route: RouteState;
  theme: ThemeId;
  onThemeChange: (next: ThemeId) => void;
  navQuery: string;
  onNavQueryChange: (q: string) => void;
  onNavigate: (
    next: RouteState,
    options?: { replace?: boolean; preserveScroll?: boolean }
  ) => void;
  onOpenAddon?: (addon: TopicAddonAction, topicId: string, trackId: string) => void;
  onOpenNewLocalTopic?: () => void;
  onOpenExportModal?: () => void;
  onDeleteLocalTopic?: (topic: Topic) => void;
  children: React.ReactNode;
}

const SIDEBAR_WIDTH_KEY = 'personal-bench:sidebar-w:v1';
const SIDEBAR_COLLAPSED_KEY = 'personal-bench:sidebar-collapsed:v1';
const DEFAULT_SIDEBAR_WIDTH = 256;

function readSavedSidebarWidth(): number {
  try {
    const raw = Number(window.localStorage.getItem(SIDEBAR_WIDTH_KEY));
    if (Number.isFinite(raw) && raw >= 200 && raw <= 380) return Math.round(raw);
  } catch {
    // ignore
  }
  return DEFAULT_SIDEBAR_WIDTH;
}

function readSavedCollapsed(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === '1';
  } catch {
    return false;
  }
}

export const AppShell: React.FC<AppShellProps> = ({
  bundle,
  route,
  theme,
  onThemeChange,
  navQuery,
  onNavQueryChange,
  onNavigate,
  onOpenAddon,
  onOpenNewLocalTopic,
  onOpenExportModal,
  onDeleteLocalTopic,
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileDrawerRef = useModalDialog(mobileMenuOpen, () => setMobileMenuOpen(false));
  const [sidebarWidth, setSidebarWidth] = useState<number>(readSavedSidebarWidth);
  const [collapsed, setCollapsed] = useState<boolean>(readSavedCollapsed);
  const [isResizing, setIsResizing] = useState(false);

  const isTopicRoute =
    route.page === 'topic' || route.page === 'compare' || route.page === 'result';
  const activeTopicId = isTopicRoute ? route.topicId : undefined;

  // 钻取式侧栏层级：进入课题自动钻入二级菜单，可点「返回题目索引」切回一级
  const [sidebarLevel, setSidebarLevel] = useState<'index' | 'topic'>(() =>
    isTopicRoute ? 'topic' : 'index'
  );

  useEffect(() => {
    setSidebarLevel(isTopicRoute ? 'topic' : 'index');
  }, [isTopicRoute, activeTopicId]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_WIDTH_KEY, String(sidebarWidth));
    } catch {
      // ignore
    }
  }, [sidebarWidth]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, collapsed ? '1' : '0');
    } catch {
      // ignore
    }
  }, [collapsed]);

  // Ctrl+B / Cmd+B 快捷键收放侧栏
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const filteredTopics = useMemo(
    () => filterTopicsByQuery(bundle.topics, navQuery),
    [bundle.topics, navQuery]
  );

  const currentTopic = useMemo(() => {
    if (!activeTopicId) return bundle.topics[0];
    return bundle.topics.find((t) => t.id === activeTopicId) ?? bundle.topics[0];
  }, [bundle.topics, activeTopicId]);

  const currentTrack = useMemo(() => {
    if (!currentTopic) return undefined;
    const reqTrack = isTopicRoute ? route.trackId : undefined;
    return resolveTrack(currentTopic, reqTrack, bundle.releases);
  }, [currentTopic, isTopicRoute, route, bundle.releases]);

  const currentRelease = useMemo(() => {
    if (!currentTopic || !currentTrack) return undefined;
    return getReleaseForTrack(bundle, currentTopic.id, currentTrack.id);
  }, [bundle, currentTopic, currentTrack]);

  const activeSetId =
    isTopicRoute && 'setId' in route ? route.setId : undefined;
  const { activeSet } = useMemo(
    () => resolveActiveScoringSet(currentRelease, activeSetId),
    [currentRelease, activeSetId]
  );

  const currentIsPresentation = Boolean(currentTrack) && isPresentationTrack(currentTrack);

  const currentTopicTab: TopicTab = useMemo(() => {
    if (route.page === 'topic') {
      if (route.tab) return route.tab;
      return currentRelease ? 'works' : 'guide';
    }
    if (route.page === 'result') {
      if (route.from === 'scores' && !currentIsPresentation) return 'scores';
      return 'works';
    }
    return 'works';
  }, [route, currentRelease, currentIsPresentation]);

  const guideSections = useMemo(
    () =>
      currentTopic && currentTrack
        ? getGuideSections(currentTopic, currentTrack)
        : [],
    [currentTopic, currentTrack]
  );

  const [activeGuideSection, setActiveGuideSection] = useState<GuideSectionId>('guide-prompt');

  useEffect(() => {
    if (route.page === 'topic' && route.section) {
      const matched = guideSections.find((s) => s.id === route.section);
      if (matched) {
        setActiveGuideSection(matched.id);
        return;
      }
    }
    if (guideSections.length > 0) {
      setActiveGuideSection(guideSections[0].id);
    }
  }, [currentTopic?.id, currentTrack?.id, route, guideSections]);

  // 平铺「课题与复现」滚动高亮：按可视区顶部 140px 基准线跟踪当前所在分节
  useEffect(() => {
    if (
      route.page !== 'topic' ||
      currentTopicTab !== 'guide' ||
      guideSections.length === 0
    ) {
      return;
    }

    let rafId = 0;
    const syncActiveSection = () => {
      rafId = 0;
      const nearBottom =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 24;
      if (nearBottom) {
        setActiveGuideSection(guideSections[guideSections.length - 1].id);
        return;
      }
      let current: GuideSectionId = guideSections[0].id;
      for (const sec of guideSections) {
        const el = document.getElementById(sec.id);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= 140) {
          current = sec.id;
        }
      }
      setActiveGuideSection(current);
    };

    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(syncActiveSection);
    };

    syncActiveSection();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [route.page, currentTopicTab, currentTopic?.id, currentTrack?.id, guideSections]);

  const jumpToGuideSection = (sectionId: GuideSectionId) => {
    if (!currentTopic || !currentTrack) return;
    setMobileMenuOpen(false);
    setActiveGuideSection(sectionId);

    if (route.page === 'topic' && currentTopicTab === 'guide') {
      const el = document.getElementById(sectionId);
      if (el) {
        const prefersReduced =
          typeof window !== 'undefined' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        el.scrollIntoView({
          behavior: prefersReduced ? 'auto' : 'smooth',
          block: 'start',
        });
      }
      return;
    }

    onNavigate(
      {
        page: 'topic',
        topicId: currentTopic.id,
        trackId: currentTrack.id,
        tab: 'guide',
        setId: activeSet?.id,
        section: sectionId,
      },
      { preserveScroll: true }
    );
  };

  // 液态高亮滑块位置计算
  const drillListRef = useRef<HTMLDivElement>(null);
  const [pillRect, setPillRect] = useState<{ top: number; height: number } | null>(null);

  useLayoutEffect(() => {
    if (sidebarLevel !== 'topic') return;
    const updatePill = () => {
      const container = drillListRef.current;
      if (!container) return;
      const activeBtn = container.querySelector<HTMLElement>(
        `[data-drill-tab="${currentTopicTab}"]`
      );
      if (activeBtn) {
        setPillRect({ top: activeBtn.offsetTop, height: activeBtn.offsetHeight });
      }
    };
    updatePill();
    const timer = window.setTimeout(updatePill, 150);
    return () => window.clearTimeout(timer);
  }, [
    sidebarLevel,
    currentTopicTab,
    currentTopic?.id,
    currentTrack?.id,
    currentRelease?.scoringSets.length,
    guideSections.length,
  ]);

  const closeAndNavigate = (
    next: RouteState,
    options?: { replace?: boolean; preserveScroll?: boolean }
  ) => {
    setMobileMenuOpen(false);
    onNavigate(next, options);
  };

  // 拖拽调整侧栏宽度
  const handleResizePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    document.body.classList.add('pb-resizing');
    setIsResizing(true);

    const onMove = (ev: PointerEvent) => {
      if (ev.clientX < 120) {
        setCollapsed(true);
        cleanup();
        return;
      }
      setCollapsed(false);
      setSidebarWidth(Math.max(200, Math.min(380, Math.round(ev.clientX))));
    };
    const cleanup = () => {
      document.body.classList.remove('pb-resizing');
      setIsResizing(false);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', cleanup);
      window.removeEventListener('pointercancel', cleanup);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', cleanup);
    window.addEventListener('pointercancel', cleanup);
  };

  const currentThemeMeta = THEMES.find((t) => t.id === theme) ?? THEMES[0];
  const canCompareCurrent = (currentRelease?.runs.length ?? 0) >= 2;
  const hasCurrentInsights = Boolean(
    currentRelease?.runs.some(
      (r) => (r.pipeline?.length ?? 0) > 0 || Boolean(r.tradeoffs) || Boolean(r.approach)
    )
  );
  const workbenchEnabled = Boolean(bundle.workbench?.enabled);
  // 模块页签随课题的数据能力变化：展示型课题没有「评测与对比」，另外两个模块换名
  const currentModules = currentTrack ? getTopicModules(currentTrack) : [];
  const moduleLabelOf = (id: 'works' | 'scores' | 'guide') =>
    currentModules.find((m) => m.id === id)?.label ?? '';

  const currentResultLabel = useMemo(() => {
    if (route.page !== 'result' || !currentRelease) return undefined;
    const found = currentRelease.runs.find((r) => r.id === route.runId);
    if (!found) return undefined;
    const useCombo =
      currentRelease.scoringSets.length === 0 ||
      Boolean(found.pipeline?.length) ||
      Boolean(found.approach);
    return useCombo ? found.combo : getRunIdentity(found).primaryTitle;
  }, [route, currentRelease]);

  const renderSidebarInner = (isMobileDrawer: boolean) => (
    <div
      className="flex h-full flex-col"
      style={{
        backgroundColor: 'var(--bg-rail)',
        borderRight: 'var(--border-w) solid var(--border-card)',
        width: isMobileDrawer ? '100%' : `${sidebarWidth}px`,
      }}
    >
      {/* Brand Header */}
      <div
        className="px-3.5 py-3.5 flex items-center justify-between gap-2 shrink-0"
        style={{ borderBottom: '1px solid var(--border-hairline)' }}
      >
        <a
          href={buildHashHref({ page: 'catalog' })}
          onClick={(e) => {
            e.preventDefault();
            setSidebarLevel('index');
            closeAndNavigate({ page: 'catalog' });
          }}
          className="flex items-center gap-2.5 min-w-0"
        >
          <div
            className="h-7 w-7 flex items-center justify-center font-mono-tabular text-[11px] font-bold tracking-tighter relative shrink-0"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--accent-ink)',
              borderRadius: 'var(--radius-sm)',
            }}
          >
            PB
            <span
              className="absolute right-1 top-1.5 bottom-1.5 w-[2px]"
              style={{ backgroundColor: 'var(--dot-primary)' }}
            />
          </div>
          <div className="min-w-0">
            <div
              className="text-sm font-bold tracking-tight leading-tight truncate"
              style={{ color: 'var(--ink-primary)' }}
            >
              PersonalBench
            </div>
            <div
              className="text-[11px] leading-tight mt-0.5 truncate"
              style={{ color: 'var(--ink-muted)' }}
            >
              AI 课题作品展
            </div>
          </div>
        </a>

        <div className="flex items-center gap-1 shrink-0">
          <a
            href={SITE_REPO_URL}
            target="_blank"
            rel="noreferrer noopener"
            aria-label="GitHub 仓库"
            title="GitHub 仓库"
            className="h-7 w-7 flex items-center justify-center rounded-md transition-colors hover:bg-[var(--bg-hover)]"
            style={{ color: 'var(--ink-muted)' }}
          >
            <Github className="h-3.5 w-3.5" />
          </a>

          {isMobileDrawer ? (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="h-7 w-7 flex items-center justify-center rounded-md hover:bg-[var(--bg-hover)] cursor-pointer"
              style={{ color: 'var(--ink-muted)' }}
              aria-label="关闭导航菜单"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              title="收起侧边栏 (Ctrl+B)"
              aria-label="收起侧边栏"
              className="h-7 w-7 flex items-center justify-center rounded-md hover:bg-[var(--bg-hover)] cursor-pointer"
              style={{ color: 'var(--ink-muted)' }}
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Dual-Track Horizontal Drill-down Viewport */}
      <nav aria-label="站点主导航" className="pb-drill-viewport flex-1 min-h-0">
        <div
          className={`pb-drill-track ${sidebarLevel === 'topic' && currentTopic ? 'level-topic' : ''}`}
        >
          {/* ========== PANE 1: 题目索引菜单 ========== */}
          <div className="pb-drill-pane pb-pane-index px-2.5 py-3 flex flex-col">
            <div className="space-y-1">
              <a
                href={buildHashHref({ page: 'home' })}
                onClick={(e) => {
                  e.preventDefault();
                  closeAndNavigate({ page: 'home' });
                }}
                className="flex items-center justify-between px-2.5 py-2 text-[13.5px] font-semibold transition-colors"
                style={{
                  borderRadius: 'var(--radius-md)',
                  backgroundColor:
                    route.page === 'home' ? 'var(--accent-primary)' : 'transparent',
                  color:
                    route.page === 'home' ? 'var(--accent-ink)' : 'var(--ink-secondary)',
                }}
              >
                <span className="flex items-center gap-2">
                  <LayoutDashboard className="h-4 w-4 opacity-80" />
                  评测总览
                </span>
              </a>

              <a
                href={buildHashHref({ page: 'catalog' })}
                onClick={(e) => {
                  e.preventDefault();
                  closeAndNavigate({ page: 'catalog' });
                }}
                className="flex items-center justify-between px-2.5 py-2 text-[13.5px] font-semibold transition-colors"
                style={{
                  borderRadius: 'var(--radius-md)',
                  backgroundColor:
                    route.page === 'catalog' ? 'var(--accent-primary)' : 'transparent',
                  color:
                    route.page === 'catalog' ? 'var(--accent-ink)' : 'var(--ink-secondary)',
                }}
              >
                <span className="flex items-center gap-2">
                  <BookOpen className="h-4 w-4 opacity-80" />
                  题库总览
                </span>
                <span className="font-mono-tabular text-xs opacity-75">
                  {bundle.topics.length}
                </span>
              </a>
            </div>

            <div className="mt-5">
              <div className="px-2 mb-2 flex items-center justify-between gap-2">
                <span
                  className="text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  题目索引 ({bundle.topics.length})
                </span>
                {workbenchEnabled && onOpenNewLocalTopic && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenNewLocalTopic();
                    }}
                    className="pb-btn-secondary inline-flex items-center gap-1 px-2 py-0.5 text-[11.5px] font-semibold cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                    新建
                  </button>
                )}
              </div>

              <div className="px-0.5 mb-2.5">
                <div className="relative">
                  <Search
                    className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    style={{ color: 'var(--ink-muted)' }}
                  />
                  <input
                    type="search"
                    value={navQuery}
                    onChange={(e) => onNavQueryChange(e.target.value)}
                    placeholder="过滤题号或名称..."
                    aria-label="按课题编号或名称搜索"
                    className="w-full pl-8 pr-2.5 py-1.5 text-[13px]"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--ink-primary)',
                      border: 'var(--border-w) solid var(--border-card)',
                      borderRadius: 'var(--radius-md)',
                    }}
                  />
                </div>
              </div>

              <div className="space-y-1">
                {filteredTopics.map((topic) => {
                  const isActive = activeTopicId === topic.id;
                  const topicReleases = getTopicReleases(bundle, topic.id);
                  const primaryRelease = topicReleases[0];
                  const hasDraft = primaryRelease?.status === 'draft';
                  const hasPublished = primaryRelease?.status === 'published';

                  return (
                    <a
                      key={topic.id}
                      href={buildHashHref({
                        page: 'topic',
                        topicId: topic.id,
                        trackId: primaryRelease?.trackId,
                      })}
                      onClick={(e) => {
                        e.preventDefault();
                        setSidebarLevel('topic');
                        closeAndNavigate({
                          page: 'topic',
                          topicId: topic.id,
                          trackId: primaryRelease?.trackId,
                        });
                      }}
                      className="block px-2.5 py-2 transition-colors hover:bg-[var(--bg-hover)]"
                      style={{
                        borderRadius: 'var(--radius-md)',
                        backgroundColor: isActive ? 'var(--bg-surface)' : 'transparent',
                        border: isActive
                          ? 'var(--border-w) solid var(--border-card)'
                          : 'var(--border-w) solid transparent',
                      }}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="font-mono-tabular text-[11px] font-bold px-1.5 py-0.5 shrink-0"
                          style={{
                            borderRadius: 'var(--radius-sm)',
                            backgroundColor: isActive
                              ? 'var(--accent-primary)'
                              : 'var(--pill-bg)',
                            color: isActive ? 'var(--accent-ink)' : 'var(--ink-primary)',
                          }}
                        >
                          {topic.id}
                        </span>
                        <span
                          className="text-[13.5px] font-semibold truncate"
                          style={{ color: 'var(--ink-primary)' }}
                        >
                          {topic.title}
                        </span>
                        {topic.isDemo ? (
                          <span
                            className="ml-auto px-1.5 py-0.5 text-[10px] font-bold shrink-0"
                            style={{
                              borderRadius: 'var(--radius-sm)',
                              backgroundColor: 'var(--draft-bg)',
                              color: 'var(--draft-ink)',
                              border: '1px solid var(--draft-border)',
                            }}
                          >
                            示例
                          </span>
                        ) : topic.source === 'local' ? (
                          <span
                            className="ml-auto px-1.5 py-0.5 text-[10px] font-bold shrink-0"
                            style={{
                              borderRadius: 'var(--radius-sm)',
                              backgroundColor: 'var(--local-bg)',
                              color: 'var(--local-ink)',
                              border: '1px solid var(--local-border)',
                            }}
                          >
                            本地
                          </span>
                        ) : null}
                      </div>

                      <div
                        className="mt-1 flex items-center justify-between text-[11.5px] pl-0.5"
                        style={{ color: 'var(--ink-muted)' }}
                      >
                        <span>{getTrackCountLabel(topic)}</span>
                        {topic.isDemo ? (
                          <span style={{ color: 'var(--draft-ink)' }} className="font-medium">
                            结构演示
                          </span>
                        ) : hasPublished ? (
                          <span style={{ color: 'var(--pass-ink)' }} className="font-medium">
                            已发布结果
                          </span>
                        ) : hasDraft ? (
                          <span style={{ color: 'var(--draft-ink)' }} className="font-medium">
                            候选草稿
                          </span>
                        ) : (
                          <span>{getEmptyStatusText(topic)}</span>
                        )}
                      </div>
                    </a>
                  );
                })}

                {filteredTopics.length === 0 && (
                  <div
                    role="status"
                    className="px-3 py-5 text-center text-xs border border-dashed"
                    style={{
                      color: 'var(--ink-muted)',
                      borderColor: 'var(--border-card)',
                      borderRadius: 'var(--radius-md)',
                    }}
                  >
                    未找到匹配课题
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* ========== PANE 2: 当前课题专属二级导航（占满侧栏） ========== */}
          <div className="pb-drill-pane pb-pane-topic px-2.5 py-3 flex flex-col">
            <button
              type="button"
              onClick={() => setSidebarLevel('index')}
              className="pb-btn-secondary w-full flex items-center gap-2 px-2.5 py-2 text-[13px] font-semibold mb-3.5 cursor-pointer group"
            >
              <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
              <span>返回题目索引</span>
            </button>

            {currentTopic && currentTrack && (
              <>
                {/* Current Topic Header + Track Switcher */}
                <div
                  className="px-1.5 pb-3.5 mb-3"
                  style={{ borderBottom: 'var(--head-rule)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className="font-mono-tabular text-[11px] font-bold px-1.5 py-0.5"
                        style={{
                          borderRadius: 'var(--radius-sm)',
                          backgroundColor: 'var(--accent-primary)',
                          color: 'var(--accent-ink)',
                        }}
                      >
                        {currentTopic.id}
                      </span>
                      {currentTopic.isDemo ? (
                        <span
                          className="px-1.5 py-0.5 text-[10.5px] font-bold"
                          style={{
                            borderRadius: 'var(--radius-sm)',
                            backgroundColor: 'var(--draft-bg)',
                            color: 'var(--draft-ink)',
                            border: '1px solid var(--draft-border)',
                          }}
                        >
                          结构示例
                        </span>
                      ) : currentTopic.source === 'local' ? (
                        <span
                          className="px-1.5 py-0.5 text-[10.5px] font-bold"
                          style={{
                            borderRadius: 'var(--radius-sm)',
                            backgroundColor: 'var(--local-bg)',
                            color: 'var(--local-ink)',
                            border: '1px solid var(--local-border)',
                          }}
                        >
                          本地私有
                        </span>
                      ) : (
                        <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                          公开课题
                        </span>
                      )}
                    </div>

                    {workbenchEnabled &&
                      currentTopic.source === 'local' &&
                      !currentTopic.isDemo &&
                      onDeleteLocalTopic && (
                        <button
                          type="button"
                          onClick={() => onDeleteLocalTopic(currentTopic)}
                          title="删除该本地课题"
                          aria-label="删除该本地课题"
                          className="p-1 rounded hover:bg-[var(--fail-bg)] cursor-pointer"
                          style={{ color: 'var(--fail-ink)' }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                  </div>

                  <div
                    className="mt-1.5 mb-2.5 text-[15px] font-bold leading-snug"
                    style={{ color: 'var(--ink-primary)' }}
                  >
                    {currentTopic.title}
                  </div>

                  {currentTopic.tracks.length > 1 && (
                    <div className="flex flex-wrap gap-1.5">
                      {currentTopic.tracks.map((tr) => {
                        const active = tr.id === currentTrack.id;
                        return (
                          <button
                            key={tr.id}
                            type="button"
                            onClick={() =>
                              closeAndNavigate(
                                {
                                  page: 'topic',
                                  topicId: currentTopic.id,
                                  trackId: tr.id,
                                  tab: currentTopicTab,
                                },
                                { preserveScroll: true }
                              )
                            }
                            className="px-2 py-0.5 font-mono-tabular text-[11.5px] font-bold cursor-pointer transition-colors"
                            style={{
                              borderRadius: 'var(--radius-sm)',
                              border: 'var(--border-w) solid var(--border-card)',
                              backgroundColor: active
                                ? 'var(--accent-primary)'
                                : 'var(--bg-surface)',
                              color: active ? 'var(--accent-ink)' : 'var(--ink-secondary)',
                            }}
                          >
                            {tr.id} 档
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Full-height Secondary Module Menu with Liquid Sliding Pill */}
                <div
                  ref={drillListRef}
                  className="relative flex flex-col gap-1"
                  aria-label={`${currentTopic.id} 页内导航`}
                >
                  {pillRect && (
                    <div
                      aria-hidden="true"
                      className="pb-active-pill"
                      style={{
                        transform: `translateY(${pillRect.top}px)`,
                        height: `${pillRect.height}px`,
                      }}
                    />
                  )}

                  <button
                    type="button"
                    data-drill-tab="works"
                    onClick={() =>
                      closeAndNavigate(
                        {
                          page: 'topic',
                          topicId: currentTopic.id,
                          trackId: currentTrack.id,
                          tab: 'works',
                          setId: activeSet?.id,
                        },
                        { preserveScroll: true }
                      )
                    }
                    className="relative z-10 flex items-center justify-between w-full px-3 py-2.5 text-sm text-left cursor-pointer"
                    style={{
                      color:
                        currentTopicTab === 'works'
                          ? 'var(--ink-primary)'
                          : 'var(--ink-secondary)',
                      fontWeight: currentTopicTab === 'works' ? 700 : 500,
                    }}
                  >
                    <span>{moduleLabelOf('works')}</span>
                    <span
                      className="font-mono-tabular text-xs"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      {currentRelease
                        ? `${currentRelease.runs.length} 份`
                        : currentIsPresentation
                          ? '暂无'
                          : '待发布'}
                    </span>
                  </button>

                  {/* 展示型课题没有评测模块：按钮与其下的评委切换一并隐藏 */}
                  {!currentIsPresentation && (
                    <>
                  <button
                    type="button"
                    data-drill-tab="scores"
                    onClick={() =>
                      closeAndNavigate(
                        {
                          page: 'topic',
                          topicId: currentTopic.id,
                          trackId: currentTrack.id,
                          tab: 'scores',
                          setId: activeSet?.id,
                        },
                        { preserveScroll: true }
                      )
                    }
                    className="relative z-10 flex items-center justify-between w-full px-3 py-2.5 text-sm text-left cursor-pointer"
                    style={{
                      color:
                        currentTopicTab === 'scores'
                          ? 'var(--ink-primary)'
                          : 'var(--ink-secondary)',
                      fontWeight: currentTopicTab === 'scores' ? 700 : 500,
                    }}
                  >
                    <span>评测与对比</span>
                    <span
                      className="font-mono-tabular text-xs"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      {currentRelease
                        ? currentRelease.scoringSets.length > 0
                          ? `${currentRelease.scoringSets.length} 评委`
                          : hasCurrentInsights
                            ? '方案剖析'
                            : '对照'
                        : '—'}
                    </span>
                  </button>

                  {/* Sub-anchors: independent scoring sets switcher */}
                  {currentRelease && currentRelease.scoringSets.length > 0 && (
                    <div
                      className={`pb-sub-collapse ${
                        currentTopicTab === 'scores' ? 'open' : ''
                      }`}
                    >
                      <div className="pb-sub-collapse-inner">
                        <div
                          className="ml-3.5 pl-2.5 my-1 flex flex-col gap-0.5"
                          style={{ borderLeft: '1.5px solid var(--border-card)' }}
                        >
                          {currentRelease.scoringSets.map((s) => {
                            const isCur = s.id === activeSet?.id;
                            const isPrimary = s.id === currentRelease.primarySetId;
                            return (
                              <button
                                key={s.id}
                                type="button"
                                onClick={() =>
                                  closeAndNavigate(
                                    {
                                      page: 'topic',
                                      topicId: currentTopic.id,
                                      trackId: currentTrack.id,
                                      tab: 'scores',
                                      setId: s.id,
                                    },
                                    { preserveScroll: true }
                                  )
                                }
                                className="text-left px-2 py-1 text-xs rounded hover:bg-[var(--bg-hover)] cursor-pointer truncate"
                                style={{
                                  color: isCur
                                    ? 'var(--ink-primary)'
                                    : 'var(--ink-muted)',
                                  fontWeight: isCur ? 700 : 500,
                                }}
                              >
                                {s.judge}
                                {currentRelease.primarySetId
                                  ? isPrimary
                                    ? '（主）'
                                    : '（补充）'
                                  : '（候选）'}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                    </>
                  )}

                  <button
                    type="button"
                    data-drill-tab="guide"
                    onClick={() =>
                      closeAndNavigate(
                        {
                          page: 'topic',
                          topicId: currentTopic.id,
                          trackId: currentTrack.id,
                          tab: 'guide',
                          setId: activeSet?.id,
                        },
                        { preserveScroll: true }
                      )
                    }
                    className="relative z-10 flex items-center justify-between w-full px-3 py-2.5 text-sm text-left cursor-pointer"
                    style={{
                      color:
                        currentTopicTab === 'guide'
                          ? 'var(--ink-primary)'
                          : 'var(--ink-secondary)',
                      fontWeight: currentTopicTab === 'guide' ? 700 : 500,
                    }}
                  >
                    <span>{moduleLabelOf('guide')}</span>
                    <span
                      className="font-mono-tabular text-xs"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      {currentIsPresentation ? '展示型' : 'Prompt'}
                    </span>
                  </button>

                  {/* Sub-anchors: 「课题与复现」平铺分节目录（展示型课题不显示） */}
                  {!currentIsPresentation && guideSections.length > 0 && (
                    <div
                      className={`pb-sub-collapse ${
                        currentTopicTab === 'guide' ? 'open' : ''
                      }`}
                    >
                      <div className="pb-sub-collapse-inner">
                        <div
                          className="ml-3.5 pl-2.5 my-1 flex flex-col gap-0.5"
                          style={{ borderLeft: '1.5px solid var(--border-card)' }}
                        >
                          {guideSections.map((sec) => {
                            const isCur = activeGuideSection === sec.id;
                            return (
                              <button
                                key={sec.id}
                                type="button"
                                onClick={() => jumpToGuideSection(sec.id)}
                                aria-current={isCur ? 'location' : undefined}
                                className="text-left px-2 py-1 text-xs rounded hover:bg-[var(--bg-hover)] cursor-pointer truncate transition-colors"
                                style={{
                                  color: isCur
                                    ? 'var(--ink-primary)'
                                    : 'var(--ink-muted)',
                                  fontWeight: isCur ? 700 : 500,
                                  backgroundColor: isCur ? 'var(--bg-hover)' : 'transparent',
                                }}
                              >
                                {sec.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* 工具箱（按实际可用能力自动挂载） */}
                {(canCompareCurrent || workbenchEnabled) && (
                  <div
                    className="mt-auto pt-4 flex flex-col gap-1.5"
                    style={{ borderTop: '1px solid var(--border-hairline)' }}
                  >
                    <div
                      className="px-2 pb-0.5 text-[11px] font-bold tracking-wider"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      工具箱
                    </div>

                    {canCompareCurrent && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setMobileMenuOpen(false);
                            onOpenAddon?.('blind', currentTopic.id, currentTrack.id);
                          }}
                          className="pb-btn-secondary w-full flex items-center justify-between px-2.5 py-2 text-[13px] font-semibold cursor-pointer"
                        >
                          <span className="flex items-center gap-2">
                            <span
                              className="h-2 w-2 rounded-full shrink-0"
                              style={{ backgroundColor: 'var(--dot-primary)' }}
                            />
                            盲测 PK
                          </span>
                          <span className="font-mono-tabular text-[11px] opacity-65">↗</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setMobileMenuOpen(false);
                            onOpenAddon?.('curtain', currentTopic.id, currentTrack.id);
                          }}
                          className="pb-btn-secondary w-full flex items-center justify-between px-2.5 py-2 text-[13px] font-semibold cursor-pointer"
                        >
                          <span className="flex items-center gap-2">
                            <span
                              className="h-2 w-2 rounded-full shrink-0"
                              style={{ backgroundColor: 'var(--dot-primary)' }}
                            />
                            拉帘 / 并排对比
                          </span>
                          <span className="font-mono-tabular text-[11px] opacity-65">↗</span>
                        </button>
                      </>
                    )}

                    {workbenchEnabled && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setMobileMenuOpen(false);
                            onOpenAddon?.('agent-prompts', currentTopic.id, currentTrack.id);
                          }}
                          className="pb-btn-secondary w-full flex items-center justify-between px-2.5 py-2 text-[13px] font-semibold cursor-pointer"
                        >
                          <span className="flex items-center gap-2">
                            <span
                              className="h-2 w-2 rounded-full shrink-0"
                              style={{ backgroundColor: 'var(--dot-local)' }}
                            />
                            Agent 提示词 / Skill
                          </span>
                          <span className="font-mono-tabular text-[11px] opacity-65">⌘</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setMobileMenuOpen(false);
                            onOpenAddon?.('local-run', currentTopic.id, currentTrack.id);
                          }}
                          className="pb-btn-secondary w-full flex items-center justify-between px-2.5 py-2 text-[13px] font-semibold cursor-pointer"
                        >
                          <span className="flex items-center gap-2">
                            <span
                              className="h-2 w-2 rounded-full shrink-0"
                              style={{ backgroundColor: 'var(--dot-local)' }}
                            />
                            本机运行 (ACP/CLI)
                          </span>
                          <span className="font-mono-tabular text-[11px] opacity-65">▶</span>
                        </button>
                      </>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </nav>

      {/* Quiet Sidebar Footer: Theme switcher (local studio) + Local Export */}
      <div
        className="px-3 py-2.5 flex items-center justify-between gap-2 text-xs shrink-0"
        style={{
          borderTop: '1px solid var(--border-hairline)',
          backgroundColor: 'var(--bg-foot)',
          color: 'var(--ink-muted)',
        }}
        title={bundle.preview ? bundle.sourceLabel : '公开静态档案视图'}
      >
        {workbenchEnabled ? (
          <div className="flex items-center gap-1.5" role="group" aria-label="切换界面主题">
            {THEMES.map((item) => {
              const active = item.id === theme;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onThemeChange(item.id)}
                  title={`${item.label}：${item.description}`}
                  aria-label={`切换主题：${item.label}`}
                  aria-pressed={active}
                  className="h-3.5 w-3.5 rounded-full cursor-pointer transition-transform"
                  style={{
                    backgroundColor: item.dotColor,
                    border: `1.5px solid ${active ? 'var(--ink-primary)' : item.ringColor}`,
                    transform: active ? 'scale(1.22)' : 'scale(1)',
                    boxShadow: active ? '0 0 0 2px var(--bg-foot)' : 'none',
                  }}
                />
              );
            })}
          </div>
        ) : (
          <span className="text-[11px] truncate">
            {currentThemeMeta.label} · {bundle.preview ? '预览版' : '公开档案'}
          </span>
        )}

        <div className="flex items-center gap-2 shrink-0">
          {!isMobileDrawer && isResizing && (
            <span className="font-mono-tabular text-[11px] opacity-85">
              {sidebarWidth}px
            </span>
          )}
          {workbenchEnabled && onOpenExportModal ? (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenExportModal();
              }}
              className="font-semibold underline underline-offset-2 cursor-pointer"
              style={{ color: 'var(--ink-primary)' }}
            >
              导出公开包
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );

  return (
    <div
      className="min-h-screen flex"
      style={{ color: 'var(--ink-primary)' }}
    >
      <a href="#main-content" className="pb-skip-link">
        跳到正文
      </a>

      {/* Desktop Collapsible & Resizable Sticky Sidebar */}
      <aside
        className="pb-sidebar-wrap hidden lg:flex shrink-0 sticky top-0 h-screen relative"
        style={{
          width: collapsed ? 0 : `${sidebarWidth}px`,
          opacity: collapsed ? 0 : 1,
          pointerEvents: collapsed ? 'none' : 'auto',
          overflow: 'hidden',
        }}
      >
        {renderSidebarInner(false)}
        {!collapsed && (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="拖拽调整侧边栏宽度，双击恢复默认宽度"
            title="拖拽调整宽度，双击恢复 256px"
            onPointerDown={handleResizePointerDown}
            onDoubleClick={() => {
              setCollapsed(false);
              setSidebarWidth(DEFAULT_SIDEBAR_WIDTH);
            }}
            className="absolute top-0 right-0 bottom-0 w-1.5 cursor-col-resize z-20 group"
          >
            <span className="block h-full w-[2px] ml-auto bg-transparent group-hover:bg-[var(--accent-primary)] transition-colors" />
          </div>
        )}
      </aside>

      {/* Mobile Drawer Overlay (native top-layer <dialog>) */}
      <dialog
        ref={mobileDrawerRef}
        aria-label="站点课题目录与导航"
        className="pb-native-dialog pb-dialog-drawer lg:hidden"
        {...DIALOG_LIGHT_DISMISS_ATTR}
      >
        {mobileMenuOpen && (
          <div className="w-full h-full shadow-2xl">
            {renderSidebarInner(true)}
          </div>
        )}
      </dialog>

      {/* Main Content Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Sticky Top Header */}
        <header
          className="lg:hidden sticky top-0 z-30 flex items-center justify-between gap-2 px-4 py-2.5"
          style={{
            backgroundColor: 'var(--bg-rail)',
            borderBottom: '1px solid var(--border-hairline)',
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="pb-btn-secondary p-1.5 shrink-0 cursor-pointer"
              aria-label="打开课题目录与导航"
            >
              <Menu className="h-4 w-4" />
            </button>
            <a
              href={buildHashHref({ page: 'catalog' })}
              onClick={(e) => {
                e.preventDefault();
                onNavigate({ page: 'catalog' });
              }}
              className="font-bold text-[15px] tracking-tight truncate"
              style={{ color: 'var(--ink-primary)' }}
            >
              PersonalBench
            </a>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={buildHashHref({ page: 'catalog' })}
              onClick={(e) => {
                e.preventDefault();
                onNavigate({ page: 'catalog' });
              }}
              className="pb-btn-secondary px-2.5 py-1 text-xs font-semibold"
            >
              题库 ({bundle.topics.length})
            </a>
          </div>
        </header>

        {/* Desktop Minimal Canvas Bar (Shows expand control + quick pills when sidebar collapsed) */}
        <div
          className="hidden lg:flex items-center justify-between gap-3 px-8 py-2.5 text-xs"
          style={{
            borderBottom: '1px solid var(--border-hairline)',
            color: 'var(--ink-muted)',
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
            {collapsed && (
              <button
                type="button"
                onClick={() => setCollapsed(false)}
                title="展开侧边栏 (Ctrl+B)"
                className="pb-btn-secondary inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold cursor-pointer"
              >
                <PanelLeftOpen className="h-3.5 w-3.5" />
                <span>展开侧栏</span>
              </button>
            )}

            <div className="flex items-center gap-1.5 min-w-0">
              <button
                type="button"
                onClick={() => {
                  setSidebarLevel('index');
                  onNavigate({ page: 'catalog' });
                }}
                className="hover:underline cursor-pointer"
                style={{ color: 'var(--ink-muted)' }}
              >
                题库
              </button>
              {isTopicRoute && currentTopic && currentTrack && (
                <>
                  <span>/</span>
                  {route.page === 'topic' ? (
                    <span
                      className="font-semibold truncate"
                      style={{ color: 'var(--ink-primary)' }}
                    >
                      {currentTopic.id} {currentTopic.title}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate({
                          page: 'topic',
                          topicId: currentTopic.id,
                          trackId: currentTrack.id,
                          tab: currentTopicTab,
                          setId: activeSet?.id,
                        })
                      }
                      className="hover:underline truncate cursor-pointer"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      {currentTopic.id} {currentTopic.title}
                    </button>
                  )}
                  {currentTopic.tracks.length > 1 && (
                    <>
                      <span>/</span>
                      <span className="font-mono-tabular">{currentTrack.id} 档</span>
                    </>
                  )}
                  {route.page === 'result' && currentResultLabel && (
                    <>
                      <span>/</span>
                      <span
                        className="font-semibold truncate"
                        style={{ color: 'var(--ink-primary)' }}
                      >
                        {currentResultLabel}
                      </span>
                    </>
                  )}
                </>
              )}
            </div>

            {collapsed && isTopicRoute && currentTopic && currentTrack && (
              <div className="inline-flex items-center gap-1 ml-2">
                {currentModules.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      onNavigate(
                        {
                          page: 'topic',
                          topicId: currentTopic.id,
                          trackId: currentTrack.id,
                          tab: item.id,
                          setId: activeSet?.id,
                        },
                        { preserveScroll: true }
                      )
                    }
                    className="px-2.5 py-1 text-xs font-semibold cursor-pointer transition-colors"
                    style={{
                      borderRadius: 'var(--radius-sm)',
                      border: 'var(--border-w) solid var(--border-card)',
                      backgroundColor:
                        currentTopicTab === item.id
                          ? 'var(--accent-primary)'
                          : 'var(--bg-surface)',
                      color:
                        currentTopicTab === item.id
                          ? 'var(--accent-ink)'
                          : 'var(--ink-secondary)',
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <span className="font-mono-tabular text-[11px] shrink-0">
            {workbenchEnabled
              ? `${currentThemeMeta.label} · ${currentThemeMeta.shortLabel}`
              : currentThemeMeta.label}
          </span>
        </div>

        <main id="main-content" className="flex-1 px-4 sm:px-8 py-6 sm:py-8 min-w-0">
          <div className="max-w-[1180px] mx-auto min-w-0">{children}</div>
        </main>

        <footer
          className="px-4 sm:px-8 py-4 text-xs"
          style={{
            borderTop: '1px solid var(--border-hairline)',
            backgroundColor: 'var(--bg-rail)',
            color: 'var(--ink-muted)',
          }}
        >
          <div className="max-w-[1180px] mx-auto flex flex-wrap items-center justify-between gap-2">
            <span>PersonalBench · 自拟课题 AI 评测档案</span>
            <span>同题单档独立计榜 · 不做跨课题综合分</span>
          </div>
        </footer>
      </div>
    </div>
  );
};
