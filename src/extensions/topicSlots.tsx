import React from 'react';
import { ArtifactFrame, type ArtifactSyncOptions } from '../components/artifacts/ArtifactFrame';
import { BriefBlocks, briefBlocksForTrack } from '../components/blocks/BriefBlocks';
import {
  E01CoverArt,
  E02CoverArt,
  E03CoverArt,
  GenericCoverArt,
} from '../components/catalog/coverArt';
import type { EvalRun, Release, RunArtifact, Topic, TopicTrack } from '../types/content';

export interface TopicBriefSlotProps {
  topic: Topic;
  track: TopicTrack;
}

export interface ReleaseExtraSlotProps {
  topic: Topic;
  track: TopicTrack;
  release: Release;
}

export interface RunArtifactSlotProps {
  run: EvalRun;
  track: TopicTrack;
  compact?: boolean;
}

export interface CatalogCoverSlotProps {
  topic: Topic;
}

export interface TopicSlotSpec {
  TopicBriefSlot?: React.FC<TopicBriefSlotProps>;
  ReleaseExtraSlot?: React.FC<ReleaseExtraSlotProps>;
  RunArtifactSlot?: React.FC<RunArtifactSlotProps>;
  CatalogCoverSlot?: React.FC<CatalogCoverSlotProps>;
}

/**
 * 第三层注册表。未登记的课题回退到第二层 JSON 积木。
 * 这里只放题面、榜单旁注、单份作品框和题库封面插画，不重写导航、榜单或对照外壳。
 */
export const topicSlots: Record<string, TopicSlotSpec> = {
  E01: { CatalogCoverSlot: E01CoverArt },
  E02: { CatalogCoverSlot: E02CoverArt },
  E03: { CatalogCoverSlot: E03CoverArt },
};

/** 题库页封面插画。未登记的课题回退到通用图纸，课题身份只靠编号。 */
export function CatalogCoverRegion({ topic }: CatalogCoverSlotProps) {
  const Slot = topicSlots[topic.id]?.CatalogCoverSlot;
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[1]">
      {Slot ? <Slot topic={topic} /> : <GenericCoverArt />}
    </div>
  );
}

export function TopicBriefRegion({ topic, track }: TopicBriefSlotProps) {
  const Slot = topicSlots[topic.id]?.TopicBriefSlot;
  if (Slot) {
    return (
      <div className="min-w-0 max-w-full">
        <Slot topic={topic} track={track} />
      </div>
    );
  }
  if (briefBlocksForTrack(topic.briefBlocks, track.id).length === 0) return null;
  return (
    <section
      aria-label="题面说明"
      className="min-w-0 max-w-full rounded-lg border border-[#dcdad1] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:p-5"
    >
      <BriefBlocks blocks={topic.briefBlocks} trackId={track.id} />
    </section>
  );
}

export function ReleaseExtraRegion({ topic, track, release }: ReleaseExtraSlotProps) {
  const Slot = topicSlots[topic.id]?.ReleaseExtraSlot;
  if (!Slot) return null;
  return (
    <div className="min-w-0 max-w-full">
      <Slot topic={topic} track={track} release={release} />
    </div>
  );
}

function artifactsForScope(
  artifacts: RunArtifact[],
  scope: 'primary' | 'all',
  preferredType?: RunArtifact['type']
): RunArtifact[] {
  if (scope === 'primary') {
    if (preferredType) {
      const matched = artifacts.find((item) => item.type === preferredType);
      if (matched) return [matched];
    }
    return artifacts.slice(0, 1);
  }
  return artifacts;
}

export function RunArtifactRegion({
  topicId,
  run,
  track,
  subjectLabel,
  compact = false,
  scope = 'all',
  preferredType,
  sync,
}: {
  topicId: string;
  run: EvalRun;
  track: TopicTrack;
  subjectLabel: string;
  compact?: boolean;
  scope?: 'primary' | 'all';
  preferredType?: RunArtifact['type'];
  sync?: ArtifactSyncOptions;
}) {
  const Slot = topicSlots[topicId]?.RunArtifactSlot;
  if (Slot) {
    return (
      <div className="min-w-0 max-w-full">
        <Slot run={run} track={track} compact={compact} />
      </div>
    );
  }

  const items = artifactsForScope(run.artifacts ?? [], scope, preferredType);
  if (items.length === 0) {
    return <ArtifactFrame subjectLabel={subjectLabel} compact={compact} />;
  }

  return (
    <div className="min-w-0 max-w-full space-y-3">
      {items.map((artifact, index) => (
        <ArtifactFrame
          key={`${run.id}-${artifact.type}-${artifact.label}-${index}`}
          artifact={artifact}
          subjectLabel={subjectLabel}
          compact={compact}
          sync={sync}
        />
      ))}
    </div>
  );
}
