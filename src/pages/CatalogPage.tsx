import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { filterTopicsByQuery } from '../data/selectors';
import type { ContentBundle } from '../types/content';
import { CatalogCard } from '../components/catalog/CatalogCard';
import type { RouteState } from '../hooks/useHashRouter';

interface CatalogPageProps {
  bundle: ContentBundle;
  query: string;
  onQueryChange: (q: string) => void;
  onNavigate: (next: RouteState) => void;
  onOpenNewLocalTopic?: () => void;
}

const PLACEHOLDER = '搜索课题名称或编号（如 E01、代码浏览器、动作迁移）…';
const PLACEHOLDER_SHORT = '搜索课题名称或编号…';

export const CatalogPage: React.FC<CatalogPageProps> = ({
  bundle,
  query,
  onQueryChange,
  onNavigate,
  onOpenNewLocalTopic,
}) => {
  const matchedTopics = useMemo(
    () => filterTopicsByQuery(bundle.topics, query),
    [bundle.topics, query]
  );
  const searchRef = useRef<HTMLInputElement>(null);

  // 清空后按钮随空状态一起消失，把焦点还给搜索框
  const clearQuery = () => {
    onQueryChange('');
    searchRef.current?.focus();
  };

  // 窄屏放不下完整示例时换简短占位文字，避免被截断
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const media = window.matchMedia('(max-width: 640px)');
    const update = () => setCompact(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  return (
    <div className="min-w-0 pb-enter">
      {/* Header: 标题、说明、整行搜索栏自上而下 */}
      <header
        className="mb-[22px] flex flex-col gap-[18px] pb-[22px]"
        style={{ borderBottom: 'var(--head-rule)' }}
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1
              className="text-2xl font-bold tracking-tight sm:text-[28px]"
              style={{ color: 'var(--ink-primary)' }}
            >
              评测题库
            </h1>
            <p
              className="mt-1.5 max-w-[600px] text-[15.5px]"
              style={{ color: 'var(--ink-secondary)' }}
            >
              按课题编号或名称搜索，点开任意封面进入钻取式作品展厅、独立评分与复现标准。
            </p>
          </div>

          {bundle.workbench?.enabled && onOpenNewLocalTopic && (
            <button
              type="button"
              onClick={onOpenNewLocalTopic}
              className="pb-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>新建本地课题</span>
            </button>
          )}
        </div>
        {/* 搜索栏与下方封面架同宽 */}
        <div className="relative w-full">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#66645d]" />
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder={compact ? PLACEHOLDER_SHORT : PLACEHOLDER}
            aria-label="按课题名称或编号搜索"
            className="h-11 w-full rounded-[10px] border border-[#cbc8be] bg-white pl-10 pr-4 text-[15px] leading-normal text-[#141413] placeholder:text-[#66645d] focus:border-[#1d4ed8] focus:outline-none"
          />
        </div>
      </header>

      <p
        role="status"
        className="mb-3.5 text-xs tracking-[0.02em] text-[#66645d]"
      >
        显示{' '}
        <b className="font-mono-tabular font-semibold text-[#141413]">
          {matchedTopics.length}
        </b>{' '}
        <span className="font-mono-tabular">/ {bundle.topics.length}</span> 道课题
      </p>

      {/* Covers: 蓝图封面架，分列规则见 index.css 的 .catalog-shelf */}
      <div className="catalog-shelf">
        {matchedTopics.length > 0 ? (
          <div className="catalog-grid">
            {matchedTopics.map((topic) => (
              <CatalogCard
                key={topic.id}
                topic={topic}
                bundle={bundle}
                onNavigate={onNavigate}
              />
            ))}
          </div>
        ) : (
          <div
            role="status"
            className="rounded-[14px] border border-dashed border-[#cbc8be] bg-white px-6 py-11 text-center"
          >
            <div className="text-base font-semibold text-[#141413]">
              未找到匹配「{query}」的课题
            </div>
            <p className="mt-1 text-sm text-[#66645d]">
              可以试试课题编号（如 E01）或名称里的关键词。
            </p>
            <button
              type="button"
              onClick={clearQuery}
              className="mt-4 cursor-pointer rounded-lg border border-[#dcdad1] bg-[#f6f5f1] px-4 py-2 text-sm font-semibold text-[#45443f] hover:bg-[#efeee9]"
            >
              清空搜索词
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
