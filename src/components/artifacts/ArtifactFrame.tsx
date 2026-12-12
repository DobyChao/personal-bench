import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Monitor,
  Play,
  RotateCcw,
  Smartphone,
} from 'lucide-react';
import type {
  CodeLogArtifact,
  ImageArtifact,
  ImageSequenceArtifact,
  LinkArtifact,
  LivePreviewArtifact,
  RunArtifact,
  VideoArtifact,
} from '../../types/content';
import {
  ArtifactFootnote,
  ArtifactShell,
  EmptyArtifact,
  MediaLightbox,
  isDisplayableSrc,
  sampleNote,
} from './mediaChrome';

export interface ArtifactSyncOptions {
  sequenceIndex?: number;
  onSequenceIndexChange?: (index: number) => void;
  videoSync?: { action: 'play' | 'pause' | 'seek'; time: number; seq: number };
  onVideoSync?: (action: 'play' | 'pause' | 'seek', time: number) => void;
}

function parseTimestamp(at: string): number | null {
  const trimmed = at.trim();
  const clock = trimmed.match(/^(?:(\d+):)?(\d+):(\d+(?:\.\d+)?)$/);
  if (clock) {
    const hours = Number(clock[1] ?? 0);
    const minutes = Number(clock[2]);
    const seconds = Number(clock[3]);
    if ([hours, minutes, seconds].some((n) => Number.isNaN(n))) return null;
    return hours * 3600 + minutes * 60 + seconds;
  }
  const secondsOnly = trimmed.match(/^(\d+(?:\.\d+)?)\s*s$/i);
  if (!secondsOnly) return null;
  const value = Number(secondsOnly[1]);
  return Number.isNaN(value) ? null : value;
}

const ImageArtifactView: React.FC<{
  artifact: ImageArtifact;
  subjectLabel: string;
  compact: boolean;
  hideFootnote?: boolean;
}> = ({ artifact, subjectLabel, compact, hideFootnote = false }) => {
  const [loadError, setLoadError] = useState(false);
  const [open, setOpen] = useState(false);
  const note = [
    artifact.hasSampleData ? '注：截图内数字为受试时的虚构示例数据' : '',
    artifact.footnote?.trim() ?? '',
  ]
    .filter(Boolean)
    .join(' ');
  const srcOk = isDisplayableSrc(artifact.src);

  if (!srcOk || loadError) {
    return (
      <EmptyArtifact
        subjectLabel={subjectLabel}
        compact={compact}
        detail={artifact.label}
        message="媒体文件未能加载"
      />
    );
  }

  return (
    <>
      <ArtifactShell
        label={artifact.label}
        compact={compact}
        footer={hideFootnote ? undefined : <ArtifactFootnote text={note} />}
      >
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={`flex w-full cursor-zoom-in items-center justify-center border-0 bg-[var(--bg-foot)] ${
            compact ? 'p-1.5 sm:p-2' : 'p-2.5 sm:p-3'
          }`}
          aria-label={`点击放大 ${artifact.label}`}
        >
          <img
            src={artifact.src}
            alt={artifact.label}
            onError={() => setLoadError(true)}
            className={`w-full rounded border border-[var(--border-card)] bg-[var(--bg-surface)] object-contain object-top ${
              compact ? 'aspect-[16/10]' : 'aspect-[16/10] max-h-[440px]'
            }`}
          />
        </button>
        {artifact.caption && (
          <p className="border-t border-[var(--border-hairline)] px-3.5 py-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
            {artifact.caption}
          </p>
        )}
      </ArtifactShell>
      <MediaLightbox
        open={open}
        label={artifact.label}
        note={
          artifact.hasSampleData
            ? '截图内显示的成绩为受试时的虚构示例数据，并非真实模型表现'
            : note
        }
        onClose={() => setOpen(false)}
      >
        <img
          src={artifact.src}
          alt={artifact.label}
          className="max-h-[80dvh] w-auto max-w-full object-contain"
        />
      </MediaLightbox>
    </>
  );
};

const ImageSequenceView: React.FC<{
  artifact: ImageSequenceArtifact;
  subjectLabel: string;
  compact: boolean;
  sync?: ArtifactSyncOptions;
}> = ({ artifact, subjectLabel, compact, sync }) => {
  const frames = artifact.frames ?? [];
  const [localIndex, setLocalIndex] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [open, setOpen] = useState(false);
  const effectiveIndex =
    typeof sync?.sequenceIndex === 'number' ? sync.sequenceIndex : localIndex;
  const safeIndex = frames.length === 0 ? 0 : Math.min(effectiveIndex, frames.length - 1);
  const frame = frames[safeIndex];
  const note = sampleNote(artifact.hasSampleData, artifact.footnote);

  const setFrameIndex = (nextIndex: number) => {
    setLoadError(false);
    setLocalIndex(nextIndex);
    sync?.onSequenceIndexChange?.(nextIndex);
  };

  if (!frame) {
    return (
      <EmptyArtifact
        subjectLabel={subjectLabel}
        compact={compact}
        detail={artifact.label}
        message="未附带帧序列"
      />
    );
  }

  const srcOk = isDisplayableSrc(frame.src);
  const caption = frame.caption ?? frame.label;

  const step = (delta: number) => {
    const next = safeIndex + delta;
    const wrapped = next < 0 ? frames.length - 1 : next >= frames.length ? 0 : next;
    setFrameIndex(wrapped);
  };

  return (
    <>
      <ArtifactShell
        label={artifact.label}
        badge="SEQUENCE"
        actions={
          frames.length > 1 ? (
            <div className="inline-flex items-center rounded border border-[var(--border-card)] bg-[var(--bg-surface)]">
              <button
                type="button"
                onClick={() => step(-1)}
                className="cursor-pointer px-1.5 py-1 text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]"
                aria-label="上一帧"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span className="border-x border-[var(--border-hairline)] px-1.5 font-mono-tabular text-[11px] text-[var(--ink-secondary)]">
                {safeIndex + 1}/{frames.length}
              </span>
              <button
                type="button"
                onClick={() => step(1)}
                className="cursor-pointer px-1.5 py-1 text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]"
                aria-label="下一帧"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : undefined
        }
        footer={<ArtifactFootnote text={note} />}
      >
        <div className="flex flex-wrap gap-1.5 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2">
          {frames.map((item, itemIndex) => {
            const selected = itemIndex === safeIndex;
            return (
              <button
                key={`${item.src}-${itemIndex}`}
                type="button"
                aria-pressed={selected}
                onClick={() => setFrameIndex(itemIndex)}
                className={`max-w-full cursor-pointer rounded border px-2 py-1 text-left text-xs ${
                  selected
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-ink)]'
                    : 'border-[var(--border-card)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                <span className="font-mono-tabular font-semibold">{item.beat ?? itemIndex + 1}</span>
                <span className="ml-1 break-words">{item.label}</span>
              </button>
            );
          })}
        </div>
        {srcOk && !loadError ? (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="flex w-full cursor-zoom-in items-center justify-center border-0 bg-[var(--bg-foot)] p-2.5 sm:p-3"
            aria-label={`点击放大 ${frame.label}`}
          >
            <img
              src={frame.src}
              alt={caption}
              onError={() => setLoadError(true)}
              className={`w-full rounded border border-[var(--border-card)] bg-[var(--bg-surface)] object-contain object-top ${
                compact ? 'aspect-[16/10]' : 'aspect-[16/10] max-h-[440px]'
              }`}
            />
          </button>
        ) : (
          <div className={`bg-drafting-grid px-4 text-center text-xs text-[var(--ink-secondary)] ${compact ? 'py-7' : 'py-10'}`}>
            这一帧的媒体文件未能加载
          </div>
        )}
      </ArtifactShell>
      {srcOk && !loadError && (
        <MediaLightbox open={open} label={`${artifact.label} · ${frame.label}`} note={note} onClose={() => setOpen(false)}>
          <img src={frame.src} alt={caption} className="max-h-[80dvh] w-auto max-w-full object-contain" />
        </MediaLightbox>
      )}
    </>
  );
};

const VideoArtifactView: React.FC<{
  artifact: VideoArtifact;
  subjectLabel: string;
  compact: boolean;
  sync?: ArtifactSyncOptions;
}> = ({ artifact, subjectLabel, compact, sync }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const applyingSyncRef = useRef(false);
  const [loadError, setLoadError] = useState(false);
  const note = sampleNote(artifact.hasSampleData, artifact.footnote);
  const stamps = artifact.timestamps ?? [];
  const srcOk = isDisplayableSrc(artifact.src);

  useEffect(() => {
    const signal = sync?.videoSync;
    const video = videoRef.current;
    if (!signal || !video) return;
    applyingSyncRef.current = true;
    if (Math.abs(video.currentTime - signal.time) > 0.25) {
      video.currentTime = signal.time;
    }
    if (signal.action === 'play') {
      void video.play().catch(() => undefined);
    } else if (signal.action === 'pause') {
      video.pause();
    }
    const timer = window.setTimeout(() => {
      applyingSyncRef.current = false;
    }, 120);
    return () => window.clearTimeout(timer);
  }, [sync?.videoSync]);

  if (!srcOk || loadError) {
    return (
      <EmptyArtifact
        subjectLabel={subjectLabel}
        compact={compact}
        detail={artifact.label}
        message="视频未能加载"
      />
    );
  }

  return (
    <ArtifactShell label={artifact.label} badge="VIDEO" footer={<ArtifactFootnote text={note} />}>
      <div className="bg-[var(--accent-primary)] p-2">
        <video
          ref={videoRef}
          controls
          playsInline
          preload="metadata"
          poster={isDisplayableSrc(artifact.poster) ? artifact.poster : undefined}
          onError={() => setLoadError(true)}
          onPlay={() => {
            if (applyingSyncRef.current || !videoRef.current) return;
            sync?.onVideoSync?.('play', videoRef.current.currentTime);
          }}
          onPause={() => {
            if (applyingSyncRef.current || !videoRef.current) return;
            sync?.onVideoSync?.('pause', videoRef.current.currentTime);
          }}
          onSeeked={() => {
            if (applyingSyncRef.current || !videoRef.current) return;
            sync?.onVideoSync?.('seek', videoRef.current.currentTime);
          }}
          className={`w-full bg-black ${compact ? 'max-h-[220px]' : 'max-h-[440px]'}`}
        >
          <source src={artifact.src} />
        </video>
      </div>
      {artifact.caption && (
        <p className="border-t border-[var(--border-hairline)] px-3.5 py-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
          {artifact.caption}
        </p>
      )}
      {stamps.length > 0 && (
        <ul className="flex flex-wrap gap-1.5 border-t border-[var(--border-hairline)] bg-[var(--bg-rail)] px-3 py-2">
          {stamps.map((stamp) => {
            const seconds = parseTimestamp(stamp.at);
            return (
              <li key={`${stamp.at}-${stamp.label}`} className="max-w-full">
                <button
                  type="button"
                  disabled={seconds === null}
                  onClick={() => {
                    if (seconds === null || !videoRef.current) return;
                    videoRef.current.currentTime = seconds;
                    void videoRef.current.play().catch(() => undefined);
                    sync?.onVideoSync?.('play', seconds);
                  }}
                  className="max-w-full cursor-pointer rounded border border-[var(--border-card)] bg-[var(--bg-surface)] px-2 py-1 text-left text-xs text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] disabled:cursor-default"
                >
                  <span className="font-mono-tabular font-semibold">{stamp.at}</span>
                  <span className="ml-1 break-words">{stamp.label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </ArtifactShell>
  );
};

const CodeLogView: React.FC<{
  artifact: CodeLogArtifact;
  subjectLabel: string;
  compact: boolean;
}> = ({ artifact, subjectLabel, compact }) => {
  const metrics = artifact.metrics ?? [];
  const hasBody = Boolean(artifact.command || artifact.output || metrics.length > 0);
  const note = sampleNote(artifact.hasSampleData, artifact.footnote);

  if (!hasBody) {
    return (
      <EmptyArtifact
        subjectLabel={subjectLabel}
        compact={compact}
        detail={artifact.label}
        message="未附带命令输出或指标"
      />
    );
  }

  return (
    <ArtifactShell label={artifact.label} badge="LOG" footer={<ArtifactFootnote text={note} />}>
      {artifact.command && (
        <pre className="m-0 whitespace-pre-wrap break-all bg-[var(--accent-primary)] px-3 py-2.5 font-mono-tabular text-[12.5px] leading-relaxed text-[var(--cover-ink)]">
          {artifact.command}
        </pre>
      )}
      {metrics.length > 0 && (
        <dl className={`grid grid-cols-2 gap-2 bg-[var(--bg-surface)] p-3 ${compact ? '' : 'sm:grid-cols-3'}`}>
          {metrics.map((metric) => (
            <div
              key={metric.label}
              className="min-w-0 rounded border border-[var(--border-hairline)] bg-[var(--bg-rail)] px-3 py-2"
            >
              <dt className="text-[11px] text-[var(--ink-muted)]">{metric.label}</dt>
              <dd className="break-all font-mono-tabular text-sm font-semibold text-[var(--ink-primary)]">
                {metric.value}
                {metric.unit ? <span className="ml-1 font-medium text-[var(--ink-muted)]">{metric.unit}</span> : null}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {artifact.output && (
        <pre className="m-0 max-h-72 overflow-auto whitespace-pre-wrap break-all border-t border-[var(--border-hairline)] bg-[var(--bg-rail)] px-3 py-2.5 font-mono-tabular text-[12.5px] leading-relaxed text-[var(--code-ink)]">
          {artifact.output}
        </pre>
      )}
    </ArtifactShell>
  );
};

const LinkArtifactView: React.FC<{
  artifact: LinkArtifact;
  subjectLabel: string;
  compact: boolean;
}> = ({ artifact, subjectLabel, compact }) => {
  const href = isDisplayableSrc(artifact.src) ? artifact.src : null;
  const note = sampleNote(artifact.hasSampleData, artifact.footnote);

  if (!href) {
    return (
      <EmptyArtifact
        subjectLabel={subjectLabel}
        compact={compact}
        detail={artifact.label}
        message="链接地址不可用"
      />
    );
  }

  return (
    <ArtifactShell label={artifact.label} badge="LINK" footer={<ArtifactFootnote text={note} />}>
      <div className={`px-3.5 ${compact ? 'py-3' : 'py-4'}`}>
        <a
          href={href}
          target={href.startsWith('http') ? '_blank' : undefined}
          rel={href.startsWith('http') ? 'noreferrer' : undefined}
          className="inline-flex max-w-full items-center gap-1.5 break-all text-sm font-medium text-[var(--dot-local)] hover:underline"
        >
          <ExternalLink className="h-3.5 w-3.5 shrink-0" />
          <span>{artifact.label}</span>
        </a>
      </div>
    </ArtifactShell>
  );
};

const LivePreviewArtifactView: React.FC<{
  artifact: LivePreviewArtifact;
  subjectLabel: string;
  compact: boolean;
  hideFootnote?: boolean;
}> = ({ artifact, subjectLabel, compact, hideFootnote = false }) => {
  const allowedViewports =
    artifact.viewports && artifact.viewports.length > 0
      ? artifact.viewports
      : (['desktop', 'mobile'] as Array<'desktop' | 'mobile'>);
  const [launched, setLaunched] = useState(false);
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>(allowedViewports[0]);
  const note = sampleNote(artifact.hasSampleData, artifact.footnote);
  const srcOk = isDisplayableSrc(artifact.src);
  const posterOk = isDisplayableSrc(artifact.poster);

  if (!srcOk) {
    return (
      <EmptyArtifact
        subjectLabel={subjectLabel}
        compact={compact}
        detail={artifact.label}
        message="活作品沙箱入口不可用"
      />
    );
  }

  return (
    <ArtifactShell
      label={artifact.label}
      badge="LIVE"
      compact={compact}
      actions={
        launched ? (
          <>
            {allowedViewports.length > 1 && (
              <div className="inline-flex items-center rounded border border-[var(--border-card)] bg-[var(--bg-surface)] p-0.5">
                {allowedViewports.includes('desktop') && (
                  <button
                    type="button"
                    onClick={() => setViewport('desktop')}
                    aria-pressed={viewport === 'desktop'}
                    className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold cursor-pointer ${
                      viewport === 'desktop'
                        ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)]'
                        : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    <Monitor className="h-3 w-3" />
                    <span className={compact ? 'hidden sm:inline' : ''}>桌面</span>
                  </button>
                )}
                {allowedViewports.includes('mobile') && (
                  <button
                    type="button"
                    onClick={() => setViewport('mobile')}
                    aria-pressed={viewport === 'mobile'}
                    className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold cursor-pointer ${
                      viewport === 'mobile'
                        ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)]'
                        : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    <Smartphone className="h-3 w-3" />
                    <span>390</span>
                  </button>
                )}
              </div>
            )}
            <button
              type="button"
              onClick={() => setLaunched(false)}
              className="inline-flex cursor-pointer items-center gap-1 rounded border border-[var(--border-card)] bg-[var(--bg-surface)] px-2 py-1 text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]"
              title="收起为封面"
            >
              <RotateCcw className="h-3 w-3" />
              <span className="hidden sm:inline">收起</span>
            </button>
          </>
        ) : undefined
      }
      footer={hideFootnote ? undefined : <ArtifactFootnote text={note} />}
    >
        {!launched ? (
          <div className="relative flex flex-col items-center justify-center bg-[var(--bg-foot)] p-2 sm:p-2.5">
            {posterOk ? (
              <img
                src={artifact.poster}
                alt={artifact.label}
                className={`w-full rounded border border-[var(--border-card)] bg-[var(--bg-surface)] object-contain object-top opacity-90 ${
                  compact ? 'aspect-[16/10]' : 'aspect-[16/10] max-h-[420px]'
                }`}
              />
            ) : (
              <div
                className={`w-full rounded border border-[var(--border-card)] bg-[var(--bg-surface)] flex flex-col justify-between p-4 ${
                  compact ? 'aspect-[16/10]' : 'h-60'
                }`}
                style={{
                  backgroundImage:
                    'radial-gradient(rgba(30, 64, 175, 0.08) 1px, transparent 1px)',
                  backgroundSize: '14px 14px',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tabular text-[11px] font-semibold px-2 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--ink-secondary)]">
                    交互沙箱 · {allowedViewports.map((v) => (v === 'desktop' ? '1440px' : '390px')).join(' / ')}
                  </span>
                  <span className="h-2 w-2 rounded-full bg-[var(--pass-ink)]" />
                </div>
                <div className="my-auto flex flex-col items-center text-center gap-2">
                  <div className="flex items-center gap-2 opacity-40" aria-hidden="true">
                    <span className="h-8 w-20 rounded border border-[var(--accent-primary)] bg-[var(--bg-foot)]" />
                    <span className="h-8 w-14 rounded border border-[var(--accent-primary)] bg-[var(--bg-foot)]" />
                  </div>
                  <button
                    type="button"
                    onClick={() => setLaunched(true)}
                    className="pb-btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold shadow-sm cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>启动可交互活作品试玩</span>
                  </button>
                </div>
                <div className="text-[11px] text-[var(--ink-muted)] truncate text-center">
                  {subjectLabel}
                </div>
              </div>
            )}
            {posterOk && (
              <div className="absolute inset-0 flex items-center justify-center bg-[var(--accent-primary)]/20 p-4">
                <button
                  type="button"
                  onClick={() => setLaunched(true)}
                  className="pb-btn-primary inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold shadow-lg cursor-pointer"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>启动可交互活作品试玩</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="flex justify-center bg-[var(--bg-subtle)] p-2.5 sm:p-3 overflow-hidden">
            <div
              className={`bg-[var(--bg-surface)] rounded border border-[var(--border-strong)] shadow-sm overflow-hidden transition-[width] duration-200 ${
                viewport === 'mobile' ? 'w-full max-w-[390px]' : 'w-full'
              }`}
            >
              <iframe
                src={artifact.src}
                title={artifact.label}
                sandbox="allow-scripts allow-forms"
                className={`block w-full border-0 bg-[var(--bg-surface)] ${
                  compact ? 'h-[320px]' : 'h-[520px]'
                }`}
              />
            </div>
          </div>
        )}
        {artifact.caption && (
          <p className="border-t border-[var(--border-hairline)] px-3.5 py-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
            {artifact.caption}
          </p>
        )}
      </ArtifactShell>
  );
};

export const ArtifactFrame: React.FC<{
  artifact?: RunArtifact;
  subjectLabel: string;
  compact?: boolean;
  hideFootnote?: boolean;
  sync?: ArtifactSyncOptions;
}> = ({ artifact, subjectLabel, compact = false, hideFootnote = false, sync }) => {
  const kind = artifact?.type as string | undefined;
  const view = artifact;

  if (!view || !kind) {
    return <EmptyArtifact subjectLabel={subjectLabel} compact={compact} />;
  }

  switch (kind) {
    case 'image':
      return (
        <ImageArtifactView
          artifact={view as ImageArtifact}
          subjectLabel={subjectLabel}
          compact={compact}
          hideFootnote={hideFootnote}
        />
      );
    case 'image-sequence':
      return (
        <ImageSequenceView
          artifact={view as ImageSequenceArtifact}
          subjectLabel={subjectLabel}
          compact={compact}
          sync={sync}
        />
      );
    case 'video':
      return (
        <VideoArtifactView
          artifact={view as VideoArtifact}
          subjectLabel={subjectLabel}
          compact={compact}
          sync={sync}
        />
      );
    case 'code-log':
      return <CodeLogView artifact={view as CodeLogArtifact} subjectLabel={subjectLabel} compact={compact} />;
    case 'link':
      return <LinkArtifactView artifact={view as LinkArtifact} subjectLabel={subjectLabel} compact={compact} />;
    case 'live-preview':
      return (
        <LivePreviewArtifactView
          artifact={view as LivePreviewArtifact}
          subjectLabel={subjectLabel}
          compact={compact}
          hideFootnote={hideFootnote}
        />
      );
    default:
      return (
        <EmptyArtifact
          subjectLabel={subjectLabel}
          compact={compact}
          detail={view.label || '作品'}
          message="未识别的作品类型"
        />
      );
  }
};
