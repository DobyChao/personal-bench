import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  FileCode2,
  Image as ImageIcon,
  Info,
  Trophy,
} from 'lucide-react';
import { formatRunCompactLabel, getRunIdentity } from '../config/palette';
import {
  getRankedRuns,
  getReleaseForTrack,
  resolveActiveScoringSet,
  resolveTrack,
} from '../data/selectors';
import type { RouteState, TopicTab } from '../hooks/useHashRouter';
import type { ContentBundle } from '../types/content';
import { ReleaseStateBadge } from '../components/common/Badges';
import {
  ReleaseExtraRegion,
  RunArtifactRegion,
  TopicBriefRegion,
} from '../extensions/topicSlots';
import { CompareWorkbench } from '../components/compare/CompareWorkbench';
import { TopicRubricAndGuide } from '../components/guide/TopicRubricAndGuide';
import { RunDetailDrawer } from '../components/leaderboard/RunDetailDrawer';
import { TrackLeaderboard } from '../components/leaderboard/TrackLeaderboard';

interface TopicPageProps {
  bundle: ContentBundle;
  topicId: string;
  trackId?: string;
  tab?: TopicTab;
  setId?: string;
  runId?: string;
  onNavigate: (
    next: RouteState,
    options?: { replace?: boolean; preserveScroll?: boolean }
  ) => void;
}

export const TopicPage: React.FC<TopicPageProps> = ({
  bundle,
  topicId,
  trackId,
  tab,
  setId,
  runId,
  onNavigate,
}) => {
  const topicIdx = bundle.topics.findIndex((t) => t.id === topicId);
  const topic = topicIdx >= 0 ? bundle.topics[topicIdx] : bundle.topics[0];
  const prevTopic = topicIdx > 0 ? bundle.topics[topicIdx - 1] : null;
  const nextTopic =
    topicIdx >= 0 && topicIdx < bundle.topics.length - 1
      ? bundle.topics[topicIdx + 1]
      : null;

  const currentTrack = useMemo(
    () => resolveTrack(topic, trackId, bundle.releases),
    [topic, trackId, bundle.releases]
  );

  const release = useMemo(
    () => getReleaseForTrack(bundle, topic.id, currentTrack.id),
    [bundle, topic.id, currentTrack.id]
  );

  const { activeSet, isPrimaryDesignated } = useMemo(
    () => resolveActiveScoringSet(release, setId),
    [release, setId]
  );

  const rankedRuns = useMemo(
    () => (release ? getRankedRuns(release, activeSet?.id) : []),
    [release, activeSet?.id]
  );

  const activeTab: TopicTab = tab ?? 'results';

  const [compareIds, setCompareIds] = useState<string[]>([]);

  useEffect(() => {
    setCompareIds([]);
  }, [topic.id, currentTrack.id]);

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const comparedPair = useMemo(() => {
    if (!release || compareIds.length < 2) return null;
    const a = release.runs.find((r) => r.id === compareIds[0]);
    const b = release.runs.find((r) => r.id === compareIds[1]);
    return a && b ? { a, b } : null;
  }, [release, compareIds]);

  const detailRun = useMemo(
    () =>
      release && runId
        ? release.runs.find((r) => r.id === runId) ?? null
        : null,
    [release, runId]
  );

  const switchTrack = (nextTrackId: string) => {
    onNavigate(
      {
        page: 'topic',
        topicId: topic.id,
        trackId: nextTrackId,
        tab: activeTab,
      },
      { preserveScroll: true }
    );
  };

  const switchTab = (nextTab: TopicTab) => {
    onNavigate(
      {
        page: 'topic',
        topicId: topic.id,
        trackId: currentTrack.id,
        tab: nextTab,
        setId,
      },
      { preserveScroll: true }
    );
  };

  return (
    <div className="space-y-6 min-w-0">
      {/* Breadcrumb + Prev/Next */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
        <div className="flex items-center gap-2 text-[#66645d] min-w-0">
          <button
            type="button"
            onClick={() => onNavigate({ page: 'home' })}
            className="hover:text-[#141413] font-medium cursor-pointer shrink-0"
          >
            总览
          </button>
          <span>/</span>
          <button
            type="button"
            onClick={() => onNavigate({ page: 'catalog' })}
            className="hover:text-[#141413] font-medium cursor-pointer shrink-0"
          >
            题库
          </button>
          <span>/</span>
          <span className="font-mono-tabular font-semibold text-[#141413] shrink-0">
            {topic.id}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {prevTopic && (
            <button
              type="button"
              onClick={() =>
                onNavigate({ page: 'topic', topicId: prevTopic.id })
              }
              className="inline-flex items-center gap-1 rounded border border-[#dcdad1] bg-white px-2.5 py-1 text-xs font-medium text-[#33322e] hover:bg-[#f3f2ed] cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{prevTopic.id}</span>
            </button>
          )}
          {nextTopic && (
            <button
              type="button"
              onClick={() =>
                onNavigate({ page: 'topic', topicId: nextTopic.id })
              }
              className="inline-flex items-center gap-1 rounded border border-[#dcdad1] bg-white px-2.5 py-1 text-xs font-medium text-[#33322e] hover:bg-[#f3f2ed] cursor-pointer"
            >
              <span>{nextTopic.id}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Breathable, Uncluttered Topic Header */}
      <section className="rounded-lg border border-[#dcdad1] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-5">
        <div className="space-y-2 max-w-3xl">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="rounded bg-[#141413] px-2.5 py-0.5 font-mono-tabular text-sm font-bold text-white">
              {topic.id}
            </span>
            <h1 className="text-2xl sm:text-[26px] font-bold text-[#141413] tracking-tight">
              {topic.title}
            </h1>
            <span className="rounded bg-[#f0efe9] border border-[#dfddd4] px-2.5 py-0.5 text-xs font-medium text-[#45443f]">
              {topic.subject}
            </span>
          </div>

          <p className="text-[15.5px] text-[#45443f] leading-relaxed">
            {activeTab === 'results' && release
              ? topic.brief ?? topic.summary
              : topic.summary}
          </p>
        </div>

        {/* Track Switcher + Mode Switcher */}
        <div className="pt-4 border-t border-[#eae8e1] flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
          <div className="inline-flex flex-wrap items-center rounded-lg border border-[#d6d3c9] bg-[#efeee9] p-1 gap-1 self-start">
            {topic.tracks.map((tr) => {
              const trRel = getReleaseForTrack(bundle, topic.id, tr.id);
              const isSelected = tr.id === currentTrack.id;
              return (
                <button
                  key={tr.id}
                  type="button"
                  onClick={() => switchTrack(tr.id)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[13.5px] font-semibold transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-white text-[#141413] shadow-[0_1px_2px_rgba(0,0,0,0.08)]'
                      : 'text-[#57554e] hover:text-[#141413]'
                  }`}
                >
                  <span className="font-mono-tabular">{tr.id}</span>
                  <span>{tr.shortLabel ?? tr.label}</span>
                  {trRel && (
                    <span
                      className={`rounded px-1.5 py-0.2 font-mono-tabular text-xs ${
                        isSelected
                          ? 'bg-[#141413] text-white'
                          : 'bg-[#dfddd4] text-[#45443f]'
                      }`}
                    >
                      {trRel.runs.length}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="inline-flex flex-wrap items-center rounded-lg border border-[#d6d3c9] bg-[#f6f5f0] p-1 gap-1 self-start lg:self-auto">
            <button
              type="button"
              onClick={() => switchTab('results')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-[13.5px] font-semibold transition-colors cursor-pointer ${
                activeTab === 'results'
                  ? 'bg-[#141413] text-white'
                  : 'text-[#45443f] hover:text-[#141413]'
              }`}
            >
              <Trophy className="h-4 w-4" />
              <span>评测结果与对照</span>
            </button>

            <button
              type="button"
              onClick={() => switchTab('guide')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-[13.5px] font-semibold transition-colors cursor-pointer ${
                activeTab === 'guide'
                  ? 'bg-[#141413] text-white'
                  : 'text-[#45443f] hover:text-[#141413]'
              }`}
            >
              <FileCode2 className="h-4 w-4" />
              <span>评分标准与自己评测</span>
            </button>
          </div>
        </div>
      </section>

      <TopicBriefRegion topic={topic} track={currentTrack} />

      {/* Main Content Body */}
      {activeTab === 'guide' ? (
        <TopicRubricAndGuide
          topic={topic}
          activeTrack={currentTrack}
          onSelectTrack={switchTrack}
        />
      ) : release ? (
        <div className="space-y-6 min-w-0">
          <ReleaseExtraRegion
            topic={topic}
            track={currentTrack}
            release={release}
          />
          <TrackLeaderboard
            topic={topic}
            track={currentTrack}
            release={release}
            activeSet={activeSet}
            isPrimaryDesignated={isPrimaryDesignated}
            rankedRuns={rankedRuns}
            selectedCompareIds={compareIds}
            activeRunId={runId}
            onSelectScoringSet={(nextSet) =>
              onNavigate(
                {
                  page: 'topic',
                  topicId: topic.id,
                  trackId: currentTrack.id,
                  tab: 'results',
                  setId: nextSet,
                },
                { preserveScroll: true }
              )
            }
            onToggleCompare={toggleCompare}
            onOpenComparePage={(ids) =>
              onNavigate({
                page: 'compare',
                topicId: topic.id,
                trackId: currentTrack.id,
                a: ids?.[0],
                b: ids?.[1],
                setId: activeSet?.id,
              })
            }
            onSelectRunDetail={(run) =>
              onNavigate(
                {
                  page: 'topic',
                  topicId: topic.id,
                  trackId: currentTrack.id,
                  tab: 'results',
                  setId: activeSet?.id,
                  runId: run.id,
                },
                { preserveScroll: true }
              )
            }
          />

          {compareIds.length === 1 && (
            <div className="rounded-md border border-[#bfdbfe] bg-[#eff4ff] px-4 py-3 flex items-center justify-between gap-2 text-sm text-[#1e3a8a]">
              <span>已勾选 1 份作品，再选第 2 份即可并排对照。</span>
              <button
                type="button"
                onClick={() => setCompareIds([])}
                className="underline font-medium shrink-0 cursor-pointer"
              >
                取消
              </button>
            </div>
          )}

          {comparedPair && (
            <CompareWorkbench
              topic={topic}
              track={currentTrack}
              release={release}
              activeSet={activeSet}
              runA={comparedPair.a}
              runB={comparedPair.b}
              onChangePair={(a, b) => setCompareIds([a, b])}
              onInspectRun={(run) =>
                onNavigate(
                  {
                    page: 'topic',
                    topicId: topic.id,
                    trackId: currentTrack.id,
                    tab: 'results',
                    setId: activeSet?.id,
                    runId: run.id,
                  },
                  { preserveScroll: true }
                )
              }
              onCloseInline={() => setCompareIds([])}
            />
          )}

          {/* On-Demand Expandable Sections (A07) */}
          <div className="space-y-3">
            {release.runs.some((r) => r.artifacts.length > 0) && (
              <details className="rounded-lg border border-[#dcdad1] bg-white overflow-hidden">
                <summary className="px-5 py-4 cursor-pointer hover:bg-[#faf9f5] flex items-center justify-between gap-2 text-[15px] font-semibold text-[#141413] select-none">
                  <span className="inline-flex items-center gap-2.5">
                    <ImageIcon className="h-4 w-4 text-[#57554e]" />
                    查看全部 {release.runs.length} 组作品截图
                  </span>
                  <span className="text-sm font-normal text-[#66645d]">展开</span>
                </summary>
                <div className="border-t border-[#eae8e1] p-5 grid grid-cols-1 md:grid-cols-2 gap-5 bg-[#fbfaf7]">
                  {rankedRuns.map(({ run, scoreEntry }) => {
                    const id = getRunIdentity(run);
                    return (
                      <div
                        key={run.id}
                        className="rounded-md border border-[#dcdad1] bg-white p-4 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              onNavigate(
                                {
                                  page: 'topic',
                                  topicId: topic.id,
                                  trackId: currentTrack.id,
                                  tab: 'results',
                                  setId: activeSet?.id,
                                  runId: run.id,
                                },
                                { preserveScroll: true }
                              )
                            }
                            className="text-[15px] font-bold text-[#141413] hover:text-[#1d4ed8] text-left cursor-pointer"
                          >
                            {formatRunCompactLabel(run)}
                          </button>
                          <span className="font-mono-tabular text-base font-bold text-[#141413]">
                            {scoreEntry?.total ?? '—'}/100
                          </span>
                        </div>
                        <RunArtifactRegion
                          topicId={topic.id}
                          track={currentTrack}
                          run={run}
                          subjectLabel={id.comboCode}
                          compact
                          scope="primary"
                        />
                      </div>
                    );
                  })}
                </div>
              </details>
            )}

            {release.knownDiscrepancies && release.knownDiscrepancies.length > 0 && (
              <details className="rounded-lg border border-[#dcdad1] bg-white overflow-hidden">
                <summary className="px-5 py-4 cursor-pointer hover:bg-[#faf9f5] flex items-center justify-between gap-2 text-[15px] font-semibold text-[#141413] select-none">
                  <span className="inline-flex items-center gap-2.5">
                    <Info className="h-4 w-4 text-[#57554e]" />
                    型号与记录口径补充说明
                  </span>
                  <span className="text-sm font-normal text-[#66645d]">展开</span>
                </summary>
                <div className="border-t border-[#eae8e1] p-5 bg-[#fbfaf7]">
                  <ul className="space-y-2 text-sm text-[#45443f] leading-relaxed">
                    {release.knownDiscrepancies.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="font-mono-tabular text-[#8a8880] shrink-0">
                          •
                        </span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </details>
            )}
          </div>

          <RunDetailDrawer
            topic={topic}
            track={currentTrack}
            release={release}
            run={detailRun}
            activeSetId={activeSet?.id}
            isCompared={detailRun ? compareIds.includes(detailRun.id) : false}
            onToggleCompare={toggleCompare}
            onOpenStandalone={(r) =>
              onNavigate({
                page: 'result',
                topicId: topic.id,
                trackId: currentTrack.id,
                runId: r.id,
                setId: activeSet?.id,
              })
            }
            onClose={() =>
              onNavigate(
                {
                  page: 'topic',
                  topicId: topic.id,
                  trackId: currentTrack.id,
                  tab: 'results',
                  setId: activeSet?.id,
                  runId: undefined,
                },
                { replace: true, preserveScroll: true }
              )
            }
          />
        </div>
      ) : (
        /* Unpublished Topic: Clean "尚未发布结果" Banner + Sub-Tabbed Self-Eval Guide */
        <div className="space-y-6 min-w-0">
          <section
            role="status"
            className="rounded-lg border border-[#dcdad1] bg-white px-5 py-4 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-md border border-[#dcdad1] bg-[#f4f3ee] flex items-center justify-center text-[#45443f] shrink-0">
                <BookOpen className="h-4 w-4" />
              </div>
              <div className="text-[15px] text-[#33322e]">
                <strong className="text-[#141413]">尚未发布结果</strong>
                <span className="mx-2 text-[#cbc8be]">·</span>
                <span>下方已公开本题初始 Prompt、验收门槛与 100 分评分细则。</span>
              </div>
            </div>
            <ReleaseStateBadge status="empty" />
          </section>

          <TopicRubricAndGuide
            topic={topic}
            activeTrack={currentTrack}
            onSelectTrack={switchTrack}
          />
        </div>
      )}
    </div>
  );
};
