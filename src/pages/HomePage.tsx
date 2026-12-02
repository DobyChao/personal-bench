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

  return (
    <div className="space-y-9 min-w-0 pb-enter">
      {/* Spacious, Concise Hero */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-5 pb-2">
        <div className="space-y-2 max-w-2xl">
          <h1
            className="text-2xl sm:text-[28px] font-bold tracking-tight leading-snug"
            style={{ color: 'var(--ink-primary)' }}
          >
            自拟课题，评测「AI 模型 + harness」真实交付
          </h1>
          <p
            className="text-[15.5px] leading-relaxed"
            style={{ color: 'var(--ink-secondary)' }}
          >
            同题同档对照实际作品与分差；公开完整评分标准与初始 Prompt，支持本地复现。
          </p>
        </div>

        <a
          href={buildHashHref({ page: 'catalog' })}
          onClick={(e) => {
            e.preventDefault();
            onNavigate({ page: 'catalog' });
          }}
          className="pb-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold self-start md:self-auto shrink-0"
        >
          <BookOpen className="h-4 w-4" />
          浏览题库与 Prompt
        </a>
      </section>

      {/* Latest Updates Section (A06) */}
      <section className="space-y-4">
        <h2
          className="text-lg font-bold tracking-tight"
          style={{ color: 'var(--ink-primary)' }}
        >
          最新评测更新
        </h2>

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
              <article key={release.id} className="pb-card overflow-hidden">
                {/* Clean Update Header */}
                <div
                  className="p-5 sm:p-6 flex flex-wrap items-start justify-between gap-4"
                  style={{ borderBottom: '1px solid var(--border-hairline)' }}
                >
                  <div className="space-y-2 max-w-2xl min-w-0">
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
                        <span className="rounded border border-[#f5d08a] bg-[#fef9ec] px-2 py-0.5 text-xs font-semibold text-[#92400e]">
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
                        className="font-mono-tabular text-[13px]"
                        style={{ color: 'var(--ink-muted)' }}
                      >
                        {release.date}
                      </time>
                    </div>

                    <h3
                      className="text-xl sm:text-[22px] font-bold tracking-tight"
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
                      className="text-[15px] leading-relaxed"
                      style={{ color: 'var(--ink-secondary)' }}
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
                <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] divide-y lg:divide-y-0 lg:divide-x divide-[#eae8e1]">
                  <div className="p-5 sm:p-6 min-w-0 order-last lg:order-first">
                    <div
                      className="mb-3 text-sm font-semibold"
                      style={{ color: 'var(--ink-secondary)' }}
                    >
                      {hasScoringSets
                        ? `同题小榜单（${topic.id}-${track.id}）`
                        : `方案与成果一览（${topic.id}-${track.id}）`}
                    </div>

                    <div className="rounded-md border border-[#e5e3db] divide-y divide-[#eae8e1] overflow-hidden">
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
                            className="flex items-center justify-between gap-3 px-3.5 py-3 bg-white hover:bg-[#f7f6f2] transition-colors"
                          >
                            <div className="min-w-0 space-y-1">
                              <div className="flex items-center gap-2.5 min-w-0">
                                {hasScoringSets && <RankBadge rank={officialRank} />}
                                <span
                                  className="h-2.5 w-2.5 rounded-[3px] shrink-0"
                                  style={{ backgroundColor: swatch.solid }}
                                />
                                <div className="flex items-baseline gap-2 flex-wrap min-w-0">
                                  <span className="text-[14.5px] font-semibold text-[#141413] truncate">
                                    {hasScoringSets ? identity.primaryTitle : run.combo}
                                  </span>
                                  {hasScoringSets && (
                                    <span className="text-[12.5px] text-[#66645d] truncate">
                                      {identity.harnessLabel}
                                      {!run.model ? ' · 模型未记录' : ''}
                                    </span>
                                  )}
                                </div>
                              </div>
                              {failOrZeroReason && (
                                <div className="pl-10 text-xs text-[#b42318]">
                                  原因：{failOrZeroReason}
                                </div>
                              )}
                            </div>

                            <div className="flex items-center gap-2.5 shrink-0">
                              {hasTotal && (
                                <div className="hidden sm:block w-20 h-1.5 rounded-full bg-[#efeee9] overflow-hidden">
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
                                <span className="font-mono-tabular text-lg font-bold text-[#141413] w-9 text-right">
                                  {scoreEntry.total}
                                </span>
                              ) : !hasScoringSets ? (
                                <span className="rounded border border-[#dcdad1] bg-[#f6f5f1] px-2 py-0.5 font-mono-tabular text-xs font-semibold text-[#141413]">
                                  {run.pipeline?.length
                                    ? `${run.pipeline.length} 步协作`
                                    : run.approach ?? '方案交付'}
                                </span>
                              ) : (
                                <span className="text-xs text-[#78756b]">
                                  未出结果
                                </span>
                              )}
                            </div>
                          </a>
                        );
                      })}
                    </div>
                  </div>

                  {spotlightRun && (
                    <div
                      className="p-4 sm:p-5 flex flex-col justify-center min-w-0 order-first lg:order-last"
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
      <section className="space-y-4">
        <div className="flex items-baseline justify-between gap-2">
          <h2
            className="text-lg font-bold tracking-tight"
            style={{ color: 'var(--ink-primary)' }}
          >
            课题概览
          </h2>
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
                        className="rounded bg-[#efeee9] border border-[#dfddd4] px-2 py-0.5 font-mono-tabular text-xs text-[#33322e]"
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
