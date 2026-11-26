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
import { getTopicKindMeta, resolveTopicKind } from '../config/topicKinds';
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
  const sortedReleases = [...bundle.releases].sort((a, b) =>
    b.date.localeCompare(a.date)
  );

  return (
    <div className="space-y-9 min-w-0">
      {/* Spacious, Concise Hero */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-5 pb-2">
        <div className="space-y-2 max-w-2xl">
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#141413] leading-snug">
            自拟课题，评测「AI 模型 + harness」真实交付
          </h1>
          <p className="text-[15.5px] text-[#45443f] leading-relaxed">
            同题同档对照实际作品与分差；公开完整评分标准与初始 Prompt，支持本地复现。
          </p>
        </div>

        <a
          href={buildHashHref({ page: 'catalog' })}
          onClick={(e) => {
            e.preventDefault();
            onNavigate({ page: 'catalog' });
          }}
          className="inline-flex items-center gap-2 rounded-md border border-[#141413] bg-[#141413] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#2b2b28] transition-colors self-start md:self-auto shrink-0"
        >
          <BookOpen className="h-4 w-4" />
          浏览题库与 Prompt
        </a>
      </section>

      {/* Latest Updates Section (A06) */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-[#141413] tracking-tight">
          最新评测更新
        </h2>

        {sortedReleases.length === 0 ? (
          <div className="rounded-lg border border-[#dcdad1] bg-white p-6 space-y-2">
            <div className="flex items-center gap-2.5 flex-wrap">
              <ReleaseStateBadge status="empty" />
              <span className="text-base font-bold text-[#141413]">
                首发课题 E01–E03 已开放评分标准与自测提示词
              </span>
            </div>
            <p className="text-[15px] text-[#45443f] leading-relaxed">
              点击下方任意课题即可查看 100 分判分口径，或复制初始 Prompt 自行测试。
            </p>
          </div>
        ) : (
          sortedReleases.map((release) => {
            const topic = bundle.topics.find((t) => t.id === release.topicId);
            if (!topic) return null;
            const track =
              topic.tracks.find((tr) => tr.id === release.trackId) ??
              topic.tracks[0];
            const { activeSet, isPrimaryDesignated } =
              resolveActiveScoringSet(release);
            const ranked = getRankedRuns(release, activeSet?.id);
            const topicKind = resolveTopicKind(topic.kind);
            const kindMeta = getTopicKindMeta(topic.kind);
            const isNonScoredMode =
              release.scoringSets.length === 0 && topicKind !== 'benchmark';

            const spotlightRun =
              ranked.find(
                (r) => r.run.id === 'S-cursor-carbon' && r.run.artifacts.length > 0
              )?.run ?? ranked.find((r) => r.run.artifacts.length > 0)?.run;

            return (
              <article
                key={release.id}
                className="rounded-lg border border-[#dcdad1] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden"
              >
                {/* Clean Update Header */}
                <div className="p-6 sm:p-7 border-b border-[#eae8e1] flex flex-wrap items-start justify-between gap-5">
                  <div className="space-y-2.5 max-w-2xl min-w-0">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="rounded bg-[#141413] px-2.5 py-0.5 font-mono-tabular text-xs font-bold text-white">
                        {topic.id}-{track.id}
                      </span>
                      {topic.isDemo ? (
                        <span className="rounded border border-[#f5d08a] bg-[#fef9ec] px-2 py-0.5 text-xs font-semibold text-[#92400e]">
                          {kindMeta.label} · 结构示例
                        </span>
                      ) : (
                        <ReleaseStateBadge
                          status={release.status}
                          primaryDesignated={isPrimaryDesignated}
                        />
                      )}
                      <time
                        dateTime={release.date}
                        className="font-mono-tabular text-[13px] text-[#66645d]"
                      >
                        {release.date}
                      </time>
                    </div>

                    <h3 className="text-[22px] font-bold text-[#141413] tracking-tight">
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
                        className="hover:text-[#1d4ed8]"
                      >
                        {topic.title}
                      </a>
                    </h3>

                    <p className="text-[15.5px] text-[#33322e] leading-relaxed">
                      {release.shortConclusion}
                    </p>

                    {activeSet && (
                      <div className="inline-flex items-center gap-2 text-[13px] text-[#45443f] pt-0.5">
                        <Scale className="h-4 w-4 text-[#66645d] shrink-0" />
                        <span>
                          评委：<strong className="text-[#141413]">{activeSet.judge}</strong>
                          {' · '}E03 题面 v0.2（100 分制）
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
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#d1cfc6] bg-[#fbfaf7] px-3.5 py-2 text-[13.5px] font-semibold text-[#141413] hover:bg-[#efeee9]"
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
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#141413] bg-[#141413] px-3.5 py-2 text-[13.5px] font-semibold text-white hover:bg-[#2b2b28]"
                    >
                      {isNonScoredMode ? `查看${kindMeta.worksLabel}` : '查看完整榜单'}
                      <ArrowRight className="h-4 w-4" />
                    </a>
                  </div>
                </div>

                {/* Split Body: Clean Single-Line Mini Leaderboard + Spotlight Artwork */}
                <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] divide-y lg:divide-y-0 lg:divide-x divide-[#eae8e1]">
                  <div className="p-5 sm:p-6 min-w-0">
                    <div className="mb-3 text-sm font-semibold text-[#33322e]">
                      {isNonScoredMode
                        ? `${kindMeta.label}一览（${topic.id}-${track.id}）`
                        : `同题小榜单（${topic.id}-${track.id}）`}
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
                              page: 'topic',
                              topicId: topic.id,
                              trackId: track.id,
                              runId: run.id,
                            })}
                            onClick={(e) => {
                              e.preventDefault();
                              onNavigate({
                                page: 'topic',
                                topicId: topic.id,
                                trackId: track.id,
                                runId: run.id,
                              });
                            }}
                            className="flex items-center justify-between gap-3 px-4 py-3.5 bg-white hover:bg-[#f7f6f2] transition-colors"
                          >
                            <div className="min-w-0 space-y-1">
                              <div className="flex items-center gap-3 min-w-0">
                                {!isNonScoredMode && <RankBadge rank={officialRank} />}
                                <span
                                  className="h-2.5 w-2.5 rounded-[3px] shrink-0"
                                  style={{ backgroundColor: swatch.solid }}
                                />
                                <div className="flex items-baseline gap-2 flex-wrap min-w-0">
                                  <span className="text-[15px] font-semibold text-[#141413] truncate">
                                    {isNonScoredMode ? run.combo : identity.primaryTitle}
                                  </span>
                                  {!isNonScoredMode && (
                                    <span className="text-[13px] text-[#66645d] truncate">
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

                            <div className="flex items-center gap-3 shrink-0">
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
                              ) : isNonScoredMode ? (
                                <span className="rounded border border-[#dcdad1] bg-[#f6f5f1] px-2 py-0.5 font-mono-tabular text-xs font-semibold text-[#141413]">
                                  {run.pipeline?.length
                                    ? `${run.pipeline.length} 步协作`
                                    : run.approach ?? kindMeta.shortLabel}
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
                    <div className="p-5 sm:p-6 bg-[#faf9f5] flex flex-col justify-center min-w-0">
                      <RunArtifactRegion
                        topicId={topic.id}
                        track={track}
                        run={spotlightRun}
                        subjectLabel={spotlightRun.combo}
                        compact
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

      {/* Crisp One-Sentence Launch Topic Cards (E01–E03) */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-[#141413] tracking-tight">
          首发课题（E01–E03）
        </h2>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {bundle.topics.map((topic) => {
            const rel = getTopicReleases(bundle, topic.id)[0];

            return (
              <article
                key={topic.id}
                className="rounded-lg border border-[#dcdad1] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:border-[#aba89d] transition-colors flex flex-col justify-between gap-5 min-w-0"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="rounded bg-[#141413] px-2.5 py-0.5 font-mono-tabular text-xs font-bold text-white">
                      {topic.id}
                    </span>
                    <ReleaseStateBadge
                      status={rel?.status ?? 'empty'}
                      primaryDesignated={Boolean(rel?.primarySetId)}
                    />
                  </div>

                  <h3 className="text-lg font-bold text-[#141413] tracking-tight">
                    <a
                      href={buildHashHref({ page: 'topic', topicId: topic.id })}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate({ page: 'topic', topicId: topic.id });
                      }}
                      className="hover:text-[#1d4ed8]"
                    >
                      {topic.title}
                    </a>
                  </h3>

                  <p className="text-[14.5px] text-[#45443f] leading-relaxed">
                    {topic.brief ?? topic.summary}
                  </p>

                  <div className="flex flex-wrap gap-1.5 pt-1">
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

                <div className="pt-3.5 border-t border-[#eae8e1] flex items-center justify-between gap-2 text-[13.5px]">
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
                    className="inline-flex items-center gap-1.5 font-medium text-[#45443f] hover:text-[#1d4ed8]"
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
                    className="inline-flex items-center gap-1 font-semibold text-[#141413] hover:text-[#1d4ed8]"
                  >
                    查看
                    <ArrowRight className="h-4 w-4" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
};
