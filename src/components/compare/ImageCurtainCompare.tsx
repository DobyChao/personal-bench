import React, { useRef, useState } from 'react';
import { Eye, EyeOff, MoveHorizontal } from 'lucide-react';

interface ImageCurtainCompareProps {
  leftSrc: string;
  rightSrc: string;
  leftLabel: string;
  rightLabel: string;
  leftColor: string;
  rightColor: string;
  /** 角标文字色。盲测底色会跟主题走，须由调用方传入能压住底色的颜色。 */
  labelColor?: string;
  footnote?: string;
}

/**
 * 卷帘滑块对照（Before / After Curtain Slider）。
 * 支持鼠标拖拽、移动端触摸与范围滑块键盘微调，严格零横向溢出。
 */
export const ImageCurtainCompare: React.FC<ImageCurtainCompareProps> = ({
  leftSrc,
  rightSrc,
  leftLabel,
  rightLabel,
  leftColor,
  rightColor,
  labelColor = '#ffffff',
  footnote,
}) => {
  const [position, setPosition] = useState(50);
  const [dragging, setDragging] = useState(false);
  const [showLabels, setShowLabels] = useState(true);
  const stageRef = useRef<HTMLDivElement>(null);

  const updateFromClientX = (clientX: number) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = ((clientX - rect.left) / rect.width) * 100;
    setPosition(Math.max(4, Math.min(96, Math.round(ratio * 10) / 10)));
  };

  return (
    <div className="rounded-md border border-[var(--border-card)] bg-[var(--bg-surface)] overflow-hidden min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-foot)] px-3.5 py-2 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="h-2.5 w-2.5 rounded-full shrink-0"
            style={{ backgroundColor: leftColor }}
          />
          <span className="font-semibold text-[var(--ink-primary)] truncate">{leftLabel}</span>
          <span className="text-[var(--ink-muted)]">|</span>
          <span
            className="h-2.5 w-2.5 rounded-full shrink-0"
            style={{ backgroundColor: rightColor }}
          />
          <span className="font-semibold text-[var(--ink-primary)] truncate">{rightLabel}</span>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <span className="font-mono-tabular text-[var(--ink-secondary)]">
            左 {Math.round(position)}% / 右 {Math.round(100 - position)}%
          </span>
          <button
            type="button"
            onClick={() => setShowLabels((v) => !v)}
            className="inline-flex items-center gap-1 rounded border border-[var(--border-card)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            title={showLabels ? '隐藏画面角标以无遮挡查看细节' : '显示左右作品角标'}
          >
            {showLabels ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
            <span>{showLabels ? '隐标' : '显标'}</span>
          </button>
        </div>
      </div>

      <div
        ref={stageRef}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          setDragging(true);
          updateFromClientX(e.clientX);
        }}
        onPointerMove={(e) => {
          if (!dragging) return;
          updateFromClientX(e.clientX);
        }}
        onPointerUp={() => setDragging(false)}
        onPointerCancel={() => setDragging(false)}
        className="relative aspect-[16/10] w-full max-h-[540px] select-none touch-none overflow-hidden bg-[var(--bg-foot)] cursor-ew-resize"
      >
        {/* 右侧底层完整画面 */}
        <img
          src={rightSrc}
          alt={rightLabel}
          draggable={false}
          className="absolute inset-0 h-full w-full object-contain object-top bg-[var(--bg-surface)]"
        />

        {/* 左侧按 clip-path 裁切的叠加画面 */}
        <img
          src={leftSrc}
          alt={leftLabel}
          draggable={false}
          style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
          className="absolute inset-0 h-full w-full object-contain object-top bg-[var(--bg-surface)]"
        />

        {/* 左右角标置于底角且可一键隐藏，避免遮挡网页顶部页眉与导航栏 */}
        {showLabels && (
          <>
            <span
              className="pointer-events-none absolute left-2.5 bottom-2.5 rounded px-2 py-0.5 text-[11px] font-semibold shadow-sm max-w-[44%] truncate"
              style={{ backgroundColor: leftColor, color: labelColor }}
            >
              左 · {leftLabel}
            </span>
            <span
              className="pointer-events-none absolute right-2.5 bottom-2.5 rounded px-2 py-0.5 text-[11px] font-semibold shadow-sm max-w-[44%] truncate"
              style={{ backgroundColor: rightColor, color: labelColor }}
            >
              右 · {rightLabel}
            </span>
          </>
        )}

        {/* 炭黑卷帘中轴线 */}
        <div
          aria-hidden="true"
          style={{ left: `${position}%` }}
          className="pointer-events-none absolute inset-y-0 -translate-x-1/2 flex items-center justify-center"
        >
          <div className="h-full w-[2px] bg-[var(--accent-primary)] shadow-[0_0_0_1px_rgba(255,255,255,0.75)]" />
          <div className="absolute flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-[var(--accent-primary)] text-[var(--accent-ink)] shadow-md">
            <MoveHorizontal className="h-4 w-4" />
          </div>
        </div>
      </div>

      {/* 键盘无障碍与精细微调条 */}
      <div className="flex items-center gap-3 border-t border-[var(--border-hairline)] bg-[var(--bg-rail)] px-3.5 py-2">
        <span className="text-xs text-[var(--ink-secondary)] shrink-0">拖动中轴或滑动对比</span>
        <input
          type="range"
          min={4}
          max={96}
          step={1}
          value={Math.round(position)}
          onChange={(e) => setPosition(Number(e.target.value))}
          aria-label="卷帘对比中轴位置"
          className="w-full accent-[var(--accent-primary)] cursor-pointer"
        />
        <button
          type="button"
          onClick={() => setPosition(50)}
          className="shrink-0 rounded border border-[var(--border-card)] bg-[var(--bg-surface)] px-2 py-0.5 font-mono-tabular text-[11px] text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
        >
          50%
        </button>
      </div>

      {footnote && (
        <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-rail)] px-3.5 py-2 text-xs text-[var(--draft-ink)]">
          {footnote}
        </div>
      )}
    </div>
  );
};
