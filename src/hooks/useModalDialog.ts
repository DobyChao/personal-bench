import { useEffect, useRef } from 'react';

/**
 * 同步 React 的 open 状态与原生 <dialog> 的 showModal()/close() 生命周期：
 * - 获得浏览器原生顶层、背景 inert、焦点锁定、Esc 关闭与关闭后焦点回退
 * - 配合 closedby="any" 实现点外轻关闭；对尚未实现 closedBy 的 Safari 提供
 *   pointerdown + pointerup 都在弹窗矩形外才关闭的回退（不误伤框内拖选文字）
 */
export function useModalDialog(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDialogElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;

    const handleClose = () => {
      onCloseRef.current();
    };
    dialog.addEventListener('close', handleClose);

    // 仅在浏览器未实现 closedby 属性时挂 Safari 轻关闭回退
    let removeBackdropFallback: (() => void) | undefined;
    if (
      typeof HTMLDialogElement !== 'undefined' &&
      !('closedBy' in HTMLDialogElement.prototype)
    ) {
      const isOutside = (e: PointerEvent) => {
        const rect = dialog.getBoundingClientRect();
        return (
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom
        );
      };

      let pressedOutside = false;
      const onPointerDown = (e: PointerEvent) => {
        pressedOutside = isOutside(e);
      };
      const onPointerUp = (e: PointerEvent) => {
        if (pressedOutside && isOutside(e) && dialog.open) {
          dialog.close();
        }
        pressedOutside = false;
      };

      dialog.addEventListener('pointerdown', onPointerDown);
      dialog.addEventListener('pointerup', onPointerUp);
      removeBackdropFallback = () => {
        dialog.removeEventListener('pointerdown', onPointerDown);
        dialog.removeEventListener('pointerup', onPointerUp);
      };
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      removeBackdropFallback?.();
    };
  }, []);

  return ref;
}

/** 透传尚未进入 React 类型定义的原生 closedby="any" 属性 */
export const DIALOG_LIGHT_DISMISS_ATTR = {
  closedby: 'any',
} as Record<string, string>;
