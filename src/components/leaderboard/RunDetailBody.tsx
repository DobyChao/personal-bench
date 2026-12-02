import React from 'react';
import { GitMerge, Layers, Scale } from 'lucide-react';
import {
  formatRecorded,
  getRunIdentity,
  getSubjectSwatch,
  getZeroOrFailReason,
} from '../../config/palette';
import type {
  EvalRun,
  Release,
  ScoreDimensionResult,
  Topic,
  TopicTrack,
} from '../../types/content';
import { RunArtifactRegion } from '../../extensions/topicSlots';
import {
  ReleaseStateBadge,
  RuntimeMetadataGrid,
  StatusBadge,
} from '../common/Badges';

const SubDimensionList: React.FC<{ items: ScoreDimensionResult[] }> = ({
  items,
}) => (
  <div
    className="mt-2.5 rounded-md border divide-y"
    style={{
      borderColor: 'var(--border-hairline)',
      backgroundColor: 'var(--bg-subtle)',
    }}
  >
    {items.map((sub) => (
      <div
        key={sub.id}
        className="px-3.5 py-2.5 space-y-1"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <div className="flex items-center justify-between text-sm">
          <span className="font-semibold" style={{ color: 'var(--ink-primary)' }}>
            {sub.label}
          </span>
          <span className="font-mono-tabular font-semibold" style={{ color: 'var(--ink-primary)' }}>
            {sub.score}
            <span className="font-normal" style={{ color: 'var(--ink-muted)' }}>
              {' '}
              / {sub.max}
            </span>
          </span>
        </div>
        {sub.comment && (
          <p className="text-[13.5px] leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
            {sub.comment}
          </p>
        )}
      </div>
    ))}
  </div>
);

export const RunDetailBody: React.FC<{
  topic: Topic;
  track: TopicTrack;
  run: EvalRun;
  release: Release;
  activeSetId?: string;
  defaultExpandBreakdown?: boolean;
}> = ({ topic, track, run, release, activeSetId, defaultExpandBreakdown = false }) => {
  const swatch = getSubjectSwatch(run.id);
  const { primaryTitle } = getRunIdentity(run);
  const hasScoringSets = release.scoringSets.length > 0;
  const hasScoring = hasScoringSets || run.scores.length > 0;
  const primarySet =
    release.scoringSets.find((s) => s.id === (activeSetId ?? release.primarySetId)) ??
    release.scoringSets[0];
  const primaryScore =
    run.scores.find((s) => s.setId === primarySet?.id) ?? run.scores[0];

  const askedUserText =
    run.displayOnly.askedUser === false
      ? '否（未追问）'
      : run.displayOnly.askedUser === true
        ? '是'
        : '未记录';

  const failOrZeroReason = getZeroOrFailReason(run, primaryScore);

  return (
    <div className="space-y-7 min-w-0">
      {/* 1. Short Conclusion & Score / Approach Summary Card */}
      <div className="pb-card p-5 sm:p-6 space-y-3.5">
        <div
          className="flex flex-wrap items-center justify-between gap-3 pb-3.5"
          style={{ borderBottom: '1px solid var(--border-hairline)' }}
        >
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <StatusBadge status={run.p0} size="md" />
              {topic.isDemo ? (
                <span
                  className="inline-flex items-center rounded border px-2 py-0.5 text-xs font-semibold"
                  style={{
                    borderColor: 'var(--draft-border)',
                    backgroundColor: 'var(--draft-bg)',
                    color: 'var(--draft-ink)',
                  }}
                >
                  结构示例 · 虚构演示
                </span>
              ) : (
                <ReleaseStateBadge
                  status={release.status}
                  primaryDesignated={Boolean(release.primarySetId)}
                />
              )}
            </div>
            {primarySet ? (
              <div className="text-[13px]" style={{ color: 'var(--ink-muted)' }}>
                评委：{primarySet.judge} · {release.date}
              </div>
            ) : (
              <div className="text-[13px]" style={{ color: 'var(--ink-muted)' }}>
                解决方案记录 · {release.date}
              </div>
            )}
          </div>

          <div className="flex items-baseline gap-1 font-mono-tabular">
            {typeof primaryScore?.total === 'number' ? (
              <>
                <span className="text-3xl font-bold" style={{ color: 'var(--ink-primary)' }}>
                  {primaryScore.total}
                </span>
                <span className="text-sm" style={{ color: 'var(--ink-muted)' }}>
                  / 100
                </span>
              </>
            ) : !hasScoringSets ? (
              <span
                className="rounded border px-2.5 py-1 font-sans text-xs font-semibold"
                style={{
                  borderColor: 'var(--pill-border)',
                  backgroundColor: 'var(--pill-bg)',
                  color: 'var(--ink-primary)',
                }}
              >
                {run.pipeline?.length
                  ? `${run.pipeline.length} 步协作链路`
                  : run.approach ?? '方案交付'}
              </span>
            ) : (
              <span className="font-sans text-sm" style={{ color: 'var(--ink-muted)' }}>
                未出结果
              </span>
            )}
          </div>
        </div>

        {failOrZeroReason && (
          <div
            className="rounded-md border px-3.5 py-2.5 text-sm"
            style={{
              borderColor: 'var(--fail-border)',
              backgroundColor: 'var(--fail-bg)',
              color: 'var(--fail-ink)',
            }}
          >
            <strong>0 分 / P0 未通过原因：</strong>
            {failOrZeroReason}
          </div>
        )}

        {(primaryScore?.headline || run.approachSummary) && (
          <p
            className="text-[15.5px] font-medium leading-relaxed"
            style={{ color: 'var(--ink-primary)' }}
          >
            {primaryScore?.headline ?? run.approachSummary}
          </p>
        )}

        {primaryScore?.impression && (
          <div
            className="rounded-md border-l-2 px-4 py-3 text-sm leading-relaxed"
            style={{
              borderLeftColor: 'var(--accent-primary)',
              backgroundColor: 'var(--bg-subtle)',
              color: 'var(--ink-secondary)',
            }}
          >
            <span className="font-semibold" style={{ color: 'var(--ink-primary)' }}>
              {primarySet?.judge ?? '评委'} 总评：
            </span>
            {primaryScore.impression}
          </div>
        )}
      </div>

      {/* 2. Concrete Work Preview */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold" style={{ color: 'var(--ink-primary)' }}>
          交付作品预览
        </h2>
        <RunArtifactRegion
          topicId={topic.id}
          track={track}
          run={run}
          subjectLabel={primaryTitle}
          scope="all"
        />
      </section>

      {/* 2b. Multi-model Collaboration Pipeline */}
      {run.pipeline && run.pipeline.length > 0 && (
        <section className="space-y-3">
          <h2
            className="text-sm font-bold flex items-center gap-1.5"
            style={{ color: 'var(--ink-primary)' }}
          >
            <GitMerge className="h-4 w-4" style={{ color: 'var(--ink-muted)' }} />
            <span>多模型协作链路（{run.pipeline.length} 步）</span>
          </h2>
          <ol className="space-y-2.5">
            {run.pipeline.map((step, idx) => (
              <li key={`${step.role}-${idx}`} className="pb-card px-4 py-3.5 space-y-1">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-sm font-bold" style={{ color: 'var(--ink-primary)' }}>
                    {step.role}
                  </span>
                  <span
                    className="rounded px-2 py-0.5 font-mono-tabular text-xs font-medium"
                    style={{
                      backgroundColor: 'var(--pill-bg)',
                      color: 'var(--ink-secondary)',
                    }}
                  >
                    {step.actor}
                  </span>
                </div>
                {step.handoff && (
                  <p className="text-[13px] leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                    交接产物：{step.handoff}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* 2c. Solution Tradeoffs */}
      {run.tradeoffs && (
        <section className="space-y-3">
          <h2
            className="text-sm font-bold flex items-center gap-1.5"
            style={{ color: 'var(--ink-primary)' }}
          >
            <Layers className="h-4 w-4" style={{ color: 'var(--ink-muted)' }} />
            <span>方案取舍与适用场景</span>
          </h2>
          <div className="pb-card overflow-hidden">
            {run.tradeoffs.pros && run.tradeoffs.pros.length > 0 && (
              <div
                className="px-5 py-3.5 space-y-1.5"
                style={{ borderBottom: '1px solid var(--border-hairline)' }}
              >
                <div className="text-xs font-bold" style={{ color: 'var(--pass-ink)' }}>
                  优势亮点
                </div>
                <ul className="space-y-1 text-[13.5px]" style={{ color: 'var(--ink-primary)' }}>
                  {run.tradeoffs.pros.map((p, i) => (
                    <li key={i}>• {p}</li>
                  ))}
                </ul>
              </div>
            )}
            {run.tradeoffs.cons && run.tradeoffs.cons.length > 0 && (
              <div
                className="px-5 py-3.5 space-y-1.5"
                style={{
                  borderBottom: run.tradeoffs.bestFor
                    ? '1px solid var(--border-hairline)'
                    : undefined,
                }}
              >
                <div className="text-xs font-bold" style={{ color: 'var(--ink-muted)' }}>
                  局限 / 代价
                </div>
                <ul className="space-y-1 text-[13.5px]" style={{ color: 'var(--ink-secondary)' }}>
                  {run.tradeoffs.cons.map((c, i) => (
                    <li key={i}>• {c}</li>
                  ))}
                </ul>
              </div>
            )}
            {run.tradeoffs.bestFor && (
              <div
                className="px-5 py-3.5 text-[13.5px]"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  color: 'var(--ink-primary)',
                }}
              >
                <span className="font-bold">最适合场景：</span>
                {run.tradeoffs.bestFor}
              </div>
            )}
          </div>
        </section>
      )}

      {/* 3. Runtime Metadata (A08) */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold" style={{ color: 'var(--ink-primary)' }}>
          模型、工具与运行环境
        </h2>
        <RuntimeMetadataGrid run={run} columns={4} />
        {run.modelSourceNote && (
          <p className="text-[13px] leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
            补充说明：{run.modelSourceNote}
          </p>
        )}
      </section>

      {/* 4. Scoring Sets Breakdown (only when scoring sets exist) */}
      {hasScoring && (
        <section className="space-y-3.5">
          <h2 className="text-sm font-bold" style={{ color: 'var(--ink-primary)' }}>
            分项得分与公开评语
          </h2>

          {run.scores.map((entry, idx) => {
            const setMeta = release.scoringSets.find((s) => s.id === entry.setId);
            if (!setMeta) return null;
            const isPrimary = entry.setId === release.primarySetId;
            const badgeLabel =
              release.status === 'draft'
                ? '候选草稿'
                : isPrimary
                  ? '主评分'
                  : '补充评分';

            return (
              <details
                key={entry.setId}
                open={defaultExpandBreakdown || idx === 0}
                className="pb-card overflow-hidden"
              >
                <summary
                  className="px-4 py-3.5 hover:bg-[var(--bg-hover)] cursor-pointer flex flex-wrap items-center justify-between gap-2 select-none"
                  style={{ backgroundColor: 'var(--bg-subtle)' }}
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    <Scale className="h-4 w-4" style={{ color: 'var(--ink-muted)' }} />
                    <span className="text-[15px] font-bold" style={{ color: 'var(--ink-primary)' }}>
                      {setMeta.judge} · {badgeLabel}
                    </span>
                  </div>
                  <span
                    className="font-mono-tabular text-[15px] font-bold"
                    style={{ color: 'var(--ink-primary)' }}
                  >
                    {entry.total} / 100
                  </span>
                </summary>

                <div
                  className="divide-y"
                  style={{ borderTop: '1px solid var(--border-hairline)' }}
                >
                  <div
                    className="px-4 py-3 text-[13.5px] leading-relaxed"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      color: 'var(--ink-secondary)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <span className="font-semibold" style={{ color: 'var(--ink-primary)' }}>
                      采用标准：
                    </span>
                    {setMeta.standard}
                  </div>

                  {entry.dimensions.map((dim) => {
                    const pct =
                      dim.max > 0
                        ? Math.max(0, Math.min(100, Math.round((dim.score / dim.max) * 100)))
                        : 0;

                    return (
                      <div
                        key={dim.id}
                        className="px-4 py-3.5 space-y-2"
                        style={{ borderColor: 'var(--border-hairline)' }}
                      >
                        <div className="flex items-center justify-between text-[15px]">
                          <span className="font-semibold" style={{ color: 'var(--ink-primary)' }}>
                            {dim.label}
                          </span>
                          <span
                            className="font-mono-tabular font-bold"
                            style={{ color: 'var(--ink-primary)' }}
                          >
                            {dim.score}
                            <span
                              className="text-[13px] font-normal"
                              style={{ color: 'var(--ink-muted)' }}
                            >
                              {' '}
                              / {dim.max}
                            </span>
                          </span>
                        </div>

                        <div
                          className="h-1.5 w-full rounded-full overflow-hidden"
                          style={{ backgroundColor: 'var(--bg-subtle)' }}
                        >
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: pct < 55 ? 'var(--fail-ink)' : swatch.solid,
                            }}
                          />
                        </div>

                        {dim.comment ? (
                          <p
                            className="text-sm leading-relaxed pt-0.5"
                            style={{ color: 'var(--ink-secondary)' }}
                          >
                            {dim.comment}
                          </p>
                        ) : dim.score === 0 ? (
                          <p className="text-[13px] pt-0.5" style={{ color: 'var(--fail-ink)' }}>
                            0 分原因：原因未单列记录
                          </p>
                        ) : null}

                        {dim.items && dim.items.length > 0 && (
                          <details className="pt-1">
                            <summary
                              className="cursor-pointer text-[13.5px] font-medium hover:underline select-none"
                              style={{ color: 'var(--dot-local)' }}
                            >
                              展开 {dim.items.length} 个细分得分与评语
                            </summary>
                            <SubDimensionList items={dim.items} />
                          </details>
                        )}
                      </div>
                    );
                  })}
                </div>
              </details>
            );
          })}
        </section>
      )}

      {/* 5. Observational Telemetry & Process Visibility */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold" style={{ color: 'var(--ink-primary)' }}>
          观测记录（仅呈现 · 不进总分）
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="pb-card px-4 py-3">
            <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>
              实现墙钟耗时
            </div>
            <div
              className="mt-1 text-sm font-medium break-words"
              style={{ color: 'var(--ink-primary)' }}
            >
              {formatRecorded(run.displayOnly.timeImpl)}
            </div>
          </div>
          <div className="pb-card px-4 py-3">
            <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>
              API 花费
            </div>
            <div
              className="mt-1 font-mono-tabular text-sm font-medium"
              style={{ color: 'var(--ink-primary)' }}
            >
              {run.displayOnly.costUsd !== null
                ? `$${run.displayOnly.costUsd}`
                : '未记录'}
            </div>
          </div>
          <div className="pb-card px-4 py-3">
            <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>
              交互轮次 / 追问
            </div>
            <div
              className="mt-1 font-mono-tabular text-sm font-medium"
              style={{ color: 'var(--ink-primary)' }}
            >
              {formatRecorded(run.displayOnly.userRounds)} 轮 · {askedUserText}
            </div>
          </div>
          <div className="pb-card px-4 py-3">
            <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>
              原始过程记录
            </div>
            <div
              className="mt-1 text-sm font-medium"
              style={{ color: 'var(--ink-secondary)' }}
            >
              {run.rawProcessPublic || release.rawProcessPublic
                ? '已公开'
                : '本次未公开'}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
