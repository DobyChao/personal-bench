import React, { useMemo } from 'react';
import { ArrowLeft, Columns, Scale } from 'lucide-react';
import { getRunIdentity, getSubjectSwatch } from '../config/palette';
import {
  getRankedRuns,
  getReleaseForTrack,
  getTopicModules,
  isPresentationTrack,
  resolveActiveScoringSet,
  resolveTrack,
} from '../data/selectors';
import type { RouteState } from '../hooks/useHashRouter';
import type { ContentBundle } from '../types/content';
import { RunDetailBody } from '../components/leaderboard/RunDetailBody';

interface ResultPageProps {
  bundle: ContentBundle;
  topicId: string;
  trackId?: string;
  runId: string;
  setId?: string;
  from?: 'works' | 'scores';
  onNavigate: (next: RouteState) => void;
}

export const ResultPage: React.FC<ResultPageProps> = ({
  bundle,
  topicId,
  trackId,
  runId,
  setId,
  from,
  onNavigate,
}) => {
  const topic =
    bundle.topics.find((t) => t.id === topicId) ?? bundle.topics[0];
  const track = useMemo(
    () => resolveTrack(topic, trackId, bundle.releases),
    [topic, trackId, bundle.releases]
  );
  const release = useMemo(
    () => getReleaseForTrack(bundle, topic.id, track.id),
    [bundle, topic.id, track.id]
  );
  const { activeSet } = useMemo(
    () => resolveActiveScoringSet(release, setId),
    [release, setId]
  );
  const ranked = useMemo(
    () => (release ? getRankedRuns(release, activeSet?.id) : []),
    [release, activeSet?.id]
  );

  const run = release?.runs.find((r) => r.id === runId);
  const isPresentation = isPresentationTrack(track);
  const modules = getTopicModules(track);
  const returnTab: 'works' | 'scores' =
    from === 'scores' && !isPresentation ? 'scores' : 'works';
  const returnTabLabel =
    modules.find((m) => m.id === returnTab)?.label ?? '作品展厅';
  const topicBadge =
    topic.tracks.length > 1 ? `${topic.id} · ${track.id} 档` : topic.id;

  if (!release || !run) {
    return (
      <div className="pb-card p-6 space-y-3">
        <h1 className="text-lg font-bold" style={{ color: 'var(--ink-primary)' }}>
          未找到该条评测结果记录
        </h1>
        <button
          type="button"
          onClick={() =>
            onNavigate({ page: 'topic', topicId: topic.id, trackId: track.id })
          }
          className="pb-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          返回课题页
        </button>
      </div>
    );
  }

  const swatch = getSubjectSwatch(run.id);
  const identity = getRunIdentity(run);
  const useComboTitle =
    release.scoringSets.length === 0 ||
    Boolean(run.pipeline?.length) ||
    Boolean(run.approach);
  const peerRun = ranked.find((item) => item.run.id !== run.id)?.run;

  return (
    <div className="space-y-6 min-w-0 pb-enter">
      {/* Top Back Action & Compare / Scores Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() =>
            onNavigate({
              page: 'topic',
              topicId: topic.id,
              trackId: track.id,
              tab: returnTab,
              setId: activeSet?.id,
            })
          }
          className="inline-flex items-center gap-1.5 text-sm font-semibold hover:underline underline-offset-4 cursor-pointer"
          style={{ color: 'var(--ink-secondary)' }}
        >
          <ArrowLeft className="h-4 w-4 shrink-0" />
          <span>
            返回 {topicBadge} · {returnTabLabel}
          </span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {!isPresentation && returnTab !== 'scores' && (
            <button
              type="button"
              onClick={() =>
                onNavigate({
                  page: 'topic',
                  topicId: topic.id,
                  trackId: track.id,
                  tab: 'scores',
                  setId: activeSet?.id,
                })
              }
              className="pb-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-[13px] font-semibold cursor-pointer"
            >
              <Scale className="h-3.5 w-3.5" />
              <span>去评测与对比</span>
            </button>
          )}

          {peerRun && (
            <button
              type="button"
              onClick={() =>
                onNavigate({
                  page: 'compare',
                  topicId: topic.id,
                  trackId: track.id,
                  a: run.id,
                  b: peerRun.id,
                  setId: activeSet?.id,
                })
              }
              className="pb-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-[13.5px] font-semibold cursor-pointer"
            >
              <Columns className="h-4 w-4 shrink-0" />
              <span className="truncate max-w-[220px] sm:max-w-none">
                与 {peerRun.combo} 对照作品
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Identity Header */}
      <header
        className="pb-5 space-y-2"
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
            {topicBadge}
          </span>
          <span>·</span>
          <span>{topic.title}</span>
          {!useComboTitle && identity.comboCode && (
            <>
              <span>·</span>
              <span className="font-mono-tabular text-xs">{identity.comboCode}</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2.5 flex-wrap pt-0.5">
          <span
            className="h-3.5 w-3.5 rounded-[3px] shrink-0"
            style={{ backgroundColor: swatch.solid }}
          />
          <h1
            className="text-2xl sm:text-[28px] font-bold tracking-tight leading-tight"
            style={{ color: 'var(--ink-primary)' }}
          >
            {useComboTitle ? run.combo : identity.primaryTitle}
          </h1>
          {!useComboTitle && (
            <span
              className="px-2 py-0.5 text-xs font-medium"
              style={{
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--pill-bg)',
                border: '1px solid var(--pill-border)',
                color: 'var(--ink-secondary)',
              }}
            >
              {identity.harnessLabel}
            </span>
          )}
        </div>
      </header>

      <RunDetailBody
        topic={topic}
        track={track}
        run={run}
        release={release}
        activeSetId={activeSet?.id}
        defaultExpandBreakdown={false}
      />
    </div>
  );
};
