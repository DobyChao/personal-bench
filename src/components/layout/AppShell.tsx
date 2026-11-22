import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Github,
  LayoutDashboard,
  Menu,
  Search,
  X,
} from 'lucide-react';
import { SITE_REPO_URL } from '../../config/site';
import { filterTopicsByQuery, getTopicReleases } from '../../data/selectors';
import { buildHashHref, type RouteState } from '../../hooks/useHashRouter';
import type { ContentBundle } from '../../types/content';

interface AppShellProps {
  bundle: ContentBundle;
  route: RouteState;
  navQuery: string;
  onNavQueryChange: (q: string) => void;
  onNavigate: (next: RouteState) => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  bundle,
  route,
  navQuery,
  onNavQueryChange,
  onNavigate,
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const filteredTopics = useMemo(
    () => filterTopicsByQuery(bundle.topics, navQuery),
    [bundle.topics, navQuery]
  );

  const activeTopicId =
    route.page === 'topic' || route.page === 'compare' || route.page === 'result'
      ? route.topicId
      : undefined;

  const closeAndNavigate = (next: RouteState) => {
    setMobileMenuOpen(false);
    onNavigate(next);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#fbfaf7] border-r border-[#e2e0d8]">
      {/* Brand Header */}
      <div className="px-5 py-5 border-b border-[#e5e3db] flex items-center justify-between gap-2">
        <a
          href={buildHashHref({ page: 'home' })}
          onClick={(e) => {
            e.preventDefault();
            closeAndNavigate({ page: 'home' });
          }}
          className="flex items-center gap-2 group min-w-0"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-8 w-8 rounded-md bg-[#141413] text-[#f7f7f5] flex items-center justify-center font-mono-tabular text-xs font-bold tracking-tighter relative shrink-0">
              PB
              <span className="absolute right-1 top-1.5 bottom-1.5 w-[2px] bg-[#d97706]" />
            </div>
            <div className="min-w-0">
              <div className="text-[15px] font-bold tracking-tight text-[#141413] leading-tight truncate">
                PersonalBench
              </div>
              <div className="text-xs text-[#66645d] leading-tight mt-0.5 truncate">
                AI 课题评测档案
              </div>
            </div>
          </div>
        </a>
        <a
          href={SITE_REPO_URL}
          target="_blank"
          rel="noreferrer noopener"
          aria-label="GitHub 仓库"
          title="GitHub 仓库"
          className="h-8 w-8 rounded-md border border-[#dcdad1] bg-white flex items-center justify-center text-[#57554e] hover:text-[#141413] hover:border-[#c9c6bb] transition-colors shrink-0"
        >
          <Github className="h-4 w-4" />
        </a>
      </div>

      {/* Scrollable Navigation Body */}
      <nav aria-label="站点主导航" className="flex-1 overflow-y-auto px-3.5 py-5 space-y-7">
        {/* Global Views */}
        <div className="space-y-1">
          <a
            href={buildHashHref({ page: 'home' })}
            onClick={(e) => {
              e.preventDefault();
              closeAndNavigate({ page: 'home' });
            }}
            className={`flex items-center justify-between rounded-md px-3 py-2.5 text-sm font-medium transition-colors ${
              route.page === 'home'
                ? 'bg-[#141413] text-white'
                : 'text-[#33322e] hover:bg-[#efeee9]'
            }`}
          >
            <span className="flex items-center gap-2.5">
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
            className={`flex items-center justify-between rounded-md px-3 py-2.5 text-sm font-medium transition-colors ${
              route.page === 'catalog'
                ? 'bg-[#141413] text-white'
                : 'text-[#33322e] hover:bg-[#efeee9]'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <BookOpen className="h-4 w-4 opacity-80" />
              题库目录
            </span>
            <span
              className={`font-mono-tabular text-xs ${
                route.page === 'catalog' ? 'text-[#d4d2c8]' : 'text-[#66645d]'
              }`}
            >
              {bundle.topics.length}
            </span>
          </a>
        </div>

        {/* Scalable Topic Directory with Name / ID Search (A01) */}
        <div>
          <div className="px-2 mb-2.5 text-xs font-semibold tracking-wider text-[#66645d]">
            评测课题 ({bundle.topics.length})
          </div>

          <div className="px-1 mb-3">
            <div className="relative">
              <Search className="h-4 w-4 text-[#7a7870] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={navQuery}
                onChange={(e) => onNavQueryChange(e.target.value)}
                placeholder="搜索题号或名称..."
                aria-label="按课题编号或名称搜索"
                className="w-full rounded-md border border-[#dcdad1] bg-white pl-9 pr-3 py-2 text-[13.5px] text-[#141413] placeholder:text-[#8c8a82] focus:border-[#1d4ed8] focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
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
                    closeAndNavigate({
                      page: 'topic',
                      topicId: topic.id,
                      trackId: primaryRelease?.trackId,
                    });
                  }}
                  className={`block rounded-md px-3 py-2.5 transition-colors border ${
                    isActive
                      ? 'bg-white border-[#141413] shadow-[0_1px_2px_rgba(0,0,0,0.05)]'
                      : 'border-transparent hover:bg-[#efeee9]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`font-mono-tabular text-xs font-semibold px-1.5 py-0.5 rounded shrink-0 ${
                        isActive
                          ? 'bg-[#141413] text-white'
                          : 'bg-[#eae8e0] text-[#33322e]'
                      }`}
                    >
                      {topic.id}
                    </span>
                    <span className="text-sm font-semibold text-[#141413] truncate">
                      {topic.title}
                    </span>
                  </div>

                  <div className="mt-1.5 flex items-center justify-between text-xs text-[#66645d] pl-0.5">
                    <span>{topic.tracks.length} 档</span>
                    {hasPublished ? (
                      <span className="text-[#0f6338] font-medium">已发布结果</span>
                    ) : hasDraft ? (
                      <span className="text-[#854d0e] font-medium">候选草稿</span>
                    ) : (
                      <span className="text-[#78756b]">尚未发布结果</span>
                    )}
                  </div>
                </a>
              );
            })}

            {filteredTopics.length === 0 && (
              <div
                role="status"
                className="px-3 py-5 text-center text-sm text-[#66645d] rounded-md border border-dashed border-[#dcdad1] bg-white/60"
              >
                未找到匹配课题
              </div>
            )}
          </div>
        </div>
      </nav>

      {/* Quiet Sidebar Footer Badge */}
      <div
        className="px-4 py-3.5 border-t border-[#e5e3db] bg-[#f6f5f0] flex items-center justify-between text-xs text-[#57554e]"
        title={bundle.preview ? bundle.sourceLabel : '公开静态档案视图'}
      >
        <span className="flex items-center gap-2 font-medium">
          <span
            className={`h-2 w-2 rounded-full shrink-0 ${
              bundle.preview ? 'bg-[#d97706]' : 'bg-[#0f6338]'
            }`}
          />
          {bundle.preview ? '本地预览 · 含草稿' : '公开档案'}
        </span>
        <span className="font-mono-tabular text-[#66645d]">v0.1</span>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#f6f5f1] text-[#141413]">
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden lg:block w-[256px] shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-[280px] max-w-[85vw] h-full z-10 shadow-xl">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute top-4 right-3.5 rounded p-1.5 text-[#45443f] hover:bg-[#efeee9] cursor-pointer"
              aria-label="关闭导航菜单"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Sticky Top Header */}
        <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between gap-2 px-4 py-3 bg-[#fbfaf7] border-b border-[#e2e0d8]">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded border border-[#dcdad1] bg-white p-2 text-[#141413] shrink-0 cursor-pointer"
              aria-label="打开课题目录与导航"
            >
              <Menu className="h-4 w-4" />
            </button>
            <a
              href={buildHashHref({ page: 'home' })}
              onClick={(e) => {
                e.preventDefault();
                onNavigate({ page: 'home' });
              }}
              className="font-bold text-[15px] tracking-tight text-[#141413] truncate"
            >
              PersonalBench
            </a>
          </div>
          <a
            href={buildHashHref({ page: 'catalog' })}
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ page: 'catalog' });
            }}
            className="rounded border border-[#dcdad1] bg-white px-3 py-1.5 text-xs font-semibold text-[#33322e] shrink-0"
          >
            题库 ({bundle.topics.length})
          </a>
        </header>

        <main id="main-content" className="flex-1 px-4 sm:px-8 py-7 sm:py-9 min-w-0">
          <div className="max-w-[1200px] mx-auto min-w-0">{children}</div>
        </main>

        <footer className="border-t border-[#e2e0d8] bg-[#fbfaf7] px-4 sm:px-8 py-4 text-xs text-[#66645d]">
          <div className="max-w-[1200px] mx-auto flex flex-wrap items-center justify-between gap-2">
            <span>PersonalBench · 自拟课题 AI 评测档案</span>
            <span>同题单档独立计榜 · 不做跨课题综合分</span>
          </div>
        </footer>
      </div>
    </div>
  );
};
