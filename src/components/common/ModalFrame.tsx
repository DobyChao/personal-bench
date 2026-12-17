import React, { useId } from 'react';
import { X } from 'lucide-react';
import {
  DIALOG_LIGHT_DISMISS_ATTR,
  useModalDialog,
} from '../../hooks/useModalDialog';

const MODAL_MAX_WIDTH: Record<string, string> = {
  'max-w-xl': '36rem',
  'max-w-2xl': '42rem',
  'max-w-3xl': '48rem',
  'max-w-6xl': '72rem',
};

export const ModalFrame: React.FC<{
  open: boolean;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ open, title, subtitle, maxWidthClass = 'max-w-2xl', onClose, children }) => {
  const dialogRef = useModalDialog(open, onClose);
  const titleId = useId();
  const maxWidth = MODAL_MAX_WIDTH[maxWidthClass] ?? '42rem';

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="pb-native-dialog pb-dialog-center"
      style={{ '--pb-dialog-max': maxWidth } as React.CSSProperties}
      {...DIALOG_LIGHT_DISMISS_ATTR}
    >
      {open && (
        <div className="pb-modal-card pb-card w-full max-h-[90dvh] flex flex-col overflow-hidden">
          <div
            className="px-5 py-3.5 flex items-center justify-between gap-3 shrink-0"
            style={{
              backgroundColor: 'var(--bg-rail)',
              borderBottom: '1px solid var(--border-hairline)',
            }}
          >
            <div className="min-w-0">
              <h1
                id={titleId}
                className="text-base font-bold truncate"
                style={{ color: 'var(--ink-primary)' }}
              >
                {title}
              </h1>
              {subtitle && (
                <p className="text-xs truncate mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                  {subtitle}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭弹窗"
              className="pb-btn-secondary p-1.5 cursor-pointer shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5">{children}</div>
        </div>
      )}
    </dialog>
  );
};
