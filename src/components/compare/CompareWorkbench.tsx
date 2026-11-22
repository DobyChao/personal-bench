import React, { useState } from 'react';
import {
  ArrowLeftRight,
  ExternalLink,
  Layers,
  SplitSquareHorizontal,
  X,
} from 'lucide-react';
import {
  formatRunCompactLabel,
  getRunIdentity,
  getSubjectSwatch,
  getZeroOrFailReason,
} from '../../config/palette';
import { getRunScore } from '../../data/selectors';
import type {
  EvalRun,
  Release,
  ScoringSet,
  Topic,
  TopicTrack,
} from '../../types/content';
import { RunArtifactRegion } from '../../extensions/topicSlots';
import { RuntimeMetadataGrid, StatusBadge } from '../common/Badges';

interface CompareWorkbenchProps {
  topic: Topic;
  track: TopicTrack;
  release: Release;
  activeSet: ScoringSet | undefined;
  runA: EvalRun;
  runB: EvalRun;
  onChangePair: (nextA: string, nextB: string) => void;
  onInspectRun: (run: EvalRun) => void;
  onCloseInline?: () => void;
  standalone?: boolean;
}

export const CompareWorkbench: React.FC<CompareWorkbenchProps> = ({
  topic,
  track,
  release,
  activeSet,
  runA,
  runB,
  onChangePair,
  onInspectRun,
  onCloseInline,
  standalone = false,
}) => {
  const [mobileMode, setMobileMode] = useState<'stacked' | 'switch'>('stacked');
  const [activeSide, setActiveSide] = useState<'a' | 'b'>('a');

  const swatchA = getSubjectSwatch(runA.id);
  const swatchB = getSubjectSwatch(runB.id);
  const idA = getRunIdentity(runA);
  const idB = getRunIdentity(runB);

  const scoreA = getRunScore(runA, activeSet?.id);
  const scoreB = getRunScore(runB, activeSet?.id);
  const dimensions = scoreA?.dimensions ?? scoreB?.dimensions ?? [];

  const totalDiff =
    typeof scoreA?.total === 'number' && typeof scoreB?.total === 'number'
      ? scoreA.total - scoreB.total
      : null;

  const formatDelta = (diff: number | null) => {
    if (diff === null) return '—';
    if (diff === 0) return '持平 0';
    return diff > 0 ? `A +${diff}` : `B +${Math.abs(diff)}`;
  };

  const renderWorkCard = (
    side: 'A' | 'B',
    run: EvalRun,
    total?: number,
    compact = false
  ) => {
    const swatch = side === 'A' ? swatchA : swatchB;
    const identity = side === 'A' ? idA : idB;

    return (
      <div
        className="rounded-md border border-[#dcdad1] bg-[#fbfaf7] p-4 space-y-3 min-w-0 flex flex-col justify-between"
        style={{ borderTopWidth: '3px', borderTopColor: swatch.solid }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className="rounded px-2 py-0.5 font-mono-tabular text-xs font-bold text-white"
                style={{ backgroundColor: swatch.solid }}
              >
                作品 {side}
              </span>
              <StatusBadge status={run.p0} />
            </div>

            <button
              type="button"
              onClick={() => onInspectRun(run)}
              className="inline-flex items-center gap-1.5 text-left font-bold text-[15.5px] text-[#141413] hover:text-[#1d4ed8] cursor-pointer break-words"
            >
              <span>
                {identity.primaryTitle} · {identity.harnessLabel}
              </span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-70" />
            </button>
          </div>

          <div className="font-mono-tabular text-right shrink-0">
            {typeof total === 'number' ? (
              <>
                <span className="text-[22px] font-bold text-[#141413]">
                  {total}
                </span>
                <span className="text-xs text-[#66645d]">/100</span>
              </>
            ) : (
              <span className="font-sans text-xs text-[#78756b]">未出结果</span>
            )}
          </div>
        </div>

        {getZeroOrFailReason(
          run,
          side === 'A' ? scoreA : scoreB
        ) && (
          <div className="rounded border border-[#f7c7c3] bg-[#fef2f2] px-3 py-1.5 text-xs text-[#b42318]">
            原因：{getZeroOrFailReason(run, side === 'A' ? scoreA : scoreB)}
          </div>
        )}

        <RunArtifactRegion
          topicId={topic.id}
          track={track}
          run={run}
          subjectLabel={`${identity.primaryTitle} (${identity.comboCode})`}
          compact={compact}
          scope="primary"
        />
      </div>
    );
  };

  return (
    <section
      id="comparison-workbench"
      aria-label="同课题两份作品对照工作台"
      className="rounded-lg border-2 border-[#141413] bg-white shadow-[0_6px_24px_rgba(0,0,0,0.06)] overflow-hidden min-w-0"
    >
      {/* Workbench Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 bg-[#141413] text-white">
        <span className="text-base font-bold tracking-tight">
          {topic.id}-{track.id} 作品对照
        </span>

        {onCloseInline && (
          <button
            type="button"
            onClick={onCloseInline}
            className="inline-flex items-center gap-1.5 rounded bg-white/15 px-3 py-1.5 text-[13px] font-medium text-white hover:bg-white/25 cursor-pointer"
          >
            <X className="h-4 w-4" />
            收起对照
          </button>
        )}
      </div>

      <div className="p-5 sm:p-6 space-y-7 min-w-0">
        {/* Run Selector Controls */}
        <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-3 items-end">
          <label className="block space-y-1.5 min-w-0">
            <span className="text-[13px] font-semibold text-[#57554e] flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: swatchA.solid }}
              />
              作品 A
            </span>
            <select
              value={runA.id}
              onChange={(e) => onChangePair(e.target.value, runB.id)}
              aria-label="选择作品 A"
              className="w-full min-w-0 rounded-md border border-[#cbc8be] bg-white px-3.5 py-2.5 text-sm font-medium text-[#141413]"
            >
              {release.runs.map((r) => {
                const sc = getRunScore(r, activeSet?.id);
                return (
                  <option key={r.id} value={r.id} disabled={r.id === runB.id}>
                    {formatRunCompactLabel(r)} — {sc?.total ?? '—'}分
                  </option>
                );
              })}
            </select>
          </label>

          <button
            type="button"
            onClick={() => onChangePair(runB.id, runA.id)}
            className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#d1cfc6] bg-[#fbfaf7] px-3.5 py-2.5 text-[13.5px] font-semibold text-[#33322e] hover:bg-[#efeee9] cursor-pointer"
            title="交换作品 A 与作品 B"
          >
            <ArrowLeftRight className="h-4 w-4" />
            <span className="md:hidden">互换 A / B</span>
          </button>

          <label className="block space-y-1.5 min-w-0">
            <span className="text-[13px] font-semibold text-[#57554e] flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: swatchB.solid }}
              />
              作品 B
            </span>
            <select
              value={runB.id}
              onChange={(e) => onChangePair(runA.id, e.target.value)}
              aria-label="选择作品 B"
              className="w-full min-w-0 rounded-md border border-[#cbc8be] bg-white px-3.5 py-2.5 text-sm font-medium text-[#141413]"
            >
              {release.runs.map((r) => {
                const sc = getRunScore(r, activeSet?.id);
                return (
                  <option key={r.id} value={r.id} disabled={r.id === runA.id}>
                    {formatRunCompactLabel(r)} — {sc?.total ?? '—'}分
                  </option>
                );
              })}
            </select>
          </label>
        </div>

        {/* 1. Artwork Side-by-Side Comparison */}
        <div className="space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-[#141413]">
              交付作品画面
            </h3>

            <div className="md:hidden inline-flex rounded-md border border-[#d6d3c9] bg-[#efeee9] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setMobileMode('stacked')}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1.5 font-semibold cursor-pointer ${
                  mobileMode === 'stacked'
                    ? 'bg-white text-[#141413] shadow-xs'
                    : 'text-[#57554e]'
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                上下同屏
              </button>
              <button
                type="button"
                onClick={() => setMobileMode('switch')}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1.5 font-semibold cursor-pointer ${
                  mobileMode === 'switch'
                    ? 'bg-white text-[#141413] shadow-xs'
                    : 'text-[#57554e]'
                }`}
              >
                <SplitSquareHorizontal className="h-3.5 w-3.5" />
                原位速切
              </button>
            </div>
          </div>

          <div className="hidden md:grid md:grid-cols-2 md:gap-5">
            {renderWorkCard('A', runA, scoreA?.total)}
            {renderWorkCard('B', runB, scoreB?.total)}
          </div>

          <div className="md:hidden space-y-3.5">
            {mobileMode === 'stacked' ? (
              <div className="space-y-3.5">
                {renderWorkCard('A', runA, scoreA?.total, true)}
                {renderWorkCard('B', runB, scoreB?.total, true)}
              </div>
            ) : (
              <div className="space-y-3">
                <div
                  role="group"
                  aria-label="原位切换作品 A 或作品 B"
                  className="grid grid-cols-2 gap-1.5 rounded-md border border-[#d6d3c9] bg-[#efeee9] p-1"
                >
                  <button
                    type="button"
                    aria-pressed={activeSide === 'a'}
                    onClick={() => setActiveSide('a')}
                    className={`rounded py-2 px-2 text-[13px] font-semibold truncate cursor-pointer ${
                      activeSide === 'a'
                        ? 'bg-white text-[#141413] shadow-xs'
                        : 'text-[#57554e]'
                    }`}
                  >
                    A · {idA.comboCode} ({scoreA?.total ?? '—'})
                  </button>
                  <button
                    type="button"
                    aria-pressed={activeSide === 'b'}
                    onClick={() => setActiveSide('b')}
                    className={`rounded py-2 px-2 text-[13px] font-semibold truncate cursor-pointer ${
                      activeSide === 'b'
                        ? 'bg-white text-[#141413] shadow-xs'
                        : 'text-[#57554e]'
                    }`}
                  >
                    B · {idB.comboCode} ({scoreB?.total ?? '—'})
                  </button>
                </div>

                {activeSide === 'a'
                  ? renderWorkCard('A', runA, scoreA?.total, true)
                  : renderWorkCard('B', runB, scoreB?.total, true)}
              </div>
            )}
          </div>
        </div>

        {/* 2. Dimension Scores & Delta Bars */}
        {activeSet && dimensions.length > 0 && (
          <div className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-bold text-[#141413]">
                分项得分与差值（{activeSet.judge}）
              </h3>
              {totalDiff !== null && (
                <span className="font-mono-tabular text-sm font-semibold text-[#141413]">
                  总分差：{formatDelta(totalDiff)}
                </span>
              )}
            </div>

            <div className="rounded-md border border-[#dcdad1] divide-y divide-[#eae8e1] overflow-hidden">
              {dimensions.map((dim) => {
                const dimA = scoreA?.dimensions.find((d) => d.id === dim.id);
                const dimB = scoreB?.dimensions.find((d) => d.id === dim.id);
                const valA = dimA?.score ?? null;
                const valB = dimB?.score ?? null;
                const pctA =
                  valA !== null && dim.max > 0 ? Math.round((valA / dim.max) * 100) : 0;
                const pctB =
                  valB !== null && dim.max > 0 ? Math.round((valB / dim.max) * 100) : 0;
                const diff =
                  valA !== null && valB !== null ? valA - valB : null;

                return (
                  <div key={dim.id} className="p-4 space-y-2.5 bg-white">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[14.5px] font-bold text-[#141413]">
                        {dim.label}{' '}
                        <span className="font-mono-tabular font-normal text-[#66645d]">
                          (/{dim.max})
                        </span>
                      </span>

                      <span className="rounded bg-[#f2f1ec] border border-[#dfddd4] px-2.5 py-0.5 font-mono-tabular text-xs font-semibold text-[#33322e] shrink-0">
                        {formatDelta(diff)}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex items-baseline justify-between font-mono-tabular text-sm gap-1">
                          <span className="text-xs text-[#66645d] truncate">
                            A · {idA.primaryTitle}
                          </span>
                          <span className="font-bold text-[#141413] shrink-0">
                            {valA ?? '—'}/{dim.max}
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-[#efeee9] overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${pctA}%`,
                              backgroundColor: swatchA.solid,
                            }}
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5 min-w-0">
                        <div className="flex items-baseline justify-between font-mono-tabular text-sm gap-1">
                          <span className="text-xs text-[#66645d] truncate">
                            B · {idB.primaryTitle}
                          </span>
                          <span className="font-bold text-[#141413] shrink-0">
                            {valB ?? '—'}/{dim.max}
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-[#efeee9] overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${pctB}%`,
                              backgroundColor: swatchB.solid,
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    {dimA?.items && dimA.items.length > 0 && (
                      <details className="pt-1">
                        <summary className="cursor-pointer text-[13.5px] font-medium text-[#1d4ed8] hover:underline select-none">
                          展开 {dimA.items.length} 个细分得分与评语对照
                        </summary>
                        <div className="mt-2.5 rounded-md border border-[#e5e3db] bg-[#fbfaf7] divide-y divide-[#eae8e1]">
                          {dimA.items.map((subA) => {
                            const subB = dimB?.items?.find(
                              (x) => x.id === subA.id
                            );
                            const subDiff =
                              typeof subB?.score === 'number'
                                ? subA.score - subB.score
                                : null;
                            return (
                              <div key={subA.id} className="p-3.5 space-y-2 text-sm">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-semibold text-[#141413]">
                                    {subA.label} (/{subA.max})
                                  </span>
                                  <span className="font-mono-tabular text-[13px] text-[#45443f]">
                                    A:{subA.score} vs B:{subB?.score ?? '—'} (
                                    {formatDelta(subDiff)})
                                  </span>
                                </div>
                                {(subA.comment || subB?.comment) && (
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[13.5px] text-[#45443f] leading-relaxed">
                                    <div className="rounded bg-white border border-[#eae8e1] p-3">
                                      <strong className="text-[#141413]">A：</strong>
                                      {subA.comment ?? '未单列公开评语'}
                                    </div>
                                    <div className="rounded bg-white border border-[#eae8e1] p-3">
                                      <strong className="text-[#141413]">B：</strong>
                                      {subB?.comment ?? '未单列公开评语'}
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </details>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 3. Expandable Judge Impressions & Runtime Metadata */}
        <details
          open={standalone}
          className="rounded-md border border-[#dcdad1] bg-[#fbfaf7] overflow-hidden"
        >
          <summary className="px-5 py-3.5 cursor-pointer text-[15px] font-bold text-[#141413] hover:bg-[#f3f2ed] select-none flex items-center justify-between">
            <span>评委总评与运行环境记录</span>
            <span className="text-sm font-normal text-[#66645d]">展开</span>
          </summary>

          <div className="border-t border-[#e5e3db] p-5 grid grid-cols-1 md:grid-cols-2 gap-5 bg-white">
            {[
              { side: 'A', run: runA, score: scoreA },
              { side: 'B', run: runB, score: scoreB },
            ].map(({ side, run, score }) => (
              <div key={run.id} className="space-y-3.5 min-w-0">
                <div className="text-[15px] font-bold text-[#141413]">
                  作品 {side} · {formatRunCompactLabel(run)}
                </div>
                {score?.impression && (
                  <p className="text-sm text-[#33322e] leading-relaxed rounded-md bg-[#f8f7f3] border border-[#eae8e1] p-3.5">
                    {score.impression}
                  </p>
                )}
                <RuntimeMetadataGrid run={run} columns={2} />
              </div>
            ))}
          </div>
        </details>
      </div>
    </section>
  );
};
