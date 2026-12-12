import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckSquare,
  ChevronRight,
  Columns,
  RotateCcw,
  Scale,
  Square,
} from 'lucide-react';
import { getSubjectSwatch, getZeroOrFailReason } from '../../config/palette';
import type { RankedRunItem } from '../../data/selectors';
import type {
  EvalRun,
  Release,
  ScoringSet,
  Topic,
  TopicTrack,
} from '../../types/content';
import {
  RankBadge,
  ReleaseStateBadge,
  StatusBadge,
  SubjectIdentityChip,
} from '../common/Badges';

type SortState =
  | { kind: 'official' }
  | { kind: 'total'; dir: 'desc' | 'asc' }
  | { kind: 'dim'; dimId: string; label: string; dir: 'desc' | 'asc' };

const SHORT_DIM_LABELS: Record<string, string> = {
  基础审美: '基础审美',
  信息架构与功能: '信息架构',
  可扩展性与可接手: '扩展接手',
  '过程（S 版一轮约束）': '过程',
  '过程（A 版预算约束）': '过程',
  过程: '过程',
  交付: '交付',
  功能覆盖: '功能覆盖',
  检索质量: '检索质量',
  大仓可用性: '大仓可用',
  '前端 UI': '前端 UI',
  效率: '效率',
};

interface TrackLeaderboardProps {
  topic: Topic;
  track: TopicTrack;
  release: Release;
  activeSet: ScoringSet | undefined;
  isPrimaryDesignated: boolean;
  rankedRuns: RankedRunItem[];
  selectedCompareIds: string[];
  activeRunId?: string;
  onSelectScoringSet: (setId: string) => void;
  onToggleCompare: (runId: string) => void;
  onOpenComparePage: (ids?: string[]) => void;
  onSelectRunDetail: (run: EvalRun) => void;
}

export const TrackLeaderboard: React.FC<TrackLeaderboardProps> = ({
  topic,
  track,
  release,
  activeSet,
  isPrimaryDesignated,
  rankedRuns,
  selectedCompareIds,
  activeRunId,
  onSelectScoringSet,
  onToggleCompare,
  onOpenComparePage,
  onSelectRunDetail,
}) => {
  const [sortState, setSortState] = useState<SortState>({ kind: 'official' });
  const [conclusionExpanded, setConclusionExpanded] = useState(false);

  const dimensionColumns = useMemo(() => {
    const firstWithDims = rankedRuns.find(
      (item) => (item.scoreEntry?.dimensions?.length ?? 0) > 0
    );
    return (
      firstWithDims?.scoreEntry?.dimensions.map((d) => ({
        id: d.id,
        label: d.label,
        shortLabel: SHORT_DIM_LABELS[d.label] ?? d.label,
        max: d.max,
      })) ?? []
    );
  }, [rankedRuns]);

  const orderedRuns = useMemo(() => {
    if (sortState.kind === 'official') return rankedRuns;
    const mult = sortState.dir === 'asc' ? 1 : -1;

    return [...rankedRuns].sort((a, b) => {
      let valA: number | null = null;
      let valB: number | null = null;

      if (sortState.kind === 'total') {
        valA = a.scoreEntry?.total ?? null;
        valB = b.scoreEntry?.total ?? null;
      } else {
        valA =
          a.scoreEntry?.dimensions.find((d) => d.id === sortState.dimId)?.score ??
          null;
        valB =
          b.scoreEntry?.dimensions.find((d) => d.id === sortState.dimId)?.score ??
          null;
      }

      if (valA === null && valB === null) return a.officialRank - b.officialRank;
      if (valA === null) return 1;
      if (valB === null) return -1;
      return (valA - valB) * mult || a.officialRank - b.officialRank;
    });
  }, [rankedRuns, sortState]);

  const toggleDimSort = (dimId: string, label: string) => {
    setSortState((prev) => {
      if (prev.kind === 'dim' && prev.dimId === dimId) {
        return prev.dir === 'desc'
          ? { kind: 'dim', dimId, label, dir: 'asc' }
          : { kind: 'official' };
      }
      return { kind: 'dim', dimId, label, dir: 'desc' };
    });
  };

  return (
    <div className="space-y-4 min-w-0">
      {/* Concise Short Conclusion & Scoring Attribution Card (A03, A07) */}
      <div className="rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface)] p-4 sm:p-5 shadow-[var(--card-shadow)] space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5 max-w-3xl min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono-tabular text-xs font-semibold text-[var(--ink-secondary)]">
                {topic.id}-{track.id} 结论
              </span>
              <ReleaseStateBadge
                status={release.status}
                primaryDesignated={isPrimaryDesignated}
              />
              <span className="font-mono-tabular text-xs text-[var(--ink-muted)]">
                {release.date}
              </span>
            </div>
            <p
              className={`text-sm sm:text-[15.5px] text-[var(--ink-primary)] leading-relaxed font-medium ${
                conclusionExpanded ? '' : 'line-clamp-2 md:line-clamp-none'
              }`}
            >
              {release.shortConclusion}
            </p>
            {release.shortConclusion.length > 68 && (
              <button
                type="button"
                onClick={() => setConclusionExpanded((v) => !v)}
                className="md:hidden text-xs font-semibold text-[var(--dot-local)] cursor-pointer"
              >
                {conclusionExpanded ? '收起结论' : '展开完整结论'}
              </button>
            )}
          </div>

          {rankedRuns.length >= 2 && (
            <button
              type="button"
              onClick={() =>
                onOpenComparePage(
                  selectedCompareIds.length === 2
                    ? selectedCompareIds
                    : [rankedRuns[0].run.id, rankedRuns[1].run.id]
                )
              }
              className="hidden sm:inline-flex items-center gap-2 rounded-md border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-3.5 py-2 text-[13px] font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] transition-colors shrink-0 cursor-pointer"
            >
              <Columns className="h-4 w-4" />
              {selectedCompareIds.length === 2
                ? '对照已选作品 (2)'
                : '并排对照作品'}
            </button>
          )}
        </div>

        {/* Clean Judge & Standard Bar */}
        {activeSet && (
          <div className="rounded-md border border-[var(--border-hairline)] bg-[var(--code-bg)] px-3.5 py-2.5 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
              <div className="flex items-center gap-2 flex-wrap">
                <Scale className="h-3.5 w-3.5 text-[var(--ink-secondary)] shrink-0" />
                <span className="font-semibold text-[var(--ink-primary)]">
                  评委：{activeSet.judge}
                  {activeSet.judgeKind === 'agent' ? '（AI 评委）' : ''}
                </span>
                <span className="text-[var(--border-strong)]">·</span>
                <span className="text-[var(--ink-secondary)]">
                  {isPrimaryDesignated
                    ? activeSet.id === release.primarySetId
                      ? '指定主评分'
                      : '补充评分（独立展示，不求平均）'
                    : '首发主评分待指定'}
                </span>
              </div>

              {release.scoringSets.length > 1 && (
                <div className="inline-flex items-center gap-1 rounded border border-[var(--border-card)] bg-[var(--bg-surface)] p-0.5">
                  {release.scoringSets.map((set) => {
                    const active = set.id === activeSet.id;
                    const isPrimary = set.id === release.primarySetId;
                    return (
                      <button
                        key={set.id}
                        type="button"
                        onClick={() => onSelectScoringSet(set.id)}
                        className={`rounded px-2.5 py-1 text-xs font-medium cursor-pointer ${
                          active
                            ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)]'
                            : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                        }`}
                      >
                        {set.judge} {isPrimary ? '(主)' : '(补充)'}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <details className="text-sm text-[var(--ink-secondary)]">
              <summary className="cursor-pointer font-medium text-[var(--dot-local)] hover:underline select-none inline-flex items-center gap-1 text-[13px]">
                <span>查看计分标准与验收环境</span>
              </summary>
              <div className="mt-2.5 pt-2.5 border-t border-[var(--border-hairline)] space-y-1.5 leading-relaxed text-[13.5px]">
                <p>
                  <strong className="text-[var(--ink-primary)]">采用标准：</strong>
                  {activeSet.standard}
                </p>
                {activeSet.judgeEnvironment && (
                  <p>
                    <strong className="text-[var(--ink-primary)]">评委验收环境：</strong>
                    {activeSet.judgeEnvironment}
                  </p>
                )}
              </div>
            </details>
          </div>
        )}
      </div>

      {/* Exploratory Sort Strip */}
      {sortState.kind !== 'official' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--border-card)] bg-[var(--bg-rail)] px-4 py-2.5 text-sm">
          <span className="text-[var(--ink-secondary)]">
            探索排序：
            <strong className="text-[var(--ink-primary)] ml-1">
              {sortState.kind === 'total' ? '总分' : sortState.label}{' '}
              {sortState.dir === 'desc' ? '↓' : '↑'}
            </strong>
          </span>
          <button
            type="button"
            onClick={() => setSortState({ kind: 'official' })}
            className="inline-flex items-center gap-1.5 rounded border border-[var(--border-card)] bg-[var(--bg-surface)] px-3 py-1 text-[13px] font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            恢复默认排名
          </button>
        </div>
      )}

      {/* Spacious Desktop Converged Table (Zero Horizontal Scroll) */}
      <div className="hidden md:block rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface)] shadow-[var(--card-shadow)] overflow-hidden">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-[var(--border-card)] bg-[var(--bg-rail)] text-[13px] font-semibold text-[var(--ink-secondary)]">
              <th className="py-3 pl-5 pr-2 w-14">名次</th>
              <th className="py-3 px-2 w-14 text-center" title="勾选两项并排对照作品">
                对照
              </th>
              <th className="py-3 px-3">受试组合</th>
              <th className="py-3 px-3 w-22">P0</th>
              <th className="py-3 px-3 w-26">
                <button
                  type="button"
                  onClick={() =>
                    setSortState((prev) =>
                      prev.kind === 'official'
                        ? { kind: 'total', dir: 'asc' }
                        : { kind: 'official' }
                    )
                  }
                  className="inline-flex items-center gap-1 hover:text-[var(--dot-local)] cursor-pointer"
                >
                  <span>总分</span>
                  <ArrowUpDown className="h-3.5 w-3.5 opacity-60" />
                </button>
              </th>

              {dimensionColumns.map((dim, idx) => {
                const isSorted =
                  sortState.kind === 'dim' && sortState.dimId === dim.id;
                return (
                  <th
                    key={dim.id}
                    title={dim.label}
                    className={`py-3 px-3 w-[98px] ${
                      idx === 0 ? 'border-l border-[var(--border-hairline)]' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleDimSort(dim.id, dim.label)}
                      className="inline-flex flex-col items-start text-left group cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-1 group-hover:text-[var(--dot-local)] whitespace-nowrap">
                        <span>{dim.shortLabel}</span>
                        {isSorted ? (
                          sortState.dir === 'desc' ? (
                            <ArrowDown className="h-3.5 w-3.5 text-[var(--dot-local)]" />
                          ) : (
                            <ArrowUp className="h-3.5 w-3.5 text-[var(--dot-local)]" />
                          )
                        ) : null}
                      </span>
                      <span className="font-mono-tabular text-xs font-normal text-[var(--ink-muted)]">
                        /{dim.max}
                      </span>
                    </button>
                  </th>
                );
              })}

              <th className="py-3 pl-2 pr-5 w-14 text-right" aria-label="详情" />
            </tr>
          </thead>

          <tbody className="divide-y divide-[var(--border-hairline)] text-sm">
            {orderedRuns.map(({ run, officialRank, scoreEntry }) => {
              const isChecked = selectedCompareIds.includes(run.id);
              const isSelectedDetail = activeRunId === run.id;

              return (
                <tr
                  key={run.id}
                  onClick={() => onSelectRunDetail(run)}
                  className={`group transition-colors cursor-pointer ${
                    isSelectedDetail
                      ? 'bg-[var(--local-bg)]/80'
                      : isChecked
                        ? 'bg-[var(--local-bg)]'
                        : 'hover:bg-[var(--bg-foot)]'
                  }`}
                >
                  <td className="py-4 pl-5 pr-2 align-middle">
                    <RankBadge rank={officialRank} />
                  </td>

                  <td
                    className="py-4 px-2 text-center align-middle"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleCompare(run.id);
                    }}
                  >
                    <button
                      type="button"
                      aria-label={`选择 ${run.combo} 参与作品对照`}
                      aria-pressed={isChecked}
                      className="inline-flex items-center justify-center rounded p-1.5 text-[var(--ink-muted)] hover:text-[var(--dot-local)] cursor-pointer"
                    >
                      {isChecked ? (
                        <CheckSquare className="h-4 w-4 text-[var(--dot-local)]" />
                      ) : (
                        <Square className="h-4 w-4" />
                      )}
                    </button>
                  </td>

                  <td className="py-4 px-3 align-middle">
                    <SubjectIdentityChip run={run} />
                    {getZeroOrFailReason(run, scoreEntry) && (
                      <div className="mt-1 pl-4.5 text-xs text-[var(--fail-ink)]">
                        原因：{getZeroOrFailReason(run, scoreEntry)}
                      </div>
                    )}
                  </td>

                  <td className="py-4 px-3 align-middle">
                    <StatusBadge status={run.p0} />
                  </td>

                  <td className="py-4 px-3 align-middle">
                    {typeof scoreEntry?.total === 'number' ? (
                      <div className="flex items-baseline gap-0.5">
                        <span className="font-mono-tabular text-xl font-bold text-[var(--ink-primary)]">
                          {scoreEntry.total}
                        </span>
                        <span className="font-mono-tabular text-xs text-[var(--ink-muted)]">
                          /100
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs text-[var(--ink-muted)]">未出结果</span>
                    )}
                  </td>

                  {dimensionColumns.map((dim, idx) => {
                    const found = scoreEntry?.dimensions.find(
                      (d) => d.id === dim.id
                    );
                    const val = found?.score;
                    const ratio =
                      typeof val === 'number' && dim.max > 0
                        ? Math.max(0, Math.min(1, val / dim.max))
                        : null;

                    let barColor = 'var(--bar-fill)';
                    if (ratio !== null) {
                      if (ratio >= 0.8) barColor = 'var(--local-ink)';
                      else if (ratio < 0.55) barColor = 'var(--fail-ink)';
                    }

                    return (
                      <td
                        key={dim.id}
                        className={`py-4 px-3 align-middle ${
                          idx === 0 ? 'border-l border-[var(--border-hairline)]' : ''
                        }`}
                      >
                        {typeof val === 'number' ? (
                          <div className="w-full max-w-[76px]">
                            <div className="flex items-baseline justify-between gap-1">
                              <span className="font-mono-tabular text-[14.5px] font-semibold text-[var(--ink-primary)]">
                                {val}
                              </span>
                              <span className="font-mono-tabular text-xs text-[var(--ink-muted)]">
                                /{dim.max}
                              </span>
                            </div>
                            {ratio !== null && (
                              <div className="mt-1.5 h-1 w-full rounded-full bg-[var(--border-hairline)] overflow-hidden">
                                <div
                                  className="h-full rounded-full"
                                  style={{
                                    width: `${Math.round(ratio * 100)}%`,
                                    backgroundColor: barColor,
                                  }}
                                />
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="font-mono-tabular text-sm text-[var(--ink-muted)]">
                            —
                          </span>
                        )}
                      </td>
                    );
                  })}

                  <td className="py-4 pl-2 pr-5 text-right align-middle">
                    <ChevronRight className="h-4 w-4 inline text-[var(--ink-muted)] group-hover:text-[var(--ink-primary)]" />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Run Cards (390px-safe — A05) */}
      <div className="md:hidden space-y-3.5">
        {orderedRuns.map(({ run, officialRank, scoreEntry }) => {
          const isChecked = selectedCompareIds.includes(run.id);
          const swatch = getSubjectSwatch(run.id);

          return (
            <article
              key={run.id}
              className="rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface)] p-4 shadow-[var(--card-shadow)] space-y-3.5"
              style={{ borderLeftWidth: '3px', borderLeftColor: swatch.solid }}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5 min-w-0">
                  <RankBadge rank={officialRank} />
                  <SubjectIdentityChip run={run} />
                </div>

                <div className="flex flex-col items-end shrink-0 gap-1">
                  {typeof scoreEntry?.total === 'number' ? (
                    <div className="font-mono-tabular flex items-baseline gap-0.5">
                      <span className="text-[22px] font-bold text-[var(--ink-primary)]">
                        {scoreEntry.total}
                      </span>
                      <span className="text-xs text-[var(--ink-muted)]">/100</span>
                    </div>
                  ) : (
                    <span className="text-xs text-[var(--ink-muted)]">未出结果</span>
                  )}
                  <StatusBadge status={run.p0} />
                </div>
              </div>

              {getZeroOrFailReason(run, scoreEntry) && (
                <p className="text-[13px] text-[var(--fail-ink)] bg-[var(--fail-bg)] border border-[var(--fail-border)] rounded px-3 py-1.5">
                  原因：{getZeroOrFailReason(run, scoreEntry)}
                </p>
              )}

              {scoreEntry?.headline && (
                <p className="text-[13.5px] text-[var(--ink-secondary)] leading-relaxed bg-[var(--bg-rail)] border border-[var(--border-hairline)] rounded px-3 py-2">
                  {scoreEntry.headline}
                </p>
              )}

              {scoreEntry && scoreEntry.dimensions.length > 0 && (
                <div className="grid grid-cols-2 gap-x-3.5 gap-y-2.5 pt-0.5">
                  {scoreEntry.dimensions.map((d) => {
                    const pct =
                      d.max > 0 ? Math.round((d.score / d.max) * 100) : 0;
                    return (
                      <div key={d.id} className="space-y-1 min-w-0">
                        <div className="flex items-baseline justify-between text-[13px] gap-1">
                          <span className="text-[var(--ink-secondary)] truncate">
                            {SHORT_DIM_LABELS[d.label] ?? d.label}
                          </span>
                          <span className="font-mono-tabular font-semibold text-[var(--ink-primary)] shrink-0">
                            {d.score}/{d.max}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[var(--bar-fill)]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[var(--border-hairline)]">
                <button
                  type="button"
                  onClick={() => onToggleCompare(run.id)}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-[13px] font-medium cursor-pointer ${
                    isChecked
                      ? 'border-[var(--dot-local)] bg-[var(--local-bg)] text-[var(--local-ink)]'
                      : 'border-[var(--border-card)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]'
                  }`}
                >
                  {isChecked ? (
                    <CheckSquare className="h-4 w-4 text-[var(--dot-local)]" />
                  ) : (
                    <Square className="h-4 w-4" />
                  )}
                  <span>{isChecked ? '已选对照' : '加入对照'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectRunDetail(run)}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-3.5 py-2 text-[13px] font-semibold text-[var(--accent-ink)] cursor-pointer"
                >
                  <span>详情与作品</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
