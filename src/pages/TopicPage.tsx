import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  CheckSquare,
  EyeOff,
  GitMerge,
  Info,
  Layers,
  MoveHorizontal,
  PlusSquare,
  Scale,
} from 'lucide-react';
import {
  getRunIdentity,
  getSubjectSwatch,
  getZeroOrFailReason,
} from '../config/palette';
import { getTopicKindMeta, resolveTopicKind } from '../config/topicKinds';
import {
  getRankedRuns,
  getReleaseForTrack,
  resolveActiveScoringSet,
  resolveTrack,
} from '../data/selectors';
import type { RouteState, TopicTab } from '../hooks/useHashRouter';
import type { ContentBundle } from '../types/content';
import { ReleaseStateBadge, StatusBadge } from '../components/common/Badges';
import {
  ReleaseExtraRegion,
  RunArtifactRegion,
  TopicBriefRegion,
} from '../extensions/topicSlots';
import { CompareWorkbench } from '../components/compare/CompareWorkbench';
import { TopicRubricAndGuide } from '../components/guide/TopicRubricAndGuide';
import { RunDetailDrawer } from '../components/leaderboard/RunDetailDrawer';
import { TrackLeaderboard } from '../components/leaderboard/TrackLeaderboard';
import type { TopicAddonAction } from '../components/layout/AppShell';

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
  onOpenAddon?: (addon: TopicAddonAction, topicId: string, trackId: string) => void;
}

export const TopicPage: React.FC<TopicPageProps> = ({
  bundle,
  topicId,
  trackId,
  tab,
  setId,
  runId,
  onNavigate,
  onOpenAddon,
}) => {
  const topicIdx = bundle.topics.findIndex((t) => t.id === topicId);
  const topic = topicIdx >= 0 ? bundle.topics[topicIdx] : bundle.topics[0];
  const topicKind = resolveTopicKind(topic.kind);
  const kindMeta = getTopicKindMeta(topic.kind);
  const moduleLabels: Record<TopicTab, string> = {
    works: kindMeta.worksLabel,
    scores: kindMeta.analysisLabel,
    guide: kindMeta.guideLabel,
  };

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

  const activeTab: TopicTab = tab ?? (release ? 'works' : 'guide');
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

  const openRunDrawer = (targetRunId: string) => {
    onNavigate(
      {
        page: 'topic',
        topicId: topic.id,
        trackId: currentTrack.id,
        tab: activeTab,
        setId: activeSet?.id,
        runId: targetRunId,
      },
      { preserveScroll: true }
    );
  };

  const canCompare = (release?.runs.length ?? 0) >= 2;

  return (
    <div key={`${topic.id}-${currentTrack.id}-${activeTab}`} className="space-y-6 min-w-0 pb-enter">
      {/* Ultra-clean Canvas Header — navigation & Add-ons live in the drill-down sidebar */}
      <header
        className="pb-5 space-y-2.5"
        style={{ borderBottom: 'var(--head-rule)' }}
      >
        <div
          className="flex items-center gap-2 flex-wrap text-xs"
          style={{ color: 'var(--ink-muted)' }}
        >
          <span
            className="font-mono-tabular font-bold px-2 py-0.5"
            style={{
              borderRadius: 'var(--radius-sm)',
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--accent-ink)',
            }}
          >
            {topic.id} · {currentTrack.id} 档
          </span>
          <span>·</span>
          <span className="font-semibold" style={{ color: 'var(--ink-primary)' }}>
            {moduleLabels[activeTab]}
          </span>
          <span>·</span>
          <span>{topic.subject}</span>
          {topicKind !== 'benchmark' && (
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold"
              style={{
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--pill-bg)',
                color: 'var(--ink-primary)',
                border: '1px solid var(--pill-border)',
              }}
            >
              {topicKind === 'collaboration' ? (
                <GitMerge className="h-3 w-3" />
              ) : (
                <Layers className="h-3 w-3" />
              )}
              {kindMeta.label}
            </span>
          )}
          {topic.isDemo ? (
            <span
              className="px-2 py-0.5 text-[11px] font-bold"
              style={{
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--draft-bg)',
                color: 'var(--draft-ink)',
                border: '1px solid var(--draft-border)',
              }}
            >
              结构示例 · 虚构演示
            </span>
          ) : topic.source === 'local' ? (
            <span
              className="px-2 py-0.5 text-[11px] font-bold"
              style={{
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--local-bg)',
                color: 'var(--local-ink)',
                border: '1px solid var(--local-border)',
              }}
            >
              本地私有课题
            </span>
          ) : null}
        </div>

        <h1
          className="text-2xl sm:text-[30px] font-bold tracking-tight leading-tight"
          style={{ color: 'var(--ink-primary)' }}
        >
          {topic.title}
        </h1>

        <p
          className="text-[15px] leading-relaxed max-w-3xl"
          style={{ color: 'var(--ink-secondary)' }}
        >
          {activeTab !== 'guide' && release
            ? topic.brief ?? topic.summary
            : topic.summary}
        </p>

        {/* Mobile-only compact module & toolbox strip (hidden on lg+ where drill-down sidebar handles it) */}
        <div className="lg:hidden pt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex flex-wrap gap-1.5">
            {(['works', 'scores', 'guide'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => switchTab(m)}
                className="px-3 py-1.5 text-xs font-semibold cursor-pointer"
                style={{
                  borderRadius: 'var(--radius-sm)',
                  border: 'var(--border-w) solid var(--border-card)',
                  backgroundColor:
                    activeTab === m ? 'var(--accent-primary)' : 'var(--bg-surface)',
                  color: activeTab === m ? 'var(--accent-ink)' : 'var(--ink-secondary)',
                }}
              >
                {moduleLabels[m]}
              </button>
            ))}
          </div>

          {canCompare && onOpenAddon && (
            <div className="inline-flex items-center gap-1.5">
              {topicKind === 'benchmark' && (
                <button
                  type="button"
                  onClick={() => onOpenAddon('blind', topic.id, currentTrack.id)}
                  className="pb-btn-secondary inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  <EyeOff className="h-3.5 w-3.5" />
                  <span>盲测</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onOpenAddon('curtain', topic.id, currentTrack.id)}
                className="pb-btn-secondary inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
              >
                <MoveHorizontal className="h-3.5 w-3.5" />
                <span>对比</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* ==================== MODULE 1: WORKS GALLERY (作品展厅) ==================== */}
      {activeTab === 'works' && (
        release ? (
          <div className="space-y-6 min-w-0">
            {/* Quiet summary line with jump to independent analysis module */}
            <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
              <div className="flex items-center gap-2.5 flex-wrap">
                {topic.isDemo ? (
                  <span
                    className="inline-flex items-center rounded px-2 py-0.5 text-xs font-semibold"
                    style={{
                      backgroundColor: 'var(--draft-bg)',
                      color: 'var(--draft-ink)',
                      border: '1px solid var(--draft-border)',
                    }}
                  >
                    结构示例 · 不设百分制排名
                  </span>
                ) : (
                  <ReleaseStateBadge
                    status={release.status}
                    primaryDesignated={isPrimaryDesignated}
                  />
                )}
                <span style={{ color: 'var(--ink-secondary)' }}>
                  {kindMeta.galleryHint}
                </span>
              </div>
              <button
                type="button"
                onClick={() => switchTab('scores')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold underline underline-offset-4 cursor-pointer"
                style={{ color: 'var(--ink-primary)' }}
              >
                {topicKind === 'collaboration' ? (
                  <GitMerge className="h-3.5 w-3.5" />
                ) : topicKind === 'solutions' ? (
                  <Layers className="h-3.5 w-3.5" />
                ) : (
                  <Scale className="h-3.5 w-3.5" />
                )}
                <span>{kindMeta.jumpToAnalysisLabel}</span>
              </button>
            </div>

            {/* Clean Artwork Gallery Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {rankedRuns.map(({ run, scoreEntry }, idx) => {
                const identity = getRunIdentity(run);
                const swatch = getSubjectSwatch(run.id);
                const failOrZeroReason = getZeroOrFailReason(run, scoreEntry);
                const isNonScoredMode =
                  release.scoringSets.length === 0 && topicKind !== 'benchmark';

                return (
                  <article
                    key={run.id}
                    style={{ '--pb-i': idx } as React.CSSProperties}
                    className="pb-card pb-card-interactive pb-stagger overflow-hidden flex flex-col min-w-0"
                  >
                    {/* Preview Well */}
                    <div
                      className="pb-preview-well p-3.5"
                      style={{
                        backgroundColor: 'var(--preview-well)',
                        borderBottom: '1px solid var(--border-hairline)',
                      }}
                    >
                      <RunArtifactRegion
                        topicId={topic.id}
                        track={currentTrack}
                        run={run}
                        subjectLabel={`${identity.primaryTitle} (${identity.comboCode})`}
                        compact
                        scope="primary"
                      />
                    </div>

                    {/* Minimal Artwork Meta Footer (Click to open details) */}
                    <button
                      type="button"
                      onClick={() => openRunDrawer(run.id)}
                      className="p-4 text-left flex-1 flex flex-col justify-between gap-2.5 cursor-pointer hover:bg-[var(--bg-hover)] transition-colors"
                    >
                      <div className="flex items-start justify-between gap-3 w-full">
                        <div className="min-w-0 space-y-1.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className="h-2.5 w-2.5 rounded-[3px] shrink-0"
                              style={{ backgroundColor: swatch.solid }}
                            />
                            <span
                              className="text-[15.5px] font-bold truncate"
                              style={{ color: 'var(--ink-primary)' }}
                            >
                              {isNonScoredMode ? run.combo : identity.primaryTitle}
                            </span>
                            {!isNonScoredMode && (
                              <span
                                className="text-xs font-medium"
                                style={{ color: 'var(--ink-muted)' }}
                              >
                                · {identity.harnessLabel}
                              </span>
                            )}
                          </div>

                          {/* Collaboration Pipeline Mini Chain */}
                          {run.pipeline && run.pipeline.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1 pt-0.5">
                              {run.pipeline.map((step, sIdx) => (
                                <React.Fragment key={`${step.role}-${sIdx}`}>
                                  <span
                                    className="inline-flex items-center px-2 py-0.5 text-[11px] font-medium"
                                    style={{
                                      borderRadius: 'var(--radius-sm)',
                                      backgroundColor: 'var(--bg-subtle)',
                                      color: 'var(--ink-secondary)',
                                      border: '1px solid var(--border-hairline)',
                                    }}
                                  >
                                    {step.role}
                                  </span>
                                  {sIdx < run.pipeline!.length - 1 && (
                                    <ArrowRight
                                      className="h-3 w-3 shrink-0 opacity-45"
                                      aria-hidden="true"
                                    />
                                  )}
                                </React.Fragment>
                              ))}
                            </div>
                          )}

                          {(scoreEntry?.headline || run.approachSummary) && (
                            <p
                              className="text-[13.5px] leading-relaxed line-clamp-2"
                              style={{ color: 'var(--ink-secondary)' }}
                            >
                              {scoreEntry?.headline ?? run.approachSummary}
                            </p>
                          )}

                          {run.tradeoffs?.bestFor && (
                            <div
                              className="text-[12px] leading-snug pt-0.5"
                              style={{ color: 'var(--ink-muted)' }}
                            >
                              <span className="font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                                最适合：
                              </span>
                              {run.tradeoffs.bestFor}
                            </div>
                          )}
                        </div>

                        <div className="shrink-0 flex flex-col items-end gap-1">
                          {typeof scoreEntry?.total === 'number' ? (
                            <span
                              className="font-mono-tabular text-sm font-bold px-2.5 py-0.5"
                              style={{
                                borderRadius: 'var(--radius-sm)',
                                backgroundColor: 'var(--pill-bg)',
                                color: 'var(--ink-primary)',
                                border: '1px solid var(--pill-border)',
                              }}
                            >
                              {scoreEntry.total}
                            </span>
                          ) : isNonScoredMode ? (
                            <span
                              className="font-mono-tabular text-[11.5px] font-semibold px-2 py-0.5"
                              style={{
                                borderRadius: 'var(--radius-sm)',
                                backgroundColor: 'var(--pill-bg)',
                                color: 'var(--ink-primary)',
                                border: '1px solid var(--pill-border)',
                              }}
                            >
                              {run.pipeline && run.pipeline.length > 0
                                ? `${run.pipeline.length} 步协作`
                                : run.approach ?? kindMeta.shortLabel}
                            </span>
                          ) : (
                            <span
                              className="text-xs px-2 py-0.5"
                              style={{
                                borderRadius: 'var(--radius-sm)',
                                backgroundColor: 'var(--pill-bg)',
                                color: 'var(--ink-muted)',
                              }}
                            >
                              未出结果
                            </span>
                          )}
                          <StatusBadge status={run.p0} />
                        </div>
                      </div>

                      {failOrZeroReason && (
                        <div
                          className="w-full rounded px-2.5 py-1.5 text-xs"
                          style={{
                            backgroundColor: 'var(--fail-bg)',
                            color: 'var(--fail-ink)',
                            border: '1px solid var(--fail-border)',
                          }}
                        >
                          原因：{failOrZeroReason}
                        </div>
                      )}
                    </button>
                  </article>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="space-y-6 min-w-0">
            <TopicBriefRegion topic={topic} track={currentTrack} />
            <section
              role="status"
              className="pb-card px-5 py-4 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3">
                <div
                  className="h-9 w-9 flex items-center justify-center shrink-0"
                  style={{
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border-card)',
                    backgroundColor: 'var(--bg-subtle)',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  <BookOpen className="h-4 w-4" />
                </div>
                <div className="text-[15px]" style={{ color: 'var(--ink-secondary)' }}>
                  <strong style={{ color: 'var(--ink-primary)' }}>尚未发布结果</strong>
                  <span className="mx-2 opacity-50">·</span>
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
        )
      )}

      {/* ==================== MODULE 2: ANALYSIS (评分与比较 / 协作剖析 / 方案对照) ==================== */}
      {activeTab === 'scores' && (
        release ? (
          <div className="space-y-6 min-w-0">
            <ReleaseExtraRegion
              topic={topic}
              track={currentTrack}
              release={release}
            />
            {release.scoringSets.length === 0 && topicKind !== 'benchmark' ? (
              <section className="space-y-4 min-w-0">
                <div className="pb-card p-5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold"
                        style={{
                          borderRadius: 'var(--radius-sm)',
                          backgroundColor: 'var(--accent-primary)',
                          color: 'var(--accent-ink)',
                        }}
                      >
                        {topicKind === 'collaboration' ? (
                          <GitMerge className="h-3.5 w-3.5" />
                        ) : (
                          <Layers className="h-3.5 w-3.5" />
                        )}
                        {kindMeta.analysisLabel}
                      </span>
                      <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                        不强行打百分制排名 · 按{topicKind === 'collaboration' ? '协作链路与返工成本' : '技术路线与工程取舍'}对照
                      </span>
                    </div>
                    {release.runs.length >= 2 && (
                      <button
                        type="button"
                        onClick={() =>
                          setCompareIds([release.runs[0].id, release.runs[1].id])
                        }
                        className="pb-btn-secondary px-3 py-1.5 text-xs font-semibold cursor-pointer"
                      >
                        快速并排对比前两项
                      </button>
                    )}
                  </div>
                  <p className="text-[14.5px] leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                    {release.shortConclusion}
                  </p>
                </div>

                <div className="space-y-4">
                  {release.runs.map((run, idx) => {
                    const swatch = getSubjectSwatch(run.id);
                    const isChecked = compareIds.includes(run.id);
                    return (
                      <article
                        key={run.id}
                        style={{ '--pb-i': idx } as React.CSSProperties}
                        className="pb-card pb-stagger p-5 space-y-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className="h-3 w-3 rounded-[3px] shrink-0"
                                style={{ backgroundColor: swatch.solid }}
                              />
                              <h3 className="text-base font-bold" style={{ color: 'var(--ink-primary)' }}>
                                {run.combo}
                              </h3>
                              {run.approach && (
                                <span
                                  className="px-2 py-0.5 text-xs font-semibold"
                                  style={{
                                    borderRadius: 'var(--radius-sm)',
                                    backgroundColor: 'var(--pill-bg)',
                                    color: 'var(--ink-primary)',
                                    border: '1px solid var(--pill-border)',
                                  }}
                                >
                                  {run.approach}
                                </span>
                              )}
                              {run.displayOnly.timeImpl && (
                                <span className="font-mono-tabular text-xs" style={{ color: 'var(--ink-muted)' }}>
                                  · {run.displayOnly.timeImpl}
                                </span>
                              )}
                            </div>
                            {run.approachSummary && (
                              <p className="text-sm leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                                {run.approachSummary}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => toggleCompare(run.id)}
                              className="pb-btn-secondary inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
                              style={
                                isChecked
                                  ? {
                                      backgroundColor: 'var(--accent-primary)',
                                      color: 'var(--accent-ink)',
                                      borderColor: 'var(--accent-primary)',
                                    }
                                  : undefined
                              }
                            >
                              {isChecked ? (
                                <>
                                  <CheckSquare className="h-3.5 w-3.5" />
                                  <span>已选对照</span>
                                </>
                              ) : (
                                <>
                                  <PlusSquare className="h-3.5 w-3.5" />
                                  <span>加入对照</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => openRunDrawer(run.id)}
                              className="pb-btn-primary px-3 py-1.5 text-xs font-semibold cursor-pointer"
                            >
                              详情与试玩
                            </button>
                          </div>
                        </div>

                        {/* Multi-model Pipeline Flowchart */}
                        {run.pipeline && run.pipeline.length > 0 && (
                          <div className="space-y-2">
                            <div
                              className="text-xs font-bold tracking-wider"
                              style={{ color: 'var(--ink-muted)' }}
                            >
                              角色分工与交接链路（{run.pipeline.length} 阶段）
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                              {run.pipeline.map((step, sIdx) => (
                                <div
                                  key={`${step.role}-${sIdx}`}
                                  className="p-3 space-y-1 relative"
                                  style={{
                                    borderRadius: 'var(--radius-md)',
                                    backgroundColor: 'var(--bg-subtle)',
                                    border: '1px solid var(--border-card)',
                                  }}
                                >
                                  <div className="flex items-center justify-between gap-2 text-xs font-bold">
                                    <span style={{ color: 'var(--ink-primary)' }}>{step.role}</span>
                                    <span
                                      className="font-mono-tabular text-[11px] px-1.5 py-0.5"
                                      style={{
                                        borderRadius: 'var(--radius-sm)',
                                        backgroundColor: 'var(--bg-surface)',
                                        color: 'var(--ink-secondary)',
                                      }}
                                    >
                                      {step.actor}
                                    </span>
                                  </div>
                                  {step.handoff && (
                                    <p
                                      className="text-xs leading-relaxed"
                                      style={{ color: 'var(--ink-secondary)' }}
                                    >
                                      交接：{step.handoff}
                                    </p>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Solution Tradeoffs Matrix */}
                        {run.tradeoffs && (
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                            <div
                              className="p-3 space-y-1.5"
                              style={{
                                borderRadius: 'var(--radius-md)',
                                backgroundColor: 'var(--pass-bg)',
                                border: '1px solid var(--pass-border)',
                              }}
                            >
                              <div
                                className="flex items-center gap-1.5 text-xs font-bold"
                                style={{ color: 'var(--pass-ink)' }}
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>优势亮点</span>
                              </div>
                              <ul className="space-y-1 text-xs leading-relaxed" style={{ color: 'var(--ink-primary)' }}>
                                {(run.tradeoffs.pros ?? []).map((p, i) => (
                                  <li key={i}>• {p}</li>
                                ))}
                              </ul>
                            </div>

                            <div
                              className="p-3 space-y-1.5"
                              style={{
                                borderRadius: 'var(--radius-md)',
                                backgroundColor: 'var(--bg-subtle)',
                                border: '1px solid var(--border-card)',
                              }}
                            >
                              <div
                                className="flex items-center gap-1.5 text-xs font-bold"
                                style={{ color: 'var(--ink-secondary)' }}
                              >
                                <AlertCircle className="h-3.5 w-3.5" />
                                <span>局限 / 代价</span>
                              </div>
                              <ul className="space-y-1 text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                                {(run.tradeoffs.cons ?? []).map((c, i) => (
                                  <li key={i}>• {c}</li>
                                ))}
                              </ul>
                            </div>

                            <div
                              className="p-3 space-y-1.5"
                              style={{
                                borderRadius: 'var(--radius-md)',
                                backgroundColor: 'var(--local-bg)',
                                border: '1px solid var(--local-border)',
                              }}
                            >
                              <div
                                className="text-xs font-bold"
                                style={{ color: 'var(--local-ink)' }}
                              >
                                最适合场景
                              </div>
                              <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-primary)' }}>
                                {run.tradeoffs.bestFor ?? '未记录'}
                              </p>
                            </div>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              </section>
            ) : (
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
                      tab: 'scores',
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
                onSelectRunDetail={(run) => openRunDrawer(run.id)}
              />
            )}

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
                onInspectRun={(run) => openRunDrawer(run.id)}
                onCloseInline={() => setCompareIds([])}
              />
            )}

            {release.knownDiscrepancies && release.knownDiscrepancies.length > 0 && (
              <details className="pb-card overflow-hidden">
                <summary className="px-5 py-4 cursor-pointer hover:bg-[var(--bg-hover)] flex items-center justify-between gap-2 text-[15px] font-semibold select-none">
                  <span className="inline-flex items-center gap-2.5">
                    <Info className="h-4 w-4 opacity-70" />
                    型号与记录口径补充说明
                  </span>
                  <span className="text-sm font-normal opacity-70">展开</span>
                </summary>
                <div
                  className="p-5"
                  style={{
                    borderTop: '1px solid var(--border-hairline)',
                    backgroundColor: 'var(--bg-subtle)',
                  }}
                >
                  <ul className="space-y-2 text-sm leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                    {release.knownDiscrepancies.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="font-mono-tabular opacity-60 shrink-0">•</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </details>
            )}
          </div>
        ) : (
          <section
            role="status"
            className="pb-card p-8 text-center space-y-2"
          >
            <div className="flex justify-center">
              <ReleaseStateBadge status="empty" />
            </div>
            <h2 className="text-base font-bold" style={{ color: 'var(--ink-primary)' }}>
              {topic.id}-{currentTrack.id} 尚未发布评分结果
            </h2>
            <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>
              未出结果的课题与档位保持「尚未发布结果」状态，不以 0 分顶替。
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => switchTab('guide')}
                className="pb-btn-primary px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                查看公开评分标准与 Prompt
              </button>
            </div>
          </section>
        )
      )}

      {/* ==================== MODULE 3: RULES & SELF-EVAL (规则与自测) ==================== */}
      {activeTab === 'guide' && (
        <div className="space-y-6 min-w-0">
          <TopicBriefRegion topic={topic} track={currentTrack} />
          <TopicRubricAndGuide
            topic={topic}
            activeTrack={currentTrack}
            onSelectTrack={switchTrack}
          />
        </div>
      )}

      {/* Shared Run Detail Drawer (works seamlessly from both Gallery and Scoring) */}
      {release && (
        <RunDetailDrawer
          topic={topic}
          track={currentTrack}
          release={release}
          run={detailRun}
          activeSetId={activeSet?.id}
          isCompared={detailRun ? compareIds.includes(detailRun.id) : false}
          onToggleCompare={toggleCompare}
          onJumpToScores={
            activeTab !== 'scores'
              ? () => {
                  onNavigate(
                    {
                      page: 'topic',
                      topicId: topic.id,
                      trackId: currentTrack.id,
                      tab: 'scores',
                      setId: activeSet?.id,
                      runId: undefined,
                    },
                    { replace: true, preserveScroll: true }
                  );
                }
              : undefined
          }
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
                tab: activeTab,
                setId: activeSet?.id,
                runId: undefined,
              },
              { replace: true, preserveScroll: true }
            )
          }
        />
      )}
    </div>
  );
};
