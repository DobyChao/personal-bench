import React, { useEffect } from 'react';

export function isDisplayableSrc(src: string | undefined): src is string {
  if (!src) return false;
  const value = src.trim();
  if (!value) return false;
  if (/^(javascript|vbscript|data):/i.test(value)) return false;
  return true;
}

export function sampleNote(hasSampleData?: boolean, footnote?: string): string | undefined {
  const parts: string[] = [];
  if (hasSampleData) {
    parts.push('注：画面中的数字为受试时的虚构示例数据');
  }
  if (footnote?.trim()) parts.push(footnote.trim());
  return parts.length > 0 ? parts.join(' ') : undefined;
}

export const ArtifactShell: React.FC<{
  label: string;
  badge?: string;
  actions?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
}> = ({ label, badge, actions, footer, children }) => (
  <figure className="m-0 flex min-w-0 max-w-full flex-col overflow-hidden rounded-md border border-[#dcdad1] bg-white">
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-b border-[#eae8e1] bg-[#f7f6f2] px-3 py-2">
      <div className="flex min-w-0 items-center gap-2">
        <div className="flex shrink-0 items-center gap-1" aria-hidden="true">
          <span className="h-2 w-2 rounded-full bg-[#d4d1c7]" />
          <span className="h-2 w-2 rounded-full bg-[#d4d1c7]" />
          <span className="h-2 w-2 rounded-full bg-[#d4d1c7]" />
        </div>
        {badge && (
          <span className="inline-flex shrink-0 items-center rounded bg-[#e8e6de] px-1.5 py-0.5 font-mono-tabular text-[10px] font-semibold text-[#3d3c37]">
            {badge}
          </span>
        )}
        <span className="truncate text-[13px] font-semibold text-[#141413]">{label}</span>
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-1.5">{actions}</div> : null}
    </div>
    {children}
    {footer}
  </figure>
);

export const EmptyArtifact: React.FC<{
  subjectLabel: string;
  compact?: boolean;
  detail?: string;
  message?: string;
}> = ({ subjectLabel, compact = false, detail, message }) => (
  <div className="flex min-w-0 max-w-full flex-col overflow-hidden rounded-md border border-[#dcdad1] bg-white">
    <div className="flex items-center justify-between gap-2 border-b border-[#eae8e1] bg-[#f7f6f2] px-3 py-2">
      <div className="flex min-w-0 items-center gap-2">
        <span className="inline-flex items-center rounded bg-[#e8e6de] px-1.5 py-0.5 font-mono-tabular text-[10px] font-semibold text-[#3d3c37]">
          ARTIFACT
        </span>
        <span className="truncate text-xs font-semibold text-[#141413]">{subjectLabel}</span>
      </div>
      <span className="shrink-0 text-[11px] text-[#66645d]">{detail ?? '未附带作品预览'}</span>
    </div>
    <div
      className={`bg-drafting-grid flex flex-col items-center justify-center px-4 text-center ${
        compact ? 'py-7' : 'py-10'
      }`}
    >
      <div className="flex flex-col items-center gap-1.5 rounded border border-dashed border-[#c5c2b6] bg-white/90 px-5 py-4">
        <span className="text-xs font-medium text-[#57554e]">
          {message ?? '当前运行未挂载预览截图或视频'}
        </span>
      </div>
    </div>
  </div>
);

export const MediaLightbox: React.FC<{
  open: boolean;
  label: string;
  note?: string;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ open, label, note, onClose, children }) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={label}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-[2px] sm:p-6"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-6xl flex-col overflow-hidden rounded-lg border border-[#333] bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#e5e4dc] bg-[#f8f7f3] px-4 py-2.5">
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-[#141413]">{label}</div>
            {note && <div className="text-[11px] text-[#854d0e]">{note}</div>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 cursor-pointer rounded border border-[#dcdad1] bg-white px-2.5 py-1 text-xs font-medium text-[#45443f] hover:bg-[#efeee9]"
          >
            关闭
          </button>
        </div>
        <div className="flex items-center justify-center overflow-auto bg-[#1c1c1a] p-2 sm:p-4">
          {children}
        </div>
      </div>
    </div>
  );
};

export function ArtifactFootnote({ text }: { text?: string }) {
  if (!text) return null;
  return (
    <figcaption className="border-t border-[#eae8e1] bg-[#fbfaf7] px-3.5 py-2 text-xs leading-relaxed text-[#854d0e]">
      {text}
    </figcaption>
  );
}
