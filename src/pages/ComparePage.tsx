import React, { useMemo } from 'react';
import { ArrowLeft } from 'lucide-react';
import {
  getRankedRuns,
  getReleaseForTrack,
  resolveActiveScoringSet,
  resolveTrack,
} from '../data/selectors';
import type { RouteState } from '../hooks/useHashRouter';
import type { ContentBundle } from '../types/content';
import { CompareWorkbench } from '../components/compare/CompareWorkbench';

interface ComparePageProps {
  bundle: ContentBundle;
  topicId: string;
  trackId?: string;
  a?: string;
  b?: string;
  setId?: string;
  mode?: 'blind' | 'curtain' | 'live';
  onNavigate: (
    next: RouteState,
    options?: { replace?: boolean; preserveScroll?: boolean }
  ) => void;
}

export const ComparePage: React.FC<ComparePageProps> = ({
  bundle,
  topicId,
  trackId,
  a,
  b,
  setId,
  mode,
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

  if (!release || ranked.length < 2) {
    return (
      <div className="rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface)] p-6 space-y-3">
        <h1 className="text-lg font-bold text-[var(--ink-primary)]">
          {topic.id}-{track.id} 尚未发布可供对照的两份结果
        </h1>
        <button
          type="button"
          onClick={() =>
            onNavigate({ page: 'topic', topicId: topic.id, trackId: track.id })
          }
          className="inline-flex items-center gap-1.5 rounded border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          返回课题页
        </button>
      </div>
    );
  }

  const runA =
    ranked.find((item) => item.run.id === a)?.run ?? ranked[0].run;
  const runB =
    ranked.find((item) => item.run.id === b && item.run.id !== runA.id)?.run ??
    ranked.find((item) => item.run.id !== runA.id)?.run ??
    ranked[1].run;

  return (
    <div className="space-y-5 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() =>
            onNavigate({
              page: 'topic',
              topicId: topic.id,
              trackId: track.id,
              setId: activeSet?.id,
            })
          }
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--ink-secondary)] hover:text-[var(--dot-local)] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          返回 {topic.id}-{track.id} 评测榜单
        </button>
      </div>

      <CompareWorkbench
        topic={topic}
        track={track}
        release={release}
        activeSet={activeSet}
        runA={runA}
        runB={runB}
        standalone
        initialBlind={mode === 'blind'}
        initialViewMode={
          mode === 'curtain' ? 'curtain' : mode === 'live' ? 'live' : 'side-by-side'
        }
        onChangePair={(nextA, nextB) =>
          onNavigate(
            {
              page: 'compare',
              topicId: topic.id,
              trackId: track.id,
              a: nextA,
              b: nextB,
              setId: activeSet?.id,
            },
            { replace: true, preserveScroll: true }
          )
        }
        onInspectRun={(run) =>
          onNavigate({
            page: 'result',
            topicId: topic.id,
            trackId: track.id,
            runId: run.id,
            setId: activeSet?.id,
          })
        }
      />
    </div>
  );
};
