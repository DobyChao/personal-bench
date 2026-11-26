import React, { useEffect } from 'react';
import {
  CheckSquare,
  ExternalLink,
  GitMerge,
  Layers,
  PlusSquare,
  Scale,
  X,
} from 'lucide-react';
import {
  formatRecorded,
  getRunIdentity,
  getSubjectSwatch,
  getZeroOrFailReason,
} from '../../config/palette';
import { getTopicKindMeta, resolveTopicKind } from '../../config/topicKinds';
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
  <div className="mt-2.5 rounded-md border border-[#e5e3db] bg-[#fbfaf7] divide-y divide-[#eae8e1]">
    {items.map((sub) => (
      <div key={sub.id} className="px-3.5 py-2.5 space-y-1">
        <div className="flex items-center justify-between text-sm">
          <span className="font-semibold text-[#141413]">{sub.label}</span>
          <span className="font-mono-tabular font-semibold text-[#141413]">
            {sub.score}
            <span className="font-normal text-[#66645d]"> / {sub.max}</span>
          </span>
        </div>
        {sub.comment && (
          <p className="text-[13.5px] text-[#45443f] leading-relaxed">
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
  const topicKind = resolveTopicKind(topic.kind);
  const kindMeta = getTopicKindMeta(topic.kind);
  const hasScoring = release.scoringSets.length > 0 || run.scores.length > 0;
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

  return (
    <div className="space-y-7 min-w-0">
      {/* 1. Short Conclusion & Score / Approach Summary Card */}
      <div className="rounded-lg border border-[#dcdad1] bg-white p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#efeee9] pb-3.5">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <StatusBadge status={run.p0} size="md" />
              {topic.isDemo ? (
                <span className="inline-flex items-center rounded border border-[#f5d08a] bg-[#fef9ec] px-2 py-0.5 text-xs font-semibold text-[#92400e]">
                  {kindMeta.label} · 虚构演示
                </span>
              ) : (
                <ReleaseStateBadge
                  status={release.status}
                  primaryDesignated={Boolean(release.primarySetId)}
                />
              )}
            </div>
            {primarySet ? (
              <div className="text-[13px] text-[#66645d]">
                评委：{primarySet.judge} · {release.date}
              </div>
            ) : (
              <div className="text-[13px] text-[#66645d]">
                {kindMeta.label}档案 · {release.date}
              </div>
            )}
          </div>

          <div className="flex items-baseline gap-1 font-mono-tabular">
            {typeof primaryScore?.total === 'number' ? (
              <>
                <span className="text-3xl font-bold text-[#141413]">
                  {primaryScore.total}
                </span>
                <span className="text-sm text-[#66645d]">/ 100</span>
              </>
            ) : !hasScoring && topicKind !== 'benchmark' ? (
              <span className="rounded border border-[#dcdad1] bg-[#f6f5f1] px-2.5 py-1 font-sans text-xs font-semibold text-[#141413]">
                {run.pipeline?.length
                  ? `${run.pipeline.length} 步协作链路`
                  : run.approach ?? kindMeta.label}
              </span>
            ) : (
              <span className="font-sans text-sm text-[#78756b]">未出结果</span>
            )}
          </div>
        </div>

        {getZeroOrFailReason(run, primaryScore) && (
          <div className="rounded-md border border-[#f7c7c3] bg-[#fef2f2] px-3.5 py-2.5 text-sm text-[#b42318]">
            <strong>0 分 / P0 未通过原因：</strong>
            {getZeroOrFailReason(run, primaryScore)}
          </div>
        )}

        {(primaryScore?.headline || run.approachSummary) && (
          <p className="text-[15.5px] font-medium text-[#141413] leading-relaxed">
            {primaryScore?.headline ?? run.approachSummary}
          </p>
        )}

        {primaryScore?.impression && (
          <div className="rounded-md border-l-2 border-[#141413] bg-[#f8f7f3] px-4 py-3 text-sm text-[#33322e] leading-relaxed">
            <span className="font-semibold text-[#141413]">
              {primarySet?.judge ?? '评委'} 总评：
            </span>
            {primaryScore.impression}
          </div>
        )}
      </div>

      {/* 2. Concrete Work Preview */}
      <section className="space-y-3">
        <h4 className="text-sm font-bold text-[#141413]">交付作品预览</h4>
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
          <h4 className="text-sm font-bold text-[#141413] flex items-center gap-1.5">
            <GitMerge className="h-4 w-4 text-[#57554e]" />
            <span>多模型协作链路（{run.pipeline.length} 步）</span>
          </h4>
          <ol className="space-y-2">
            {run.pipeline.map((step, idx) => (
              <li
                key={`${step.role}-${idx}`}
                className="rounded-lg border border-[#dcdad1] bg-white px-4 py-3 space-y-1"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-sm font-bold text-[#141413]">{step.role}</span>
                  <span className="rounded bg-[#f3f2ed] px-2 py-0.5 font-mono-tabular text-xs font-medium text-[#45443f]">
                    {step.actor}
                  </span>
                </div>
                {step.handoff && (
                  <p className="text-[13px] text-[#57554e] leading-relaxed">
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
          <h4 className="text-sm font-bold text-[#141413] flex items-center gap-1.5">
            <Layers className="h-4 w-4 text-[#57554e]" />
            <span>方案取舍与适用场景</span>
          </h4>
          <div className="rounded-lg border border-[#dcdad1] bg-white divide-y divide-[#efeee9]">
            {run.tradeoffs.pros && run.tradeoffs.pros.length > 0 && (
              <div className="px-4 py-3 space-y-1">
                <div className="text-xs font-bold text-[#0f6338]">优势亮点</div>
                <ul className="space-y-1 text-[13.5px] text-[#33322e]">
                  {run.tradeoffs.pros.map((p, i) => (
                    <li key={i}>• {p}</li>
                  ))}
                </ul>
              </div>
            )}
            {run.tradeoffs.cons && run.tradeoffs.cons.length > 0 && (
              <div className="px-4 py-3 space-y-1">
                <div className="text-xs font-bold text-[#57554e]">局限 / 代价</div>
                <ul className="space-y-1 text-[13.5px] text-[#45443f]">
                  {run.tradeoffs.cons.map((c, i) => (
                    <li key={i}>• {c}</li>
                  ))}
                </ul>
              </div>
            )}
            {run.tradeoffs.bestFor && (
              <div className="px-4 py-3 bg-[#f8f7f3] text-[13.5px] text-[#141413]">
                <span className="font-bold">最适合场景：</span>
                {run.tradeoffs.bestFor}
              </div>
            )}
          </div>
        </section>
      )}

      {/* 3. Runtime Metadata (A08) */}
      <section className="space-y-3">
        <h4 className="text-sm font-bold text-[#141413]">
          {topicKind === 'benchmark' ? '受试模型与运行环境' : '参与者与运行环境'}
        </h4>
        <RuntimeMetadataGrid run={run} columns={4} />
        {run.modelSourceNote && (
          <p className="text-[13px] text-[#66645d] leading-relaxed">
            补充说明：{run.modelSourceNote}
          </p>
        )}
      </section>

      {/* 4. Scoring Sets Breakdown (only when scoring sets exist) */}
      {hasScoring && (
      <section className="space-y-3.5">
        <h4 className="text-sm font-bold text-[#141413]">
          分项得分与公开评语
        </h4>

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
              className="rounded-lg border border-[#dcdad1] bg-white overflow-hidden"
            >
              <summary className="px-4 py-3.5 bg-[#fbfaf7] hover:bg-[#f3f2ed] cursor-pointer flex flex-wrap items-center justify-between gap-2 select-none">
                <div className="flex items-center gap-2 flex-wrap">
                  <Scale className="h-4 w-4 text-[#57554e]" />
                  <span className="text-[15px] font-bold text-[#141413]">
                    {setMeta.judge} · {badgeLabel}
                  </span>
                </div>
                <span className="font-mono-tabular text-[15px] font-bold text-[#141413]">
                  {entry.total} / 100
                </span>
              </summary>

              <div className="border-t border-[#e5e3db] divide-y divide-[#efeee9]">
                <div className="px-4 py-3 bg-[#faf9f5] text-[13.5px] text-[#45443f] leading-relaxed">
                  <span className="font-semibold text-[#141413]">采用标准：</span>
                  {setMeta.standard}
                </div>

                {entry.dimensions.map((dim) => {
                  const pct =
                    dim.max > 0
                      ? Math.max(0, Math.min(100, Math.round((dim.score / dim.max) * 100)))
                      : 0;

                  return (
                    <div key={dim.id} className="px-4 py-3.5 space-y-2">
                      <div className="flex items-center justify-between text-[15px]">
                        <span className="font-semibold text-[#141413]">
                          {dim.label}
                        </span>
                        <span className="font-mono-tabular font-bold text-[#141413]">
                          {dim.score}
                          <span className="text-[13px] font-normal text-[#66645d]">
                            {' '}
                            / {dim.max}
                          </span>
                        </span>
                      </div>

                      <div className="h-1.5 w-full rounded-full bg-[#eceae2] overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: pct < 55 ? '#dc2626' : swatch.solid,
                          }}
                        />
                      </div>

                      {dim.comment ? (
                        <p className="text-sm text-[#33322e] leading-relaxed pt-0.5">
                          {dim.comment}
                        </p>
                      ) : dim.score === 0 ? (
                        <p className="text-[13px] text-[#b42318] pt-0.5">
                          0 分原因：原因未单列记录
                        </p>
                      ) : null}

                      {dim.items && dim.items.length > 0 && (
                        <details className="pt-1">
                          <summary className="cursor-pointer text-[13.5px] font-medium text-[#1d4ed8] hover:underline select-none">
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
        <h4 className="text-sm font-bold text-[#141413]">
          观测记录（仅呈现 · 不进总分）
        </h4>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-md border border-[#dcdad1] bg-white px-4 py-3">
            <div className="text-xs text-[#66645d]">实现墙钟耗时</div>
            <div className="mt-1 text-sm font-medium text-[#141413] break-words">
              {formatRecorded(run.displayOnly.timeImpl)}
            </div>
          </div>
          <div className="rounded-md border border-[#dcdad1] bg-white px-4 py-3">
            <div className="text-xs text-[#66645d]">API 花费</div>
            <div className="mt-1 font-mono-tabular text-sm font-medium text-[#141413]">
              {run.displayOnly.costUsd !== null
                ? `$${run.displayOnly.costUsd}`
                : '未记录'}
            </div>
          </div>
          <div className="rounded-md border border-[#dcdad1] bg-white px-4 py-3">
            <div className="text-xs text-[#66645d]">交互轮次 / 追问</div>
            <div className="mt-1 font-mono-tabular text-sm font-medium text-[#141413]">
              {formatRecorded(run.displayOnly.userRounds)} 轮 · {askedUserText}
            </div>
          </div>
          <div className="rounded-md border border-[#dcdad1] bg-white px-4 py-3">
            <div className="text-xs text-[#66645d]">原始过程记录</div>
            <div className="mt-1 text-sm font-medium text-[#45443f]">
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

interface RunDetailDrawerProps {
  topic: Topic;
  track: TopicTrack;
  release: Release;
  run: EvalRun | null;
  activeSetId?: string;
  isCompared: boolean;
  onToggleCompare: (runId: string) => void;
  onOpenStandalone: (run: EvalRun) => void;
  onJumpToScores?: () => void;
  onClose: () => void;
}

export const RunDetailDrawer: React.FC<RunDetailDrawerProps> = ({
  topic,
  track,
  release,
  run,
  activeSetId,
  isCompared,
  onToggleCompare,
  onOpenStandalone,
  onJumpToScores,
  onClose,
}) => {
  useEffect(() => {
    if (!run) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [run, onClose]);

  if (!run) return null;

  const swatch = getSubjectSwatch(run.id);
  const { primaryTitle, harnessLabel, comboCode } = getRunIdentity(run);
  const kindMeta = getTopicKindMeta(topic.kind);
  const isNonScoredMode =
    release.scoringSets.length === 0 && resolveTopicKind(topic.kind) !== 'benchmark';

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <div
        className="fixed inset-0 bg-black/35 backdrop-blur-[1px]"
        onClick={onClose}
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`${primaryTitle} 评测结果明细`}
        className="relative z-10 w-full max-w-[600px] h-full bg-[#fbfaf7] border-l border-[#d4d1c7] shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="px-5 py-4 bg-white border-b border-[#e2e0d8] flex items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="rounded bg-[#141413] px-2 py-0.5 font-mono-tabular text-xs font-semibold text-white">
                {topic.id}-{track.id}
              </span>
              <span className="font-mono-tabular text-xs text-[#66645d]">
                {comboCode}
              </span>
            </div>

            <div className="pt-0.5 flex items-center gap-2 flex-wrap">
              <span
                className="h-3 w-3 rounded-[3px] shrink-0"
                style={{ backgroundColor: swatch.solid }}
              />
              <h3 className="text-lg font-bold text-[#141413] tracking-tight">
                {isNonScoredMode ? run.combo : primaryTitle}
              </h3>
              {!isNonScoredMode && (
                <span className="text-sm font-medium text-[#57554e]">
                  · {harnessLabel}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
            {onJumpToScores && (
              <button
                type="button"
                onClick={onJumpToScores}
                className="inline-flex items-center gap-1 rounded-md border border-[#d1cfc6] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#141413] hover:bg-[#f3f2ed] cursor-pointer"
              >
                <Scale className="h-3.5 w-3.5" />
                <span>去{kindMeta.analysisLabel}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onToggleCompare(run.id)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-[13px] font-medium cursor-pointer ${
                isCompared
                  ? 'border-[#1d4ed8] bg-[#eff4ff] text-[#1e3a8a]'
                  : 'border-[#d1cfc6] bg-white text-[#33322e] hover:bg-[#f3f2ed]'
              }`}
            >
              {isCompared ? (
                <>
                  <CheckSquare className="h-4 w-4" />
                  <span>已在对照</span>
                </>
              ) : (
                <>
                  <PlusSquare className="h-4 w-4" />
                  <span>加入对照</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => onOpenStandalone(run)}
              title="打开独立详情页"
              className="rounded-md border border-[#d1cfc6] bg-white p-2 text-[#45443f] hover:bg-[#efeee9] cursor-pointer"
              aria-label="打开独立详情页"
            >
              <ExternalLink className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onClose}
              className="rounded-md p-2 text-[#57554e] hover:bg-[#efeee9] cursor-pointer"
              aria-label="关闭明细抽屉"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          <RunDetailBody
            topic={topic}
            track={track}
            run={run}
            release={release}
            activeSetId={activeSetId}
          />
        </div>
      </aside>
    </div>
  );
};
