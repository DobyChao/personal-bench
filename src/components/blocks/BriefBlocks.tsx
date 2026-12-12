import React, { useState } from 'react';
import { Film, Image as ImageIcon } from 'lucide-react';
import type {
  BriefBlock,
  CalloutBlock,
  MediaPairBlock,
  MediaPairItem,
  TimelineBeatsBlock,
} from '../../types/content';
import { isDisplayableSrc } from '../artifacts/mediaChrome';

export function briefBlocksForTrack(
  blocks: ReadonlyArray<BriefBlock> | undefined,
  trackId: string
): BriefBlock[] {
  if (!blocks || blocks.length === 0) return [];
  const current = trackId.toLowerCase();
  return blocks.filter((block) => {
    if (!Array.isArray(block.tracks) || block.tracks.length === 0) return true;
    return block.tracks.some((id) => id.toLowerCase() === current);
  });
}

const MediaCard: React.FC<{ item: MediaPairItem }> = ({ item }) => {
  const [failed, setFailed] = useState(false);
  const src = isDisplayableSrc(item.src) ? item.src : undefined;
  const showMedia = Boolean(src) && !failed;
  const Icon = item.kind === 'video' ? Film : ImageIcon;

  return (
    <figure className="m-0 flex min-w-0 flex-col overflow-hidden rounded-md border border-[var(--border-card)] bg-[var(--bg-surface)]">
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-foot)] px-3 py-2">
        <span className="truncate text-[13px] font-semibold text-[var(--ink-primary)]">{item.label}</span>
        <span className="shrink-0 rounded bg-[var(--pill-bg)] px-1.5 py-0.5 font-mono-tabular text-[10px] font-semibold text-[var(--ink-secondary)]">
          {item.kind === 'video' ? 'VIDEO' : 'IMAGE'}
        </span>
      </div>
      {showMedia && item.kind === 'video' ? (
        <video
          controls
          playsInline
          preload="metadata"
          src={src}
          onError={() => setFailed(true)}
          className="aspect-video w-full bg-[var(--accent-primary)]"
        />
      ) : showMedia ? (
        <img
          src={src}
          alt={item.label}
          onError={() => setFailed(true)}
          className="aspect-video w-full bg-[var(--bg-foot)] object-contain"
        />
      ) : (
        <div className="bg-drafting-grid flex min-h-[132px] flex-col items-center justify-center gap-1.5 px-4 py-6 text-center">
          <Icon className="h-5 w-5 text-[var(--ink-muted)]" />
          <span className="text-xs font-medium text-[var(--ink-secondary)]">
            {src ? '媒体文件未能加载' : '素材文件未随公开站点提供'}
          </span>
        </div>
      )}
      {(item.caption || item.note) && (
        <figcaption className="space-y-1 border-t border-[var(--border-hairline)] px-3 py-2.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
          {item.caption && <p>{item.caption}</p>}
          {item.note && <p className="text-[var(--draft-ink)]">{item.note}</p>}
        </figcaption>
      )}
    </figure>
  );
};

function CalloutView({ block }: { block: CalloutBlock }) {
  if (!block.body?.trim()) return null;
  const tone = block.tone ?? 'note';
  const toneClass =
    tone === 'boundary'
      ? 'border-[var(--draft-border)] bg-[var(--draft-bg)]'
      : tone === 'rule'
        ? 'border-[var(--accent-primary)] bg-[var(--bg-surface)]'
        : 'border-[var(--border-card)] bg-[var(--bg-surface)]';

  return (
    <aside className={`rounded-md border border-l-4 px-4 py-3 ${toneClass}`}>
      {block.title && (
        <div className="mb-1 text-sm font-bold text-[var(--ink-primary)]">{block.title}</div>
      )}
      <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">{block.body}</p>
    </aside>
  );
}

function MediaPairView({ block }: { block: MediaPairBlock }) {
  if (!Array.isArray(block.items) || block.items.length === 0) return null;
  return (
    <section className="min-w-0 space-y-2">
      {block.title && (
        <h2 className="text-sm font-bold tracking-tight text-[var(--ink-primary)]">{block.title}</h2>
      )}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {block.items.map((item) => (
          <MediaCard key={item.label} item={item} />
        ))}
      </div>
    </section>
  );
}

function TimelineView({ block }: { block: TimelineBeatsBlock }) {
  if (!Array.isArray(block.beats) || block.beats.length === 0) return null;
  return (
    <section className="min-w-0 space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        {block.title && (
          <h2 className="text-sm font-bold tracking-tight text-[var(--ink-primary)]">{block.title}</h2>
        )}
        {block.tolerance && (
          <span className="font-mono-tabular text-xs text-[var(--ink-muted)]">{block.tolerance}</span>
        )}
      </div>
      <ol
        className={`grid grid-cols-1 gap-2 ${
          block.beats.length > 1 ? 'sm:grid-cols-2' : 'sm:max-w-xs'
        } ${block.beats.length >= 5 ? 'lg:grid-cols-5' : ''}`}
      >
        {block.beats.map((beat) => (
          <li
            key={`${beat.at}-${beat.label}`}
            className="min-w-0 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-rail)] px-3 py-2.5"
          >
            <div className="font-mono-tabular text-sm font-semibold text-[var(--ink-primary)]">{beat.at}</div>
            <div className="text-sm text-[var(--ink-secondary)]">{beat.label}</div>
            {beat.note && <div className="text-xs leading-relaxed text-[var(--ink-muted)]">{beat.note}</div>}
          </li>
        ))}
      </ol>
    </section>
  );
}

export const BriefBlocks: React.FC<{
  blocks: ReadonlyArray<BriefBlock> | undefined;
  trackId: string;
}> = ({ blocks, trackId }) => {
  const visible = briefBlocksForTrack(blocks, trackId);
  if (visible.length === 0) return null;

  return (
    <div className="min-w-0 space-y-3">
      {visible.map((block, index) => {
        const key = `${block.type}-${index}`;
        if (block.type === 'callout') return <CalloutView key={key} block={block} />;
        if (block.type === 'media-pair') return <MediaPairView key={key} block={block} />;
        if (block.type === 'timeline-beats') return <TimelineView key={key} block={block} />;
        return null;
      })}
    </div>
  );
};
