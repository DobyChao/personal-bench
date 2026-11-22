import React, { useMemo } from 'react';
import { ArrowLeft, Columns } from 'lucide-react';
import { getRunIdentity, getSubjectSwatch } from '../config/palette';
import {
  getRankedRuns,
  getReleaseForTrack,
  resolveActiveScoringSet,
  resolveTrack,
} from '../data/selectors';
import type { RouteState } from '../hooks/useHashRouter';
import type { ContentBundle } from '../types/content';
import { RunDetailBody } from '../components/leaderboard/RunDetailDrawer';

interface ResultPageProps {
  bundle: ContentBundle;
  topicId: string;
  trackId?: string;
  runId: string;
  setId?: string;
  onNavigate: (next: RouteState) => void;
}

export const ResultPage: React.FC<ResultPageProps> = ({
  bundle,
  topicId,
  trackId,
  runId,
  setId,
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

  if (!release || !run) {
    return (
      <div className="rounded-lg border border-[#dcdad1] bg-white p-6 space-y-3">
        <h1 className="text-lg font-bold text-[#141413]">未找到该条评测结果记录</h1>
        <button
          type="button"
          onClick={() =>
            onNavigate({ page: 'topic', topicId: topic.id, trackId: track.id })
          }
          className="inline-flex items-center gap-1.5 rounded border border-[#141413] bg-[#141413] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          返回课题页
        </button>
      </div>
    );
  }

  const swatch = getSubjectSwatch(run.id);
  const identity = getRunIdentity(run);
  const peerRun = ranked.find((item) => item.run.id !== run.id)?.run;

  return (
    <div className="max-w-4xl space-y-5 min-w-0">
      {/* Top Breadcrumb & Compare Action */}
      <div className="flex flex-wrap items-center justify-between gap-3">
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
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#33322e] hover:text-[#1d4ed8] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          返回 {topic.id}-{track.id}（{topic.title}）
        </button>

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
            className="inline-flex items-center gap-1.5 rounded-md border border-[#141413] bg-[#141413] px-3.5 py-2 text-[13.5px] font-semibold text-white hover:bg-[#2b2b28] cursor-pointer"
          >
            <Columns className="h-4 w-4" />
            与 {peerRun.combo} 对照作品
          </button>
        )}
      </div>

      {/* Identity Header */}
      <header className="rounded-lg border border-[#dcdad1] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-1.5">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="rounded bg-[#141413] px-2 py-0.5 font-mono-tabular text-xs font-bold text-white">
            {topic.id}-{track.id}
          </span>
          <span className="font-mono-tabular text-xs text-[#66645d]">
            {identity.comboCode}
          </span>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap pt-1">
          <span
            className="h-3.5 w-3.5 rounded-[3px] shrink-0"
            style={{ backgroundColor: swatch.solid }}
          />
          <h1 className="text-xl sm:text-2xl font-bold text-[#141413] tracking-tight">
            {identity.primaryTitle}
          </h1>
          <span className="rounded bg-[#f0efe9] border border-[#dedcd3] px-2 py-0.5 text-xs font-medium text-[#45443f]">
            {identity.harnessLabel}
          </span>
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
