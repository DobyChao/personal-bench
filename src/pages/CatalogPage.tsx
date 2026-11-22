import React, { useMemo } from 'react';
import { ArrowRight, FileCode2, Search } from 'lucide-react';
import {
  filterTopicsByQuery,
  getRankedRuns,
  getReleaseForTrack,
  getTopicReleases,
  resolveActiveScoringSet,
} from '../data/selectors';
import { buildHashHref, type RouteState } from '../hooks/useHashRouter';
import type { ContentBundle } from '../types/content';
import { ReleaseStateBadge } from '../components/common/Badges';

interface CatalogPageProps {
  bundle: ContentBundle;
  query: string;
  onQueryChange: (q: string) => void;
  onNavigate: (next: RouteState) => void;
}

export const CatalogPage: React.FC<CatalogPageProps> = ({
  bundle,
  query,
  onQueryChange,
  onNavigate,
}) => {
  const matchedTopics = useMemo(
    () => filterTopicsByQuery(bundle.topics, query),
    [bundle.topics, query]
  );

  return (
    <div className="space-y-7 min-w-0">
      {/* Clean Header + Name/ID Search */}
      <section className="space-y-4">
        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-[28px] font-bold text-[#141413] tracking-tight">
            评测题库
          </h1>
          <p className="text-[15.5px] text-[#45443f]">
            按课题编号或名称搜索，查看各档结果、100 分判分细则与可复制的初始 Prompt。
          </p>
        </div>

        <div className="max-w-lg relative">
          <Search className="h-4 w-4 text-[#7a7870] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="搜索课题名称或编号（如 E01、代码浏览器、动作迁移）..."
            aria-label="按课题名称或编号搜索"
            className="w-full rounded-md border border-[#cbc8be] bg-white pl-10 pr-3.5 py-2.5 text-[15px] text-[#141413] placeholder:text-[#8c8a82] focus:border-[#1d4ed8] focus:outline-none"
          />
        </div>
      </section>

      {/* Spacious Topic Cards */}
      <div className="space-y-5">
        {matchedTopics.map((topic) => {
          const firstRelease = getTopicReleases(bundle, topic.id)[0];

          return (
            <article
              key={topic.id}
              className="rounded-lg border border-[#dcdad1] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-2 max-w-2xl min-w-0">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="rounded bg-[#141413] px-2.5 py-0.5 font-mono-tabular text-xs font-bold text-white">
                      {topic.id}
                    </span>
                    <h2 className="text-xl font-bold text-[#141413] tracking-tight">
                      <a
                        href={buildHashHref({
                          page: 'topic',
                          topicId: topic.id,
                        })}
                        onClick={(e) => {
                          e.preventDefault();
                          onNavigate({ page: 'topic', topicId: topic.id });
                        }}
                        className="hover:text-[#1d4ed8]"
                      >
                        {topic.title}
                      </a>
                    </h2>
                    <ReleaseStateBadge
                      status={firstRelease?.status ?? 'empty'}
                      primaryDesignated={Boolean(firstRelease?.primarySetId)}
                    />
                  </div>

                  <p className="text-[15px] text-[#45443f] leading-relaxed">
                    {topic.brief ?? topic.summary}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <a
                    href={buildHashHref({
                      page: 'topic',
                      topicId: topic.id,
                      tab: 'guide',
                    })}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate({
                        page: 'topic',
                        topicId: topic.id,
                        tab: 'guide',
                      });
                    }}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#d1cfc6] bg-[#fbfaf7] px-3.5 py-2 text-[13.5px] font-semibold text-[#33322e] hover:bg-[#efeee9]"
                  >
                    <FileCode2 className="h-4 w-4" />
                    自测与评分标准
                  </a>

                  <a
                    href={buildHashHref({ page: 'topic', topicId: topic.id })}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate({ page: 'topic', topicId: topic.id });
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-[#141413] bg-[#141413] px-3.5 py-2 text-[13.5px] font-semibold text-white hover:bg-[#2b2b28]"
                  >
                    打开课题
                    <ArrowRight className="h-4 w-4" />
                  </a>
                </div>
              </div>

              {/* Clean Per-Track Rows */}
              <div className="rounded-md border border-[#e5e3db] divide-y divide-[#eae8e1] overflow-hidden">
                {topic.tracks.map((tr) => {
                  const rel = getReleaseForTrack(bundle, topic.id, tr.id);
                  const { activeSet } = resolveActiveScoringSet(rel);
                  const ranked = rel ? getRankedRuns(rel, activeSet?.id) : [];
                  const top = ranked[0];

                  return (
                    <a
                      key={tr.id}
                      href={buildHashHref({
                        page: 'topic',
                        topicId: topic.id,
                        trackId: tr.id,
                      })}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate({
                          page: 'topic',
                          topicId: topic.id,
                          trackId: tr.id,
                        });
                      }}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-white hover:bg-[#f7f6f2] transition-colors text-sm"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="rounded bg-[#efeee9] px-2 py-0.5 font-mono-tabular text-xs font-semibold text-[#33322e] shrink-0">
                          {tr.id}
                        </span>
                        <span className="font-semibold text-[#141413]">
                          {tr.label}
                        </span>
                      </div>

                      <div className="text-[13.5px] text-[#57554e]">
                        {rel ? (
                          <span className="font-mono-tabular">
                            {ranked.length} 组
                            {top ? ` · 最高 ${top.scoreEntry?.total ?? '—'}/100` : ''}
                            {rel.status === 'draft' ? '（候选草稿）' : ''}
                          </span>
                        ) : (
                          <span className="text-[#78756b]">尚未发布结果</span>
                        )}
                      </div>
                    </a>
                  );
                })}
              </div>
            </article>
          );
        })}

        {matchedTopics.length === 0 && (
          <div
            role="status"
            className="rounded-lg border border-dashed border-[#cbc8be] bg-white p-10 text-center space-y-3"
          >
            <div className="text-base font-semibold text-[#141413]">
              未找到匹配「{query}」的课题
            </div>
            <button
              type="button"
              onClick={() => onQueryChange('')}
              className="rounded-md border border-[#d1cfc6] bg-[#fbfaf7] px-3.5 py-1.5 text-sm font-medium text-[#33322e] hover:bg-[#efeee9] cursor-pointer"
            >
              清空搜索词
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
