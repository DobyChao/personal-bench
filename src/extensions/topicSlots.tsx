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

function isSafeCoverSvg(svg: string | undefined): svg is string {
  if (!svg) return false;
  const trimmed = svg.trim();
  if (!trimmed.startsWith('<svg')) return false;
  if (/<\s*(script|foreignobject|iframe|object|embed|style|image|use)\b/i.test(trimmed)) {
    return false;
  }
  if (/\bon[a-z]+\s*=|(?:javascript|vbscript|data)\s*:/i.test(trimmed)) {
    return false;
  }
  return true;
}

/** 题库页与课题海报共用的线稿渲染。优先数据化 coverSvg，其次代码注册表，最后回退通用图纸。 */
export function TopicBlueprintIllustration({ topic }: CatalogCoverSlotProps) {
  if (isSafeCoverSvg(topic.coverSvg)) {
    return (
      <div
        className="w-full h-full"
        dangerouslySetInnerHTML={{ __html: topic.coverSvg }}
      />
    );
  }
  const Slot = topicSlots[topic.id]?.CatalogCoverSlot;
  return Slot ? <Slot topic={topic} /> : <GenericCoverArt />;
}

/** 题库页封面插画。未登记的课题回退到通用图纸，课题身份只靠编号。 */
export function CatalogCoverRegion({ topic }: CatalogCoverSlotProps) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[1]">
      <TopicBlueprintIllustration topic={topic} />
    </div>
  );
}

/** 独立蓝图海报框（用于课题海报首屏与空态展厅）。 */
export function TopicPosterArtwork({
  topic,
  className = '',
}: {
  topic: Topic;
  className?: string;
}) {
  return (
    <div
      className={`catalog-art relative aspect-[4/3] md:aspect-auto md:h-full md:min-h-[216px] w-full overflow-hidden isolate ${className}`}
    >
      <div
        aria-hidden="true"
        className="absolute left-4 top-2.5 z-[2] font-mono-tabular text-[32px] sm:text-[36px] font-bold leading-[1.15] tracking-[-0.03em] text-[var(--cover-ink)]"
      >
        {topic.id}
      </div>
      <div
        aria-hidden="true"
        className="absolute bottom-2.5 left-4 z-[2] text-[11px] tracking-[0.06em] text-[var(--bg-canvas)]/65"
      >
        分档轴 · {topic.trackAxis}
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[1]">
        <TopicBlueprintIllustration topic={topic} />
      </div>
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
      className="min-w-0 max-w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface)] p-4 shadow-[var(--card-shadow)] sm:p-5"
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
  hideFootnote = false,
  scope = 'all',
  preferredType,
  sync,
}: {
  topicId: string;
  run: EvalRun;
  track: TopicTrack;
  subjectLabel: string;
  compact?: boolean;
  hideFootnote?: boolean;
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
          hideFootnote={hideFootnote}
          sync={sync}
        />
      ))}
    </div>
  );
}
