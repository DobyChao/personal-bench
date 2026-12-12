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
import {
  getP0List,
  getRankedRuns,
  getReleaseForTrack,
  getRubricDimensions,
  getTopicModules,
  isPresentationTrack,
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
  TopicPosterArtwork,
} from '../extensions/topicSlots';
import { CompareWorkbench } from '../components/compare/CompareWorkbench';
import {
  RubricWeightBar,
  TopicRubricAndGuide,
} from '../components/guide/TopicRubricAndGuide';
import { TrackLeaderboard } from '../components/leaderboard/TrackLeaderboard';
import type { TopicAddonAction } from '../components/layout/AppShell';

interface TopicPageProps {
  bundle: ContentBundle;
  topicId: string;
  trackId?: string;
  tab?: TopicTab;
  setId?: string;
  runId?: string;
  section?: string;
  onNavigate: (
    next: RouteState,
    options?: { replace?: boolean; preserveScroll?: boolean }
  ) => void;
  onOpenAddon?: (addon: TopicAddonAction, topicId: string, trackId: string) => void;
}

const MODULE_LABELS: Record<TopicTab, string> = {
  works: '作品展厅',
  scores: '评测与对比',
  guide: '课题与复现',
};

export const TopicPage: React.FC<TopicPageProps> = ({
  bundle,
  topicId,
  trackId,
  tab,
  setId,
  runId,
  section,
  onNavigate,
  onOpenAddon,
}) => {
  const topicIdx = bundle.topics.findIndex((t) => t.id === topicId);
  const topic = topicIdx >= 0 ? bundle.topics[topicIdx] : bundle.topics[0];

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

  // 模块页签按课题的数据能力给出：展示型课题没有「评测与对比」，落在它上面的链接退回默认模块
  const modules = getTopicModules(currentTrack);
  const isPresentation = isPresentationTrack(currentTrack);
  const fallbackTab: TopicTab = release ? 'works' : 'guide';
  const activeTab: TopicTab = tab && modules.some((m) => m.id === tab) ? tab : fallbackTab;
  const moduleLabel = modules.find((m) => m.id === activeTab)?.label ?? MODULE_LABELS[activeTab];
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

  // 兼容旧的 ?run=<id> 抽屉深链：直接替换为独立详情页
  useEffect(() => {
    if (!release || !runId) return;
    if (!release.runs.some((r) => r.id === runId)) return;
    onNavigate(
      {
        page: 'result',
        topicId: topic.id,
        trackId: currentTrack.id,
        runId,
        setId: activeSet?.id,
        from: activeTab === 'scores' ? 'scores' : 'works',
      },
      { replace: true }
    );
  }, [release, runId, topic.id, currentTrack.id, activeSet?.id, activeTab, onNavigate]);

  // 跨页签从侧栏二级菜单跳转至课题说明的分节锚点时，待节点挂载后滚到对应子标题
  useEffect(() => {
    if (activeTab !== 'guide' || !section) return;
    const target = document.getElementById(section);
    if (!target) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({
      behavior: prefersReduced ? 'auto' : 'smooth',
      block: 'start',
    });
  }, [activeTab, section, topic.id, currentTrack.id]);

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

  const openRunDetail = (targetRunId: string) => {
    onNavigate({
      page: 'result',
      topicId: topic.id,
      trackId: currentTrack.id,
      runId: targetRunId,
      setId: activeSet?.id,
      from: activeTab === 'scores' ? 'scores' : 'works',
    });
  };

  const canCompare = (release?.runs.length ?? 0) >= 2;
  const hasScoringSets = (release?.scoringSets.length ?? 0) > 0;
  const hasSampleDataArtifacts = Boolean(
    release?.runs.some((r) => r.artifacts.some((a) => a.hasSampleData))
  );
  const trackDimensions = getRubricDimensions(topic, currentTrack);
  const trackP0List = getP0List(topic, currentTrack);
  const hasSolutionInsights = Boolean(
    release?.runs.some(
      (r) => (r.pipeline?.length ?? 0) > 0 || Boolean(r.tradeoffs) || Boolean(r.approach)
    )
  );
  const hasPipelineRuns = Boolean(release?.runs.some((r) => (r.pipeline?.length ?? 0) > 0));

  return (
    <div key={`${topic.id}-${currentTrack.id}-${activeTab}`} className="space-y-7 min-w-0 pb-enter">
      {/* Ultra-clean Canvas Header — navigation & Add-ons live in the drill-down sidebar */}
      <header
        className="pb-5 space-y-2.5"
        style={{ borderBottom: 'var(--head-rule)' }}
      >
        <div
          className="flex items-center gap-2 flex-wrap text-[13px]"
          style={{ color: 'var(--ink-muted)' }}
        >
          <span
            className="inline-flex items-center font-mono-tabular font-bold leading-snug px-2.5 py-0.5"
            style={{
              borderRadius: 'var(--radius-sm)',
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--accent-ink)',
            }}
          >
            {topic.tracks.length > 1 ? `${topic.id} · ${currentTrack.id} 档` : topic.id}
          </span>
          <span>·</span>
          <span className="font-semibold" style={{ color: 'var(--ink-primary)' }}>
            {moduleLabel}
          </span>
          <span>·</span>
          <span>{topic.subject}</span>
          {topic.isDemo ? (
            <span
              className="px-2 py-0.5 text-xs font-bold"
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
              className="px-2 py-0.5 text-xs font-bold"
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

        <h1 className="pb-display">{topic.title}</h1>

        {/* 发布状态前置：结果是否已公开是全页最关键的判断依据，放在标题下方首屏可见 */}
        {release && !topic.isDemo && (
          <div className="flex items-center gap-2 flex-wrap">
            <ReleaseStateBadge
              status={release.status}
              primaryDesignated={isPrimaryDesignated}
            />
            {release.date && (
              <time
                dateTime={release.date}
                className="font-mono-tabular text-[13px]"
                style={{ color: 'var(--ink-muted)' }}
              >
                更新于 {release.date}
              </time>
            )}
          </div>
        )}

        <p
          className="text-[15.5px] sm:text-base leading-[1.7] max-w-3xl"
          style={{ color: 'var(--ink-secondary)' }}
        >
          {topic.brief ?? topic.summary}
        </p>

        {/* Mobile-only compact module & toolbox strip (hidden on lg+ where drill-down sidebar handles it) */}
        <div className="lg:hidden pt-3 space-y-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {modules.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => switchTab(m.id)}
                className="px-3 py-1.5 text-xs font-semibold cursor-pointer"
                style={{
                  borderRadius: 'var(--radius-sm)',
                  border: 'var(--border-w) solid var(--border-card)',
                  backgroundColor:
                    activeTab === m.id ? 'var(--accent-primary)' : 'var(--bg-surface)',
                  color: activeTab === m.id ? 'var(--accent-ink)' : 'var(--ink-secondary)',
                }}
              >
                {m.label}
              </button>
            ))}
          </div>

          {canCompare && onOpenAddon && (
            <div className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--ink-muted)' }}>
              <span>对照工具：</span>
              <button
                type="button"
                onClick={() => onOpenAddon('blind', topic.id, currentTrack.id)}
                className="pb-btn-secondary inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold cursor-pointer"
              >
                <EyeOff className="h-3.5 w-3.5" />
                <span>盲测 PK</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenAddon('curtain', topic.id, currentTrack.id)}
                className="pb-btn-secondary inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold cursor-pointer"
              >
                <MoveHorizontal className="h-3.5 w-3.5" />
                <span>拉帘对比</span>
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
            <div className="pb-section-head">
              <h2 className="pb-section-title">作品展厅</h2>
              <span
                className="font-mono-tabular text-xs"
                style={{ color: 'var(--ink-muted)' }}
              >
                {rankedRuns.length} 份交付
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
              <div className="flex items-center gap-2.5 flex-wrap">
                {topic.isDemo && (
                  <span
                    className="inline-flex items-center rounded px-2 py-0.5 text-xs font-semibold"
                    style={{
                      backgroundColor: 'var(--draft-bg)',
                      color: 'var(--draft-ink)',
                      border: '1px solid var(--draft-border)',
                    }}
                  >
                    结构示例 · 按数据字段自动呈现
                  </span>
                )}
                <span style={{ color: 'var(--ink-secondary)' }}>
                  点击任意作品查看详情、交互试玩{hasScoringSets ? '及评委评价' : '与方案剖析'}
                </span>
                {hasSampleDataArtifacts && (
                  <span
                    className="inline-flex items-center rounded px-2 py-0.5 text-xs font-medium"
                    style={{
                      backgroundColor: 'var(--draft-bg)',
                      color: 'var(--draft-ink)',
                      border: '1px solid var(--draft-border)',
                    }}
                  >
                    注：截图内数字为受试时的虚构示例数据
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => switchTab('scores')}
                className="pb-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer shrink-0"
              >
                {hasScoringSets ? (
                  <Scale className="h-3.5 w-3.5" />
                ) : hasPipelineRuns ? (
                  <GitMerge className="h-3.5 w-3.5" />
                ) : (
                  <Layers className="h-3.5 w-3.5" />
                )}
                <span>进入评测与对比</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Clean Artwork Gallery Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {rankedRuns.map(({ run, scoreEntry }, idx) => {
                const identity = getRunIdentity(run);
                const swatch = getSubjectSwatch(run.id);
                const failOrZeroReason = getZeroOrFailReason(run, scoreEntry);
                const useComboHeadline =
                  !hasScoringSets || Boolean(run.pipeline?.length) || Boolean(run.approach);

                return (
                  <article
                    key={run.id}
                    style={{ '--pb-i': idx } as React.CSSProperties}
                    className="pb-card pb-card-interactive pb-stagger overflow-hidden flex flex-col min-w-0"
                  >
                    {/* 顶部色条：用作品 subject 色做视觉身份锚点，与首页课题卡色条呼应 */}
                    <div
                      aria-hidden="true"
                      style={{ backgroundColor: swatch.solid, height: 'var(--rule-accent)' }}
                    />

                    {/* Preview Well */}
                    <div
                      className="pb-preview-well p-2.5 sm:p-3"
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
                        hideFootnote
                        scope="primary"
                      />
                    </div>

                    {/* Minimal Artwork Meta Footer (Click to open details) */}
                    <button
                      type="button"
                      onClick={() => openRunDetail(run.id)}
                      className="p-4 text-left flex-1 flex flex-col gap-2.5 cursor-pointer hover:bg-[var(--bg-hover)] transition-colors"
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
                              {useComboHeadline ? run.combo : identity.primaryTitle}
                            </span>
                            {!useComboHeadline && (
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
                          ) : !hasScoringSets ? (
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
                                : run.approach ?? '方案交付'}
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

                      {failOrZeroReason ? (
                        <div
                          className="w-full mt-auto rounded px-2.5 py-1.5 text-xs leading-relaxed"
                          style={{
                            backgroundColor: 'var(--fail-bg)',
                            color: 'var(--fail-ink)',
                            border: '1px solid var(--fail-border)',
                          }}
                        >
                          原因：{failOrZeroReason}
                        </div>
                      ) : run.tradeoffs?.cons?.[0] ? (
                        <div
                          className="w-full mt-auto rounded px-2.5 py-1.5 text-xs leading-relaxed"
                          style={{
                            backgroundColor: 'var(--bg-rail)',
                            color: 'var(--ink-secondary)',
                            border: '1px solid var(--border-hairline)',
                          }}
                        >
                          <span className="font-semibold" style={{ color: 'var(--ink-muted)' }}>
                            取舍：
                          </span>
                          {run.tradeoffs.cons[0]}
                        </div>
                      ) : null}
                    </button>
                  </article>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="space-y-6 min-w-0">
            <section
              role="status"
              className="pb-card overflow-hidden grid grid-cols-1 md:grid-cols-[260px_minmax(0,1fr)]"
            >
              <TopicPosterArtwork
                topic={topic}
                className="h-full min-h-[180px] border-b md:border-b-0 md:border-r border-[var(--border-hairline)]"
              />
              <div className="p-5 sm:p-6 flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <ReleaseStateBadge
                      status="empty"
                      emptyLabel={isPresentation ? '暂无解决方案' : undefined}
                    />
                    <span className="font-mono-tabular text-xs" style={{ color: 'var(--ink-muted)' }}>
                      {topic.tracks.length > 1 ? `${topic.id} · ${currentTrack.id} 档` : topic.id}
                    </span>
                  </div>
                  <h2 className="text-lg font-bold" style={{ color: 'var(--ink-primary)' }}>
                    {isPresentation
                      ? '暂无解决方案'
                      : topic.tracks.length > 1
                        ? '该档位暂无已录入交付作品'
                        : '该课题暂无已录入交付作品'}
                  </h2>
                  <p className="text-sm leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                    {isPresentation
                      ? '本课题为展示型：只陈述问题，不发提示词给受试，也不做百分制评分。方案就绪后会在这里并列呈现。'
                      : topic.tagline ?? topic.brief ?? '未出结果的课题保持「尚未发布结果」状态，不以 0 分顶替。你可以复制初始 Prompt 自己开跑，或交给 Agent 批量跑完后自动收录展示。'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => switchTab('guide')}
                    className="pb-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold cursor-pointer"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>{isPresentation ? '查看课题说明 →' : '查看课题海报与初始 Prompt →'}</span>
                  </button>
                  {bundle.workbench?.enabled && onOpenAddon && (
                    <button
                      type="button"
                      onClick={() => onOpenAddon('agent-prompts', topic.id, currentTrack.id)}
                      className="pb-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold cursor-pointer"
                    >
                      <span>{isPresentation ? '用 Agent 录入解决方案' : '用 Agent 录入作品'}</span>
                    </button>
                  )}
                </div>
              </div>
            </section>
            <TopicBriefRegion topic={topic} track={currentTrack} />
          </div>
        )
      )}

      {/* ==================== MODULE 2: ANALYSIS (评测与对比：评分榜与方案剖析可自由共存) ==================== */}
      {activeTab === 'scores' && (
        release ? (
          <div className="space-y-6 min-w-0">
            <ReleaseExtraRegion
              topic={topic}
              track={currentTrack}
              release={release}
            />
            {hasScoringSets && (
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
                onSelectRunDetail={(run) => openRunDetail(run.id)}
              />
            )}

            {(hasSolutionInsights || !hasScoringSets) && (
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
                        {hasPipelineRuns ? (
                          <GitMerge className="h-3.5 w-3.5" />
                        ) : (
                          <Layers className="h-3.5 w-3.5" />
                        )}
                        方案与协作剖析
                      </span>
                      <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                        {hasScoringSets
                          ? '补充展示各方案的协作链路与工程取舍'
                          : '本组未设百分制总分排名，按协作链路与工程取舍对照'}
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
                  {release.shortConclusion && (
                    <p className="text-[14.5px] leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                      {release.shortConclusion}
                    </p>
                  )}
                </div>

                <div className="space-y-4">
                  {release.runs
                    .filter((r) => !hasScoringSets || Boolean(r.pipeline?.length) || Boolean(r.tradeoffs) || Boolean(r.approach))
                    .map((run, idx) => {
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
                                onClick={() => openRunDetail(run.id)}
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
            )}

            {compareIds.length === 1 && (
              <div className="rounded-md border border-[var(--local-border)] bg-[var(--local-bg)] px-4 py-3 flex items-center justify-between gap-2 text-sm text-[var(--local-ink)]">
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
                onInspectRun={(run) => openRunDetail(run.id)}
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
          <div className="space-y-5 min-w-0">
            <section
              role="status"
              className="pb-card p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4"
            >
              <div className="space-y-1.5 max-w-2xl">
                <div className="flex items-center gap-2 flex-wrap">
                  <ReleaseStateBadge status="empty" />
                  <h2 className="text-base font-bold" style={{ color: 'var(--ink-primary)' }}>
                    {topic.tracks.length > 1
                      ? `${topic.id}-${currentTrack.id} 尚未发布评分结果`
                      : `${topic.id} 尚未发布评分结果`}
                  </h2>
                </div>
                <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>
                  未出结果的课题与档位保持「尚未发布结果」状态，不以 0 分顶替。下方为{topic.tracks.length > 1 ? '本档' : '本课题'}公开的门槛与评分维度预告。
                </p>
              </div>
              <button
                type="button"
                onClick={() => switchTab('guide')}
                className="pb-btn-primary px-4 py-2 text-xs font-semibold cursor-pointer shrink-0"
              >
                查看完整细则与 Prompt →
              </button>
            </section>

            {(trackDimensions.length > 0 || trackP0List.length > 0) && (
              <section className="pb-card p-5 sm:p-6 space-y-5">
                {trackDimensions.length > 0 && (
                  <RubricWeightBar dimensions={trackDimensions} />
                )}
                {trackP0List.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="text-xs font-bold" style={{ color: 'var(--ink-primary)' }}>
                      P0 一票否决门槛（{trackP0List.length} 项）
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {trackP0List.map((item, idx) => (
                        <div
                          key={idx}
                          className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-rail)] px-3 py-2 text-xs flex items-start gap-2"
                          style={{ color: 'var(--ink-secondary)' }}
                        >
                          <span className="font-mono-tabular font-bold shrink-0" style={{ color: 'var(--pass-ink)' }}>
                            P0-{idx + 1}
                          </span>
                          <span>{item}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            )}
          </div>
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
    </div>
  );
};
