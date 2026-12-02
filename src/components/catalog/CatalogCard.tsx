import React from 'react';
import { ArrowRight, BookOpen, FileCode2 } from 'lucide-react';
import {
  getEmptyStatusText,
  getReleaseForTrack,
  getTopicReleases,
  isPresentationTopic,
} from '../../data/selectors';
import { buildHashHref, type RouteState } from '../../hooks/useHashRouter';
import type { ContentBundle, Topic, TopicTrack } from '../../types/content';
import { ReleaseStateBadge } from '../common/Badges';
import { CatalogCoverRegion } from '../../extensions/topicSlots';

interface CatalogCardProps {
  topic: Topic;
  bundle: ContentBundle;
  onNavigate: (next: RouteState) => void;
}

export const CatalogCard: React.FC<CatalogCardProps> = ({
  topic,
  bundle,
  onNavigate,
}) => {
  const firstRelease = getTopicReleases(bundle, topic.id)[0];

  const follow = (next: RouteState) => (event: React.MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    onNavigate(next);
  };
  const presentation = isPresentationTopic(topic);
  // 展示型课题不分档，芯片直接写模块名，不带 S 这类档位编号
  const trackLabel = (tr: TopicTrack) =>
    presentation ? (tr.shortLabel ?? tr.label) : `${tr.id} ${tr.shortLabel ?? tr.label}`;
  const cardSummary = topic.tagline ?? topic.brief ?? topic.summary;

  return (
    // 信息区不设层级：整张卡片的点击交给下面的空链接，只有次级链接浮在它之上
    <article className="catalog-card pb-card pb-card-interactive group relative flex flex-col overflow-hidden">
      <a
        href={buildHashHref({ page: 'topic', topicId: topic.id })}
        onClick={follow({ page: 'topic', topicId: topic.id })}
        aria-label={`打开课题 ${topic.id} ${topic.title}`}
        className="absolute inset-0 z-[1] rounded-[14px]"
      />

      <div className="catalog-art relative aspect-[4/3] overflow-hidden isolate">
        <div
          aria-hidden="true"
          className="absolute left-5 top-3 z-[2] font-mono-tabular text-[44px] font-bold leading-[1.15] tracking-[-0.03em] text-[#f7f7f5]"
        >
          {topic.id}
        </div>
        <div
          aria-hidden="true"
          className="absolute bottom-3 left-[22px] z-[2] text-xs tracking-[0.08em] text-[#f6f5f1]/60"
        >
          {presentation ? '展示型' : '分档轴'} · {topic.trackAxis}
        </div>
        <span
          aria-hidden="true"
          className="absolute right-3.5 top-3.5 z-[3] grid h-8 w-8 place-items-center rounded-full border border-[#f6f5f1]/30 text-[#f7f7f5] transition-colors group-hover:border-[#f6b73c] group-hover:bg-[#f6b73c] group-hover:text-[#141413]"
        >
          <ArrowRight className="h-[15px] w-[15px]" />
        </span>
        <CatalogCoverRegion topic={topic} />
      </div>

      <div className="catalog-body flex flex-1 flex-col gap-2 px-5 py-4">
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-2 flex-wrap min-w-0">
            <h2 className="text-lg font-bold leading-[1.35] tracking-tight text-[#141413] [text-wrap:balance]">
              {topic.title}
            </h2>
            {topic.isDemo ? (
              <span className="inline-flex items-center rounded border border-[#f5d08a] bg-[#fef9ec] px-2 py-0.5 text-[11px] font-semibold text-[#92400e]">
                结构示例
              </span>
            ) : topic.source === 'local' ? (
              <span className="inline-flex items-center rounded border border-[#bfdbfe] bg-[#eff4ff] px-2 py-0.5 text-[11px] font-semibold text-[#1e3a8a]">
                本地课题
              </span>
            ) : null}
          </div>
          <a
            href={buildHashHref({ page: 'topic', topicId: topic.id, tab: 'guide' })}
            onClick={follow({ page: 'topic', topicId: topic.id, tab: 'guide' })}
            title={presentation ? '查看课题说明' : '查看自测 Prompt 与公开评分标准'}
            className="relative z-[2] ml-auto inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#57554e] underline decoration-[#cbc8be] underline-offset-4 transition-colors hover:text-[#141413] hover:decoration-[#141413]"
          >
            {presentation ? (
              <BookOpen className="h-3.5 w-3.5" />
            ) : (
              <FileCode2 className="h-3.5 w-3.5" />
            )}
            <span>{presentation ? '说明' : 'Prompt'}</span>
          </a>
        </div>

        <p className="text-sm leading-[1.6] text-[#57554e] line-clamp-2 [text-wrap:pretty]">
          {cardSummary}
        </p>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-x-2.5 gap-y-2 border-t border-[#e5e3db] pt-3">
          <div className="flex flex-wrap gap-1.5">
            {topic.tracks.map((tr) => {
              const release = getReleaseForTrack(bundle, topic.id, tr.id);
              const status = release
                ? `${release.runs.length} 组${release.status === 'draft' ? '（候选草稿）' : ''}`
                : getEmptyStatusText(topic);
              return (
                <a
                  key={tr.id}
                  href={buildHashHref({ page: 'topic', topicId: topic.id, trackId: tr.id })}
                  onClick={follow({ page: 'topic', topicId: topic.id, trackId: tr.id })}
                  title={`${trackLabel(tr)} — ${status}`}
                  aria-label={`${trackLabel(tr)}，${status}`}
                  className="relative z-[2] inline-flex min-h-7 shrink-0 items-center gap-1.5 rounded-[5px] border border-[#e5e3db] bg-[#f6f5f1] px-2 font-mono-tabular text-xs font-semibold text-[#45443f] transition-colors hover:border-[#141413] hover:bg-[#141413] hover:text-[#f7f7f5]"
                >
                  <span>{presentation ? (tr.shortLabel ?? tr.label) : tr.id}</span>
                  {release ? (
                    <span>{release.runs.length} 组</span>
                  ) : (
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 rounded-full border-[1.5px] border-[#a8a59b]"
                    />
                  )}
                </a>
              );
            })}
          </div>
          <ReleaseStateBadge
            status={firstRelease?.status ?? 'empty'}
            primaryDesignated={Boolean(firstRelease?.primarySetId)}
            emptyLabel={presentation ? '暂无解决方案' : undefined}
          />
        </div>
      </div>
    </article>
  );
};
