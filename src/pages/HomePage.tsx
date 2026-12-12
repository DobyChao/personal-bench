import React from 'react';
import {
  ArrowRight,
  BookOpen,
  Columns,
  FileCode2,
  Scale,
} from 'lucide-react';
import {
  getRunIdentity,
  getSubjectSwatch,
  getZeroOrFailReason,
} from '../config/palette';
import {
  getRankedRuns,
  getTopicReleases,
  resolveActiveScoringSet,
} from '../data/selectors';
import { buildHashHref, type RouteState } from '../hooks/useHashRouter';
import type { ContentBundle } from '../types/content';
import { RunArtifactRegion } from '../extensions/topicSlots';
import {
  RankBadge,
  ReleaseStateBadge,
  StatusBadge,
} from '../components/common/Badges';

interface HomePageProps {
  bundle: ContentBundle;
  onNavigate: (next: RouteState) => void;
}

export const HomePage: React.FC<HomePageProps> = ({ bundle, onNavigate }) => {
  const topicById = new Map(bundle.topics.map((t) => [t.id, t]));
  const sortedReleases = [...bundle.releases].sort((a, b) => {
    const aDemo = topicById.get(a.topicId)?.isDemo ? 1 : 0;
    const bDemo = topicById.get(b.topicId)?.isDemo ? 1 : 0;
    if (aDemo !== bDemo) return aDemo - bDemo;
    return b.date.localeCompare(a.date);
  });
  const realTopics = bundle.topics.filter((t) => !t.isDemo);
  const demoTopics = bundle.topics.filter((t) => t.isDemo);

  // 首屏数据带：真实课题数与结果组数（不含结构示例，避免把示例当成绩）
  const realReleases = sortedReleases.filter(
    (r) => !topicById.get(r.topicId)?.isDemo
  );
  const totalDeliveries = realReleases.reduce(
    (sum, r) => sum + r.runs.length,
    0
  );

  return (
    <div className="space-y-10 min-w-0 pb-enter">
      {/* Editorial Hero：眉标 + 展示级标题 + 副标题与数据带 */}
      <section className="pb-6 border-b border-[var(--border-hairline)]">
        <div className="space-y-3">
          <div className="pb-eyebrow">AI 评测作品展 · 自拟课题</div>
          <h1 className="pb-display">
            自拟课题，评测「AI 模型 + harness」真实交付
          </h1>
        </div>

        <div className="mt-5 flex flex-col sm:flex-row sm:items-end justify-between gap-5">
          <p
            className="text-[15.5px] leading-relaxed max-w-xl"
            style={{ color: 'var(--ink-secondary)' }}
          >
            同题同档对照实际作品与分差；公开完整评分标准与初始 Prompt，支持本地复现。
          </p>

          <div className="flex flex-wrap items-end gap-6 shrink-0">
            <div className="flex items-end gap-5">
              <div className="pb-stat">
                <span className="pb-stat-value">{realTopics.length}</span>
                <span className="pb-stat-label">已公开课题</span>
              </div>
              <div className="pb-stat">
                <span className="pb-stat-value">{totalDeliveries}</span>
                <span className="pb-stat-label">交付作品</span>
              </div>
            </div>

            <a
              href={buildHashHref({ page: 'catalog' })}
              onClick={(e) => {
                e.preventDefault();
                onNavigate({ page: 'catalog' });
              }}
              className="pb-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold"
            >
              <BookOpen className="h-4 w-4" />
              浏览题库与 Prompt
            </a>
          </div>
        </div>
      </section>

      {/* Latest Updates Section (A06) */}
      <section className="space-y-5">
        <div className="pb-section-head">
          <h2 className="pb-section-title">最新评测更新</h2>
          <span
            className="font-mono-tabular text-xs"
            style={{ color: 'var(--ink-muted)' }}
          >
            {realReleases.length} 个课题已更新
          </span>
        </div>

        {sortedReleases.length === 0 ? (
          <div className="pb-card p-6 space-y-2">
            <div className="flex items-center gap-2.5 flex-wrap">
              <ReleaseStateBadge status="empty" />
              <span className="text-base font-bold" style={{ color: 'var(--ink-primary)' }}>
                首发课题 E01–E03 已开放评分标准与自测提示词
              </span>
            </div>
            <p className="text-[15px] leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
              点击下方任意课题即可查看 100 分判分口径，或复制初始 Prompt 自行测试。
            </p>
          </div>
        ) : (
          sortedReleases.map((release) => {
            const topic = topicById.get(release.topicId);
            if (!topic) return null;
            const track =
              topic.tracks.find((tr) => tr.id === release.trackId) ??
              topic.tracks[0];
            const { activeSet, isPrimaryDesignated } =
              resolveActiveScoringSet(release);
            const ranked = getRankedRuns(release, activeSet?.id);
            const hasScoringSets = release.scoringSets.length > 0;

            // 评分口径：从最高分作品的维度结构取，展示分数由什么构成
            const topScore = ranked[0]?.scoreEntry;
            const rubricDimensions = topScore?.dimensions ?? [];
            const rubricTotal = rubricDimensions.reduce(
              (sum, d) => sum + (d.max ?? 0),
              0
            );

            // 无评分课题的方案路线（去重，最多 4 条，避免堆满）
            const approachLabels = Array.from(
              new Set(
                ranked
                  .map(({ run }) => run.approach?.trim())
                  .filter((a): a is string => Boolean(a))
              )
            ).slice(0, 4);

            const spotlightRun =
              ranked.find(
                (r) =>
                  r.run.id === 'S-cursor-carbon' && r.run.artifacts.length > 0
              )?.run ??
              ranked.find((r) =>
                r.run.artifacts.some((a) => a.type === 'image')
              )?.run ??
              ranked.find((r) => r.run.artifacts.length > 0)?.run;

            return (
              <article
                key={release.id}
                className="pb-card-raised pb-accent-rule overflow-hidden"
              >
                {/* Clean Update Header */}
                <div
                  className="p-5 sm:p-6 flex flex-wrap items-start justify-between gap-4"
                  style={{ borderBottom: '1px solid var(--border-hairline)' }}
                >
                  <div className="space-y-2.5 max-w-2xl min-w-0">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span
                        className="px-2.5 py-0.5 font-mono-tabular text-xs font-bold"
                        style={{
                          borderRadius: 'var(--radius-sm)',
                          backgroundColor: 'var(--accent-primary)',
                          color: 'var(--accent-ink)',
                        }}
                      >
                        {topic.id}-{track.id}
                      </span>
                      {topic.isDemo ? (
                        <span className="rounded border border-[var(--draft-border)] bg-[var(--draft-bg)] px-2 py-0.5 text-xs font-semibold text-[var(--draft-ink)]">
                          结构示例
                        </span>
                      ) : (
                        <ReleaseStateBadge
                          status={release.status}
                          primaryDesignated={isPrimaryDesignated}
                        />
                      )}
                      <time
                        dateTime={release.date}
                        className="font-mono-tabular text-[13px] ml-auto"
                        style={{ color: 'var(--ink-muted)' }}
                      >
                        {release.date}
                      </time>
                    </div>

                    <h3
                      className="text-[22px] sm:text-2xl font-bold tracking-tight leading-snug"
                      style={{ color: 'var(--ink-primary)' }}
                    >
                      <a
                        href={buildHashHref({
                          page: 'topic',
                          topicId: topic.id,
                          trackId: track.id,
                        })}
                        onClick={(e) => {
                          e.preventDefault();
                          onNavigate({
                            page: 'topic',
                            topicId: topic.id,
                            trackId: track.id,
                          });
                        }}
                        className="hover:underline"
                      >
                        {topic.title}
                      </a>
                    </h3>

                    <p
                      className="text-[14.5px] leading-[1.7] line-clamp-2 [text-wrap:pretty]"
                      style={{ color: 'var(--ink-secondary)' }}
                      title={release.shortConclusion}
                    >
                      {release.shortConclusion}
                    </p>

                    {activeSet && (
                      <div
                        className="inline-flex items-center gap-2 text-[13px] pt-0.5"
                        style={{ color: 'var(--ink-secondary)' }}
                      >
                        <Scale className="h-4 w-4 opacity-70 shrink-0" />
                        <span>
                          评委：<strong style={{ color: 'var(--ink-primary)' }}>{activeSet.judge}</strong>
                          {' · '}
                          {activeSet.standard}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    {ranked.length >= 2 && (
                      <a
                        href={buildHashHref({
                          page: 'compare',
                          topicId: topic.id,
                          trackId: track.id,
                          a: ranked[0].run.id,
                          b: ranked[1].run.id,
                        })}
                        onClick={(e) => {
                          e.preventDefault();
                          onNavigate({
                            page: 'compare',
                            topicId: topic.id,
                            trackId: track.id,
                            a: ranked[0].run.id,
                            b: ranked[1].run.id,
                          });
                        }}
                        className="pb-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-[13.5px] font-semibold"
                      >
                        <Columns className="h-4 w-4" />
                        对照作品
                      </a>
                    )}

                    <a
                      href={buildHashHref({
                        page: 'topic',
                        topicId: topic.id,
                        trackId: track.id,
                      })}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate({
                          page: 'topic',
                          topicId: topic.id,
                          trackId: track.id,
                        });
                      }}
                      className="pb-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-[13.5px] font-semibold"
                    >
                      {hasScoringSets ? '查看完整榜单' : '查看作品展厅'}
                      <ArrowRight className="h-4 w-4" />
                    </a>
                  </div>
                </div>

                {/* Split Body: Mobile shows spotlight artwork first, Desktop shows Leaderboard + Spotlight */}
                <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] divide-y lg:divide-y-0 lg:divide-x divide-[var(--border-hairline)]">
                  <div className="p-5 sm:p-6 min-w-0 order-last lg:order-first flex flex-col">
                    <div
                      className="mb-3 flex items-baseline justify-between gap-2"
                    >
                      <span
                        className="text-sm font-semibold"
                        style={{ color: 'var(--ink-secondary)' }}
                      >
                        {hasScoringSets
                          ? `同题小榜单（${topic.id}-${track.id}）`
                          : `方案与成果一览（${topic.id}-${track.id}）`}
                      </span>
                      <span
                        className="font-mono-tabular text-xs shrink-0"
                        style={{ color: 'var(--ink-muted)' }}
                      >
                        {ranked.length} 份交付
                      </span>
                    </div>

                    <div className="rounded-md border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)] overflow-hidden">
                      {ranked.map(({ run, officialRank, scoreEntry }) => {
                        const swatch = getSubjectSwatch(run.id);
                        const identity = getRunIdentity(run);
                        const hasTotal = typeof scoreEntry?.total === 'number';
                        const failOrZeroReason = getZeroOrFailReason(
                          run,
                          scoreEntry
                        );

                        return (
                          <a
                            key={run.id}
                            href={buildHashHref({
                              page: 'result',
                              topicId: topic.id,
                              trackId: track.id,
                              runId: run.id,
                              setId: activeSet?.id,
                            })}
                            onClick={(e) => {
                              e.preventDefault();
                              onNavigate({
                                page: 'result',
                                topicId: topic.id,
                                trackId: track.id,
                                runId: run.id,
                                setId: activeSet?.id,
                              });
                            }}
                            className="pb-rank-row px-4 py-3.5"
                          >
                            <div className="flex items-center justify-between gap-4">
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  {hasScoringSets && <RankBadge rank={officialRank} />}
                                  <span
                                    className="h-2.5 w-2.5 rounded-[3px] shrink-0"
                                    style={{ backgroundColor: swatch.solid }}
                                  />
                                  <div className="flex items-baseline gap-2 flex-wrap min-w-0">
                                    <span className="text-[15px] font-semibold text-[var(--ink-primary)] truncate">
                                      {hasScoringSets ? identity.primaryTitle : run.combo}
                                    </span>
                                    {hasScoringSets && (
                                      <span className="text-[12.5px] text-[var(--ink-muted)] truncate">
                                        {identity.harnessLabel}
                                        {!run.model ? ' · 模型未记录' : ''}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-3 shrink-0">
                                {hasTotal && (
                                  <div className="hidden sm:block w-24 h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                                    <div
                                      className="h-full rounded-full"
                                      style={{
                                        width: `${scoreEntry.total}%`,
                                        backgroundColor: swatch.solid,
                                      }}
                                    />
                                  </div>
                                )}
                                <StatusBadge status={run.p0} />
                                {hasTotal ? (
                                  <span className="pb-score w-11 text-right">
                                    {scoreEntry.total}
                                  </span>
                                ) : !hasScoringSets ? (
                                  <span className="rounded border border-[var(--border-card)] bg-[var(--bg-canvas)] px-2 py-0.5 font-mono-tabular text-xs font-semibold text-[var(--ink-primary)] max-w-[9rem] truncate">
                                    {run.pipeline?.length
                                      ? `${run.pipeline.length} 步协作`
                                      : run.approach ?? '方案交付'}
                                  </span>
                                ) : (
                                  <span className="text-xs text-[var(--ink-muted)]">
                                    未出结果
                                  </span>
                                )}
                              </div>
                            </div>

                            {failOrZeroReason && (
                              <p className="mt-2 pl-5 text-xs leading-relaxed text-[var(--fail-ink)]">
                                原因：{failOrZeroReason}
                              </p>
                            )}
                          </a>
                        );
                      })}
                    </div>

                    {/* 评分口径概览：填补左栏空白，同时让访客一眼看到分数由什么构成 */}
                    {activeSet && rubricDimensions.length > 0 && (
                      <div className="mt-auto pt-4">
                        <div
                          className="mb-2 flex items-baseline justify-between gap-2"
                        >
                          <span
                            className="text-xs font-semibold"
                            style={{ color: 'var(--ink-secondary)' }}
                          >
                            评分口径（{activeSet.standard}）
                          </span>
                          <span
                            className="font-mono-tabular text-xs"
                            style={{ color: 'var(--ink-muted)' }}
                          >
                            {rubricTotal} 分制
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {rubricDimensions.map((d) => (
                            <span
                              key={d.id}
                              className="inline-flex items-baseline gap-1.5 rounded border border-[var(--border-card)] bg-[var(--bg-canvas)] px-2 py-1 text-xs"
                              style={{ color: 'var(--ink-secondary)' }}
                            >
                              <span>{d.label}</span>
                              <span
                                className="font-mono-tabular font-semibold"
                                style={{ color: 'var(--ink-muted)' }}
                              >
                                {d.max}
                              </span>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* 无评分课题：列出各方案路线，避免左栏空置（A11：不虚构分数，只呈现已有方案信息） */}
                    {!activeSet && approachLabels.length > 0 && (
                      <div className="mt-auto pt-4">
                        <div className="mb-2 flex items-baseline justify-between gap-2">
                          <span
                            className="text-xs font-semibold"
                            style={{ color: 'var(--ink-secondary)' }}
                          >
                            方案路线
                          </span>
                          <span
                            className="font-mono-tabular text-xs"
                            style={{ color: 'var(--ink-muted)' }}
                          >
                            不设百分制
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {approachLabels.map((label, i) => (
                            <span
                              key={`${label}-${i}`}
                              className="rounded border border-[var(--border-card)] bg-[var(--bg-canvas)] px-2 py-1 text-xs"
                              style={{ color: 'var(--ink-secondary)' }}
                            >
                              {label}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {spotlightRun && (
                    <div
                      className="p-4 sm:p-5 flex flex-col justify-start min-w-0 order-first lg:order-last lg:max-h-[420px]"
                      style={{ backgroundColor: 'var(--preview-well)' }}
                    >
                      <RunArtifactRegion
                        topicId={topic.id}
                        track={track}
                        run={spotlightRun}
                        subjectLabel={spotlightRun.combo}
                        compact
                        hideFootnote
                        scope="primary"
                      />
                    </div>
                  )}
                </div>
              </article>
            );
          })
        )}
      </section>

      {/* Topic Directory Overview (Real & Local first, Demos cleanly separated) */}
      <section className="space-y-5">
        <div className="pb-section-head">
          <h2 className="pb-section-title">课题概览</h2>
          <a
            href={buildHashHref({ page: 'catalog' })}
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ page: 'catalog' });
            }}
            className="text-xs font-semibold underline underline-offset-4"
            style={{ color: 'var(--ink-secondary)' }}
          >
            查看全部蓝图封面 ({bundle.topics.length}) →
          </a>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {realTopics.map((topic) => {
            const rel = getTopicReleases(bundle, topic.id)[0];

            return (
              <article
                key={topic.id}
                className="pb-card pb-card-interactive p-5 flex flex-col justify-between gap-4 min-w-0"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span
                      className="px-2.5 py-0.5 font-mono-tabular text-xs font-bold"
                      style={{
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: 'var(--accent-primary)',
                        color: 'var(--accent-ink)',
                      }}
                    >
                      {topic.id}
                    </span>
                    <ReleaseStateBadge
                      status={rel?.status ?? 'empty'}
                      primaryDesignated={Boolean(rel?.primarySetId)}
                    />
                  </div>

                  <h3
                    className="text-lg font-bold tracking-tight"
                    style={{ color: 'var(--ink-primary)' }}
                  >
                    <a
                      href={buildHashHref({ page: 'topic', topicId: topic.id })}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate({ page: 'topic', topicId: topic.id });
                      }}
                      className="hover:underline"
                    >
                      {topic.title}
                    </a>
                  </h3>

                  <p
                    className="text-sm leading-relaxed line-clamp-2"
                    style={{ color: 'var(--ink-secondary)' }}
                  >
                    {topic.tagline ?? topic.brief ?? topic.summary}
                  </p>

                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {topic.tracks.map((tr) => (
                      <span
                        key={tr.id}
                        className="rounded bg-[var(--bg-subtle)] border border-[var(--border-card)] px-2 py-0.5 font-mono-tabular text-xs text-[var(--ink-secondary)]"
                      >
                        {tr.id} · {tr.shortLabel ?? tr.label}
                      </span>
                    ))}
                  </div>
                </div>

                <div
                  className="pt-3 flex items-center justify-between gap-2 text-[13.5px]"
                  style={{ borderTop: '1px solid var(--border-hairline)' }}
                >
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
                    className="inline-flex items-center gap-1.5 font-medium hover:underline"
                    style={{ color: 'var(--ink-secondary)' }}
                  >
                    <FileCode2 className="h-4 w-4" />
                    自测与标准
                  </a>

                  <a
                    href={buildHashHref({ page: 'topic', topicId: topic.id })}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate({ page: 'topic', topicId: topic.id });
                    }}
                    className="inline-flex items-center gap-1 font-semibold hover:underline"
                    style={{ color: 'var(--ink-primary)' }}
                  >
                    查看
                    <ArrowRight className="h-4 w-4" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>

        {demoTopics.length > 0 && (
          <div className="pt-2 flex flex-wrap items-center gap-2 text-xs" style={{ color: 'var(--ink-muted)' }}>
            <span>结构示例（仅本地工作台）：</span>
            {demoTopics.map((d) => (
              <a
                key={d.id}
                href={buildHashHref({ page: 'topic', topicId: d.id })}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate({ page: 'topic', topicId: d.id });
                }}
                className="pb-btn-secondary inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium"
              >
                <span className="font-mono-tabular font-bold">{d.id}</span>
                <span>{d.title}</span>
              </a>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
