import React, { useEffect, useMemo, useState } from 'react';
import {
  getRankedRuns,
  getReleaseForTrack,
  resolveActiveScoringSet,
  resolveTrack,
} from '../../data/selectors';
import type { ContentBundle } from '../../types/content';
import { ModalFrame } from '../common/ModalFrame';
import { CompareWorkbench } from './CompareWorkbench';

export const CompareAddonModal: React.FC<{
  open: boolean;
  bundle: ContentBundle;
  topicId: string;
  trackId: string;
  mode: 'blind' | 'curtain';
  onClose: () => void;
  onInspectRun: (topicId: string, trackId: string, runId: string) => void;
}> = ({ open, bundle, topicId, trackId, mode, onClose, onInspectRun }) => {
  const topic = useMemo(
    () => bundle.topics.find((t) => t.id === topicId) ?? bundle.topics[0],
    [bundle.topics, topicId]
  );
  const track = useMemo(
    () => (topic ? resolveTrack(topic, trackId, bundle.releases) : undefined),
    [topic, trackId, bundle.releases]
  );
  const release = useMemo(
    () => (topic && track ? getReleaseForTrack(bundle, topic.id, track.id) : undefined),
    [bundle, topic, track]
  );
  const { activeSet } = useMemo(() => resolveActiveScoringSet(release), [release]);
  const ranked = useMemo(
    () => (release ? getRankedRuns(release, activeSet?.id) : []),
    [release, activeSet?.id]
  );

  const [pairIds, setPairIds] = useState<[string, string]>(() => [
    ranked[0]?.run.id ?? '',
    ranked[1]?.run.id ?? '',
  ]);

  useEffect(() => {
    if (ranked.length >= 2) {
      setPairIds([ranked[0].run.id, ranked[1].run.id]);
    }
  }, [topicId, trackId, open]);

  if (!open || !topic || !track || !release || ranked.length < 2) return null;

  const runA = ranked.find((r) => r.run.id === pairIds[0])?.run ?? ranked[0].run;
  const runB =
    ranked.find((r) => r.run.id === pairIds[1] && r.run.id !== runA.id)?.run ??
    ranked.find((r) => r.run.id !== runA.id)?.run ??
    ranked[1].run;

  return (
    <ModalFrame
      open={open}
      title={
        mode === 'blind'
          ? `工具箱 · 盲测 PK (${topic.id}-${track.id})`
          : `工具箱 · 作品对比 (${topic.id}-${track.id})`
      }
      subtitle="独立沉浸画布，用完即关，不打扰主展厅浏览"
      maxWidthClass="max-w-6xl"
      onClose={onClose}
    >
      <CompareWorkbench
        key={`${topic.id}-${track.id}-${mode}`}
        topic={topic}
        track={track}
        release={release}
        activeSet={activeSet}
        runA={runA}
        runB={runB}
        initialBlind={mode === 'blind'}
        initialViewMode={mode === 'curtain' ? 'curtain' : 'side-by-side'}
        onChangePair={(a, b) => setPairIds([a, b])}
        onInspectRun={(run) => {
          onClose();
          onInspectRun(topic.id, track.id, run.id);
        }}
      />
    </ModalFrame>
  );
};
