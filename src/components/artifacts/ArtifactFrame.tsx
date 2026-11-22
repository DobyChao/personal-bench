import React, { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, Maximize2 } from 'lucide-react';
import type {
  CodeLogArtifact,
  ImageArtifact,
  ImageSequenceArtifact,
  LinkArtifact,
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

const ZoomButton: React.FC<{ label: string; onClick: () => void }> = ({ label, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#dcdad1] bg-white px-2.5 py-1 text-xs font-medium text-[#33322e] hover:bg-[#efeee9]"
    aria-label={label}
  >
    <Maximize2 className="h-3.5 w-3.5" />
    <span>放大</span>
  </button>
);

const ImageArtifactView: React.FC<{
  artifact: ImageArtifact;
  subjectLabel: string;
  compact: boolean;
}> = ({ artifact, subjectLabel, compact }) => {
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
        actions={<ZoomButton label={`放大查看 ${subjectLabel} 作品截图`} onClick={() => setOpen(true)} />}
        footer={<ArtifactFootnote text={note} />}
      >
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex w-full cursor-zoom-in items-center justify-center border-0 bg-[#f2f1ec] p-2.5 sm:p-3"
          aria-label={`点击放大 ${artifact.label}`}
        >
          <img
            src={artifact.src}
            alt={artifact.label}
            onError={() => setLoadError(true)}
            className={`w-full rounded border border-[#dfddd4] bg-white object-contain object-top ${
              compact ? 'aspect-[16/10]' : 'aspect-[16/10] max-h-[440px]'
            }`}
          />
        </button>
        {artifact.caption && (
          <p className="border-t border-[#eae8e1] px-3.5 py-2 text-xs leading-relaxed text-[#57554e]">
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
}> = ({ artifact, subjectLabel, compact }) => {
  const frames = artifact.frames ?? [];
  const [index, setIndex] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [open, setOpen] = useState(false);
  const safeIndex = frames.length === 0 ? 0 : Math.min(index, frames.length - 1);
  const frame = frames[safeIndex];
  const note = sampleNote(artifact.hasSampleData, artifact.footnote);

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
    setLoadError(false);
    setIndex((current) => {
      const next = current + delta;
      if (next < 0) return frames.length - 1;
      if (next >= frames.length) return 0;
      return next;
    });
  };

  return (
    <>
      <ArtifactShell
        label={artifact.label}
        badge="SEQUENCE"
        actions={
          <>
            {frames.length > 1 && (
              <div className="inline-flex items-center rounded border border-[#dcdad1] bg-white">
                <button
                  type="button"
                  onClick={() => step(-1)}
                  className="cursor-pointer px-1.5 py-1 text-[#33322e] hover:bg-[#efeee9]"
                  aria-label="上一帧"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <span className="border-x border-[#eae8e1] px-1.5 font-mono-tabular text-[11px] text-[#45443f]">
                  {safeIndex + 1}/{frames.length}
                </span>
                <button
                  type="button"
                  onClick={() => step(1)}
                  className="cursor-pointer px-1.5 py-1 text-[#33322e] hover:bg-[#efeee9]"
                  aria-label="下一帧"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
            {srcOk && !loadError && (
              <ZoomButton label={`放大查看 ${subjectLabel} 的 ${frame.label}`} onClick={() => setOpen(true)} />
            )}
          </>
        }
        footer={<ArtifactFootnote text={note} />}
      >
        <div className="flex flex-wrap gap-1.5 border-b border-[#eae8e1] bg-white px-3 py-2">
          {frames.map((item, itemIndex) => {
            const selected = itemIndex === safeIndex;
            return (
              <button
                key={`${item.src}-${itemIndex}`}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  setLoadError(false);
                  setIndex(itemIndex);
                }}
                className={`max-w-full cursor-pointer rounded border px-2 py-1 text-left text-xs ${
                  selected
                    ? 'border-[#141413] bg-[#141413] text-white'
                    : 'border-[#dcdad1] bg-white text-[#33322e] hover:bg-[#f3f2ed]'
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
            className="flex w-full cursor-zoom-in items-center justify-center border-0 bg-[#f2f1ec] p-2.5 sm:p-3"
            aria-label={`点击放大 ${frame.label}`}
          >
            <img
              src={frame.src}
              alt={caption}
              onError={() => setLoadError(true)}
              className={`w-full rounded border border-[#dfddd4] bg-white object-contain object-top ${
                compact ? 'aspect-[16/10]' : 'aspect-[16/10] max-h-[440px]'
              }`}
            />
          </button>
        ) : (
          <div className={`bg-drafting-grid px-4 text-center text-xs text-[#57554e] ${compact ? 'py-7' : 'py-10'}`}>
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
}> = ({ artifact, subjectLabel, compact }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [loadError, setLoadError] = useState(false);
  const note = sampleNote(artifact.hasSampleData, artifact.footnote);
  const stamps = artifact.timestamps ?? [];
  const srcOk = isDisplayableSrc(artifact.src);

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
      <div className="bg-[#141413] p-2">
        <video
          ref={videoRef}
          controls
          playsInline
          preload="metadata"
          poster={isDisplayableSrc(artifact.poster) ? artifact.poster : undefined}
          onError={() => setLoadError(true)}
          className={`w-full bg-black ${compact ? 'max-h-[220px]' : 'max-h-[440px]'}`}
        >
          <source src={artifact.src} />
        </video>
      </div>
      {artifact.caption && (
        <p className="border-t border-[#eae8e1] px-3.5 py-2 text-xs leading-relaxed text-[#57554e]">
          {artifact.caption}
        </p>
      )}
      {stamps.length > 0 && (
        <ul className="flex flex-wrap gap-1.5 border-t border-[#eae8e1] bg-[#fbfaf7] px-3 py-2">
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
                  }}
                  className="max-w-full cursor-pointer rounded border border-[#dcdad1] bg-white px-2 py-1 text-left text-xs text-[#33322e] hover:bg-[#f3f2ed] disabled:cursor-default"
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
        <pre className="m-0 whitespace-pre-wrap break-all bg-[#141413] px-3 py-2.5 font-mono-tabular text-[12.5px] leading-relaxed text-[#f4f3ee]">
          {artifact.command}
        </pre>
      )}
      {metrics.length > 0 && (
        <dl className={`grid grid-cols-2 gap-2 bg-white p-3 ${compact ? '' : 'sm:grid-cols-3'}`}>
          {metrics.map((metric) => (
            <div
              key={metric.label}
              className="min-w-0 rounded border border-[#e5e3db] bg-[#fbfaf7] px-3 py-2"
            >
              <dt className="text-[11px] text-[#66645d]">{metric.label}</dt>
              <dd className="break-all font-mono-tabular text-sm font-semibold text-[#141413]">
                {metric.value}
                {metric.unit ? <span className="ml-1 font-medium text-[#66645d]">{metric.unit}</span> : null}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {artifact.output && (
        <pre className="m-0 max-h-72 overflow-auto whitespace-pre-wrap break-all border-t border-[#eae8e1] bg-[#fbfaf7] px-3 py-2.5 font-mono-tabular text-[12.5px] leading-relaxed text-[#24231f]">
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
          className="inline-flex max-w-full items-center gap-1.5 break-all text-sm font-medium text-[#1d4ed8] hover:underline"
        >
          <ExternalLink className="h-3.5 w-3.5 shrink-0" />
          <span>{artifact.label}</span>
        </a>
      </div>
    </ArtifactShell>
  );
};

export const ArtifactFrame: React.FC<{
  artifact?: RunArtifact;
  subjectLabel: string;
  compact?: boolean;
}> = ({ artifact, subjectLabel, compact = false }) => {
  const kind = artifact?.type as string | undefined;
  const view = artifact;

  if (!view || !kind) {
    return <EmptyArtifact subjectLabel={subjectLabel} compact={compact} />;
  }

  switch (kind) {
    case 'image':
      return <ImageArtifactView artifact={view as ImageArtifact} subjectLabel={subjectLabel} compact={compact} />;
    case 'image-sequence':
      return (
        <ImageSequenceView artifact={view as ImageSequenceArtifact} subjectLabel={subjectLabel} compact={compact} />
      );
    case 'video':
      return <VideoArtifactView artifact={view as VideoArtifact} subjectLabel={subjectLabel} compact={compact} />;
    case 'code-log':
      return <CodeLogView artifact={view as CodeLogArtifact} subjectLabel={subjectLabel} compact={compact} />;
    case 'link':
      return <LinkArtifactView artifact={view as LinkArtifact} subjectLabel={subjectLabel} compact={compact} />;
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
