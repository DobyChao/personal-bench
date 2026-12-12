import React, { useId } from 'react';
import {
  DIALOG_LIGHT_DISMISS_ATTR,
  useModalDialog,
} from '../../hooks/useModalDialog';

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
  compact?: boolean;
  actions?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
}> = ({ label, badge, compact = false, actions, footer, children }) => (
  <figure className="m-0 flex min-w-0 max-w-full flex-col overflow-hidden rounded-md border border-[var(--border-card)] bg-[var(--bg-surface)]">
    <div
      className={`flex min-w-0 items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-foot)] px-3 ${
        compact ? 'flex-nowrap py-1.5' : 'flex-wrap py-2'
      }`}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2">
        {!compact && (
          <div className="hidden sm:flex shrink-0 items-center gap-1" aria-hidden="true">
            <span className="h-2 w-2 rounded-full bg-[var(--border-strong)]" />
            <span className="h-2 w-2 rounded-full bg-[var(--border-strong)]" />
            <span className="h-2 w-2 rounded-full bg-[var(--border-strong)]" />
          </div>
        )}
        {badge && (
          <span className="inline-flex shrink-0 items-center rounded bg-[var(--pill-bg)] px-1.5 py-0.5 font-mono-tabular text-[10px] font-semibold text-[var(--ink-secondary)]">
            {badge}
          </span>
        )}
        <span className="truncate text-[12.5px] font-semibold text-[var(--ink-primary)]">{label}</span>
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
  <div className="flex min-w-0 max-w-full flex-col overflow-hidden rounded-md border border-[var(--border-card)] bg-[var(--bg-surface)]">
    <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-foot)] px-3 py-2">
      <div className="flex min-w-0 items-center gap-2">
        <span className="inline-flex items-center rounded bg-[var(--pill-bg)] px-1.5 py-0.5 font-mono-tabular text-[10px] font-semibold text-[var(--ink-secondary)]">
          ARTIFACT
        </span>
        <span className="truncate text-xs font-semibold text-[var(--ink-primary)]">{subjectLabel}</span>
      </div>
      <span className="shrink-0 text-[11px] text-[var(--ink-muted)]">{detail ?? '未附带作品预览'}</span>
    </div>
    <div
      className={`bg-drafting-grid flex flex-col items-center justify-center px-4 text-center ${
        compact ? 'py-7' : 'py-10'
      }`}
    >
      <div className="flex flex-col items-center gap-1.5 rounded border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)]/90 px-5 py-4">
        <span className="text-xs font-medium text-[var(--ink-secondary)]">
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
  const dialogRef = useModalDialog(open, onClose);
  const titleId = useId();

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="pb-native-dialog pb-dialog-lightbox"
      {...DIALOG_LIGHT_DISMISS_ATTR}
    >
      {open && (
        <div className="flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl">
          <div className="flex items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[var(--code-bg)] px-4 py-2.5">
            <div className="min-w-0">
              <h1 id={titleId} className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                {label}
              </h1>
              {note && <div className="text-[11px] text-[var(--draft-ink)]">{note}</div>}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="shrink-0 cursor-pointer rounded border border-[var(--border-card)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]"
            >
              关闭
            </button>
          </div>
          <div className="flex items-center justify-center overflow-auto bg-[var(--media-well)] p-2 sm:p-4">
            {children}
          </div>
        </div>
      )}
    </dialog>
  );
};

export function ArtifactFootnote({ text }: { text?: string }) {
  if (!text) return null;
  return (
    <figcaption className="border-t border-[var(--border-hairline)] bg-[var(--bg-rail)] px-3.5 py-2 text-xs leading-relaxed text-[var(--draft-ink)]">
      {text}
    </figcaption>
  );
}
