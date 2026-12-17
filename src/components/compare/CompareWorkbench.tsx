import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Columns,
  ExternalLink,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Layers,
  Link2,
  MoveHorizontal,
  PlayCircle,
  Shuffle,
  Sparkles,
  SplitSquareHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import {
  formatRunCompactLabel,
  getRunIdentity,
  getSubjectSwatch,
  getZeroOrFailReason,
} from '../../config/palette';
import { getRunScore } from '../../data/selectors';
import type {
  EvalRun,
  ImageArtifact,
  Release,
  RunArtifact,
  ScoringSet,
  Topic,
  TopicTrack,
} from '../../types/content';
import { RunArtifactRegion } from '../../extensions/topicSlots';
import type { ArtifactSyncOptions } from '../artifacts/ArtifactFrame';
import { RuntimeMetadataGrid, StatusBadge } from '../common/Badges';
import { ImageCurtainCompare } from './ImageCurtainCompare';

interface CompareWorkbenchProps {
  topic: Topic;
  track: TopicTrack;
  release: Release;
  activeSet: ScoringSet | undefined;
  runA: EvalRun;
  runB: EvalRun;
  onChangePair: (nextA: string, nextB: string) => void;
  onInspectRun: (run: EvalRun) => void;
  onCloseInline?: () => void;
  standalone?: boolean;
  initialBlind?: boolean;
  initialViewMode?: 'side-by-side' | 'curtain' | 'live';
}

type BlindChoice = 'left' | 'right' | 'tie';
type ViewMode = 'side-by-side' | 'curtain' | 'live';

interface BlindStats {
  total: number;
  aligned: number;
  diverged: number;
}

const BLIND_STATS_KEY = 'personal-bench:blind-stats:v1';

function readBlindStats(): BlindStats {
  try {
    const raw = window.localStorage.getItem(BLIND_STATS_KEY);
    if (!raw) return { total: 0, aligned: 0, diverged: 0 };
    const parsed = JSON.parse(raw) as Partial<BlindStats>;
    return {
      total: Number(parsed.total) || 0,
      aligned: Number(parsed.aligned) || 0,
      diverged: Number(parsed.diverged) || 0,
    };
  } catch {
    return { total: 0, aligned: 0, diverged: 0 };
  }
}

function writeBlindStats(stats: BlindStats): void {
  try {
    window.localStorage.setItem(BLIND_STATS_KEY, JSON.stringify(stats));
  } catch {
    // 忽略无痕模式等存储异常
  }
}

function findImageArtifact(run: EvalRun): ImageArtifact | undefined {
  return run.artifacts.find((item): item is ImageArtifact => item.type === 'image');
}

function hasArtifactType(run: EvalRun, type: RunArtifact['type']): boolean {
  return run.artifacts.some((item) => item.type === type);
}

export const CompareWorkbench: React.FC<CompareWorkbenchProps> = ({
  topic,
  track,
  release,
  activeSet,
  runA,
  runB,
  onChangePair,
  onInspectRun,
  onCloseInline,
  standalone = false,
  initialBlind = false,
  initialViewMode = 'side-by-side',
}) => {
  const [mobileMode, setMobileMode] = useState<'stacked' | 'switch'>('stacked');
  const [activeSide, setActiveSide] = useState<'a' | 'b'>('a');
  const [viewMode, setViewMode] = useState<ViewMode>(initialViewMode);

  // 盲测竞技场状态
  const [blindMode, setBlindMode] = useState(initialBlind);
  const [blindSwapped, setBlindSwapped] = useState(() =>
    initialBlind ? Math.random() >= 0.5 : false
  );
  const [blindChoice, setBlindChoice] = useState<BlindChoice | null>(null);
  const [blindStats, setBlindStats] = useState<BlindStats>(() => readBlindStats());

  // 多帧序列 / 视频同步控制
  const [syncMedia, setSyncMedia] = useState(true);
  const [syncSeqIndex, setSyncSeqIndex] = useState(0);
  const [syncVideoSignal, setSyncVideoSignal] = useState<{
    action: 'play' | 'pause' | 'seek';
    time: number;
    seq: number;
  } | null>(null);

  const imgA = useMemo(() => findImageArtifact(runA), [runA]);
  const imgB = useMemo(() => findImageArtifact(runB), [runB]);
  const canCurtain = Boolean(imgA && imgB);
  const canLive = useMemo(
    () => hasArtifactType(runA, 'live-preview') && hasArtifactType(runB, 'live-preview'),
    [runA, runB]
  );
  const canSyncMedia = useMemo(
    () =>
      (hasArtifactType(runA, 'image-sequence') && hasArtifactType(runB, 'image-sequence')) ||
      (hasArtifactType(runA, 'video') && hasArtifactType(runB, 'video')),
    [runA, runB]
  );

  useEffect(() => {
    setBlindChoice(null);
    setSyncSeqIndex(0);
    setSyncVideoSignal(null);
    if (viewMode === 'curtain' && !canCurtain) {
      setViewMode('side-by-side');
    } else if (viewMode === 'live' && !canLive) {
      setViewMode('side-by-side');
    }
  }, [runA.id, runB.id, canCurtain, canLive, viewMode]);

  // 盲测未揭晓时按随机顺序呈现左右候选；否则按常规 A/B
  const isMasked = blindMode && blindChoice === null;
  const leftRun = blindMode && blindSwapped ? runB : runA;
  const rightRun = blindMode && blindSwapped ? runA : runB;

  const swatchLeft = getSubjectSwatch(leftRun.id);
  const swatchRight = getSubjectSwatch(rightRun.id);
  const idLeft = getRunIdentity(leftRun);
  const idRight = getRunIdentity(rightRun);
  const scoreLeft = getRunScore(leftRun, activeSet?.id);
  const scoreRight = getRunScore(rightRun, activeSet?.id);

  const swatchA = getSubjectSwatch(runA.id);
  const swatchB = getSubjectSwatch(runB.id);
  const idA = getRunIdentity(runA);
  const idB = getRunIdentity(runB);
  const scoreA = getRunScore(runA, activeSet?.id);
  const scoreB = getRunScore(runB, activeSet?.id);
  const dimensions = scoreA?.dimensions ?? scoreB?.dimensions ?? [];

  const totalDiff =
    typeof scoreA?.total === 'number' && typeof scoreB?.total === 'number'
      ? scoreA.total - scoreB.total
      : null;

  const formatDelta = (diff: number | null) => {
    if (diff === null) return '—';
    if (diff === 0) return '持平 0';
    return diff > 0 ? `A +${diff}` : `B +${Math.abs(diff)}`;
  };

  const startBlindMode = () => {
    setBlindMode(true);
    setBlindSwapped(Math.random() >= 0.5);
    setBlindChoice(null);
  };

  const exitBlindMode = () => {
    setBlindMode(false);
    setBlindSwapped(false);
    setBlindChoice(null);
  };

  const reshuffleBlind = () => {
    setBlindSwapped((prev) => !prev);
    setBlindChoice(null);
  };

  const handleBlindVote = (choice: BlindChoice) => {
    setBlindChoice(choice);
    const lScore = scoreLeft?.total;
    const rScore = scoreRight?.total;
    let aligned = false;
    let diverged = false;
    if (typeof lScore === 'number' && typeof rScore === 'number' && lScore !== rScore) {
      const judgePrefers: BlindChoice = lScore > rScore ? 'left' : 'right';
      if (choice === judgePrefers) aligned = true;
      else if (choice !== 'tie') diverged = true;
    }
    const nextStats: BlindStats = {
      total: blindStats.total + 1,
      aligned: blindStats.aligned + (aligned ? 1 : 0),
      diverged: blindStats.diverged + (diverged ? 1 : 0),
    };
    setBlindStats(nextStats);
    writeBlindStats(nextStats);
  };

  const clearBlindStats = () => {
    const empty = { total: 0, aligned: 0, diverged: 0 };
    setBlindStats(empty);
    writeBlindStats(empty);
  };

  const syncOptions: ArtifactSyncOptions | undefined = useMemo(() => {
    if (!canSyncMedia || !syncMedia) return undefined;
    return {
      sequenceIndex: syncSeqIndex,
      onSequenceIndexChange: (nextIdx) => setSyncSeqIndex(nextIdx),
      videoSync: syncVideoSignal ?? undefined,
      onVideoSync: (action, time) =>
        setSyncVideoSignal((prev) => ({ action, time, seq: (prev?.seq ?? 0) + 1 })),
    };
  }, [canSyncMedia, syncMedia, syncSeqIndex, syncVideoSignal]);

  const preferredArtifactType: RunArtifact['type'] | undefined =
    viewMode === 'live' ? 'live-preview' : viewMode === 'side-by-side' ? 'image' : undefined;

  const renderWorkCard = (
    slot: 'left' | 'right',
    run: EvalRun,
    total?: number,
    compact = false
  ) => {
    const swatch = slot === 'left' ? swatchLeft : swatchRight;
    const identity = slot === 'left' ? idLeft : idRight;
    const scoreObj = slot === 'left' ? scoreLeft : scoreRight;
    const sideBadge = blindMode
      ? slot === 'left'
        ? '盲测候选 · 左'
        : '盲测候选 · 右'
      : slot === 'left'
        ? '作品 A'
        : '作品 B';
    const topColor = isMasked ? 'var(--ink-primary)' : swatch.solid;
    const subjectLabel = isMasked
      ? sideBadge
      : `${identity.primaryTitle} (${identity.comboCode})`;

    return (
      <div
        className="rounded-md border p-4 space-y-3 min-w-0 flex flex-col justify-start"
        style={{
          borderColor: 'var(--border-card)',
          backgroundColor: 'var(--bg-rail)',
          borderTopWidth: '3px',
          borderTopColor: topColor,
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className="rounded px-2 py-0.5 font-mono-tabular text-xs font-bold"
                style={{ backgroundColor: topColor, color: 'var(--accent-ink)' }}
              >
                {sideBadge}
              </span>
              {!isMasked && <StatusBadge status={run.p0} />}
            </div>

            {isMasked ? (
              <div
                className="text-[15px] font-bold"
                style={{ color: 'var(--ink-primary)' }}
              >
                身份已隐藏（先看作品再投票揭晓）
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onInspectRun(run)}
                className="inline-flex items-center gap-1.5 text-left font-bold text-[15.5px] cursor-pointer break-words transition-colors"
                style={{ color: 'var(--ink-primary)' }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.color = 'var(--dot-local)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.color = 'var(--ink-primary)';
                }}
              >
                <span>
                  {identity.primaryTitle} · {identity.harnessLabel}
                </span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-70" />
              </button>
            )}
          </div>

          <div className="font-mono-tabular text-right shrink-0">
            {isMasked ? (
              <span
                className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  color: 'var(--ink-secondary)',
                }}
              >
                <EyeOff className="h-3.5 w-3.5" />
                盲测
              </span>
            ) : typeof total === 'number' ? (
              <>
                <span
                  className="text-[22px] font-bold"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  {total}
                </span>
                <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                  /100
                </span>
              </>
            ) : (
              <span
                className="font-sans text-xs"
                style={{ color: 'var(--ink-muted)' }}
              >
                未出结果
              </span>
            )}
          </div>
        </div>

        {!isMasked && getZeroOrFailReason(run, scoreObj) && (
          <div
            className="rounded border px-3 py-1.5 text-xs"
            style={{
              borderColor: 'var(--fail-border)',
              backgroundColor: 'var(--fail-bg)',
              color: 'var(--fail-ink)',
            }}
          >
            原因：{getZeroOrFailReason(run, scoreObj)}
          </div>
        )}

        <RunArtifactRegion
          topicId={topic.id}
          track={track}
          run={run}
          subjectLabel={subjectLabel}
          compact={compact}
          hideFootnote
          scope="primary"
          preferredType={preferredArtifactType}
          sync={syncOptions}
        />
      </div>
    );
  };

  const renderBlindRevealBanner = () => {
    if (!blindMode || !blindChoice) return null;
    const lTotal = scoreLeft?.total;
    const rTotal = scoreRight?.total;
    const judgeHigher =
      typeof lTotal === 'number' && typeof rTotal === 'number' && lTotal !== rTotal
        ? lTotal > rTotal
          ? 'left'
          : 'right'
        : null;
    const hasContrast =
      judgeHigher !== null && blindChoice !== 'tie' && blindChoice !== judgeHigher;
    const diffPoints =
      typeof lTotal === 'number' && typeof rTotal === 'number'
        ? Math.abs(lTotal - rTotal)
        : null;

    const choiceLabel =
      blindChoice === 'left'
        ? `你更偏好左侧（${idLeft.primaryTitle} · ${idLeft.harnessLabel}）`
        : blindChoice === 'right'
          ? `你更偏好右侧（${idRight.primaryTitle} · ${idRight.harnessLabel}）`
          : '你认为两份作品难分高下';

    return (
      <div
        role="status"
        className="rounded-md border p-4 space-y-2.5"
        style={{
          borderColor: hasContrast ? 'var(--draft-border)' : 'var(--pass-border)',
          backgroundColor: hasContrast ? 'var(--draft-bg)' : 'var(--pass-bg)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            className="flex items-center gap-2 font-bold text-[15px]"
            style={{ color: 'var(--ink-primary)' }}
          >
            <Sparkles
              className="h-4 w-4 shrink-0"
              style={{ color: 'var(--dot-primary)' }}
            />
            <span>盲测已揭晓：{choiceLabel}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={reshuffleBlind}
              className="pb-btn-secondary inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold cursor-pointer"
            >
              <Shuffle className="h-3.5 w-3.5" />
              重新洗牌盲测
            </button>
            <button
              type="button"
              onClick={exitBlindMode}
              className="pb-btn-primary inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold cursor-pointer"
            >
              回到常规对照
            </button>
          </div>
        </div>

        <p
          className="text-sm leading-relaxed"
          style={{ color: 'var(--ink-secondary)' }}
        >
          左侧实为{' '}
          <strong style={{ color: 'var(--ink-primary)' }}>
            {formatRunCompactLabel(leftRun)}
          </strong>
          （{typeof lTotal === 'number' ? `${lTotal}/100` : '未出结果'}），右侧实为{' '}
          <strong style={{ color: 'var(--ink-primary)' }}>
            {formatRunCompactLabel(rightRun)}
          </strong>
          （{typeof rTotal === 'number' ? `${rTotal}/100` : '未出结果'}）。
          {hasContrast && activeSet && diffPoints !== null ? (
            <span className="font-semibold" style={{ color: 'var(--draft-ink)' }}>
              {' '}
              有意思的反差：当前评委（{activeSet.judge}）给了另一侧高出 {diffPoints} 分——下方可展开分项评语看分歧在哪。
            </span>
          ) : judgeHigher && blindChoice === judgeHigher && activeSet ? (
            <span style={{ color: 'var(--pass-ink)' }}>
              {' '}
              你的直觉与当前评委（{activeSet.judge}）的高分判断一致。
            </span>
          ) : null}
        </p>

        {blindStats.total > 0 && (
          <div
            className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs"
            style={{
              borderTop: '1px solid var(--border-hairline)',
              color: 'var(--ink-secondary)',
            }}
          >
            <span className="font-mono-tabular">
              本机盲测小记：累计 {blindStats.total} 次 · 与评委一致 {blindStats.aligned} 次 · 审美反差 {blindStats.diverged} 次
            </span>
            <button
              type="button"
              onClick={clearBlindStats}
              className="inline-flex items-center gap-1 cursor-pointer transition-colors"
              style={{ color: 'var(--ink-secondary)' }}
              onMouseEnter={(e) => {
                e.currentTarget.style.color = 'var(--fail-ink)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = 'var(--ink-secondary)';
              }}
            >
              <Trash2 className="h-3 w-3" />
              清空记录
            </button>
          </div>
        )}
      </div>
    );
  };

  const leftImg = findImageArtifact(leftRun);
  const rightImg = findImageArtifact(rightRun);

  return (
    <section
      id="comparison-workbench"
      aria-label="同课题两份作品对照工作台"
      className="rounded-lg overflow-hidden min-w-0"
      style={{
        border: '2px solid var(--accent-primary)',
        backgroundColor: 'var(--bg-surface)',
        boxShadow: 'var(--card-shadow)',
      }}
    >
      {/* Workbench Header */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
        style={{
          backgroundColor: 'var(--accent-primary)',
          color: 'var(--accent-ink)',
        }}
      >
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="text-base font-bold tracking-tight">
            {topic.id}-{track.id} 作品对照
          </span>
          {blindMode && (
            <span
              className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-bold"
              style={{
                backgroundColor: 'var(--cover-accent)',
                color: 'var(--ink-primary)',
              }}
            >
              <EyeOff className="h-3.5 w-3.5" />
              盲测竞技场
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={blindMode ? exitBlindMode : startBlindMode}
            className="inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-[13px] font-semibold cursor-pointer transition-colors"
            style={
              blindMode
                ? {
                    backgroundColor: 'var(--cover-accent)',
                    color: 'var(--ink-primary)',
                  }
                : {
                    backgroundColor: 'color-mix(in srgb, var(--accent-ink) 15%, transparent)',
                    color: 'var(--accent-ink)',
                  }
            }
          >
            {blindMode ? (
              <>
                <Eye className="h-4 w-4" />
                <span>退出盲测</span>
              </>
            ) : (
              <>
                <EyeOff className="h-4 w-4" />
                <span>盲测模式</span>
              </>
            )}
          </button>

          {onCloseInline && (
            <button
              type="button"
              onClick={onCloseInline}
              className="inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-[13px] font-medium cursor-pointer transition-colors"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--accent-ink) 15%, transparent)',
                color: 'var(--accent-ink)',
              }}
            >
              <X className="h-4 w-4" />
              收起对照
            </button>
          )}
        </div>
      </div>

      <div className="p-5 sm:p-6 space-y-6 min-w-0">
        {/* Run Selector Controls (hidden during active unrevealed blind test) */}
        {isMasked ? (
          <div
            className="rounded-md border px-4 py-3 flex flex-wrap items-center justify-between gap-3"
            style={{
              borderColor: 'var(--border-hairline)',
              backgroundColor: 'var(--bg-rail)',
            }}
          >
            <div className="text-sm" style={{ color: 'var(--ink-secondary)' }}>
              <strong style={{ color: 'var(--ink-primary)' }}>盲测进行中：</strong>
              已随机洗牌左右顺序并隐藏组合名称、总分与评语。先凭直觉体验两份作品，再在下方投票翻牌。
            </div>
            <button
              type="button"
              onClick={reshuffleBlind}
              className="pb-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer shrink-0"
            >
              <Shuffle className="h-3.5 w-3.5" />
              重新洗牌
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-3 items-end">
            <label className="block space-y-1.5 min-w-0">
              <span
                className="text-[13px] font-semibold flex items-center gap-1.5"
                style={{ color: 'var(--ink-secondary)' }}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: swatchA.solid }}
                />
                作品 A
              </span>
              <select
                value={runA.id}
                onChange={(e) => onChangePair(e.target.value, runB.id)}
                aria-label="选择作品 A"
                className="h-10.5 w-full min-w-0 truncate rounded-md border px-3 text-sm font-medium"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--ink-primary)',
                }}
              >
                {release.runs.map((r) => {
                  const sc = getRunScore(r, activeSet?.id);
                  return (
                    <option key={r.id} value={r.id} disabled={r.id === runB.id}>
                      {formatRunCompactLabel(r)} — {sc?.total ?? '—'}分
                    </option>
                  );
                })}
              </select>
            </label>

            <button
              type="button"
              onClick={() => onChangePair(runB.id, runA.id)}
              className="pb-btn-secondary h-10.5 inline-flex items-center justify-center gap-1.5 px-3.5 text-[13.5px] font-semibold cursor-pointer md:self-end"
              title="交换作品 A 与作品 B"
            >
              <ArrowLeftRight className="h-4 w-4" />
              <span className="md:hidden">互换 A / B</span>
            </button>

            <label className="block space-y-1.5 min-w-0">
              <span
                className="text-[13px] font-semibold flex items-center gap-1.5"
                style={{ color: 'var(--ink-secondary)' }}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: swatchB.solid }}
                />
                作品 B
              </span>
              <select
                value={runB.id}
                onChange={(e) => onChangePair(runA.id, e.target.value)}
                aria-label="选择作品 B"
                className="h-10.5 w-full min-w-0 truncate rounded-md border px-3 text-sm font-medium"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--ink-primary)',
                }}
              >
                {release.runs.map((r) => {
                  const sc = getRunScore(r, activeSet?.id);
                  return (
                    <option key={r.id} value={r.id} disabled={r.id === runA.id}>
                      {formatRunCompactLabel(r)} — {sc?.total ?? '—'}分
                    </option>
                  );
                })}
              </select>
            </label>
          </div>
        )}

        {/* Blind reveal summary */}
        {renderBlindRevealBanner()}

        {/* 1. Artwork Comparison Toolbar & Stage */}
        <div className="space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <h3
              className="text-base font-bold"
              style={{ color: 'var(--ink-primary)' }}
            >
              交付作品画面
            </h3>

            <div className="flex flex-wrap items-center gap-2">
              {/* View mode switcher: Side-by-side / Curtain Slider / Live Preview */}
              {(canCurtain || canLive) && (
                <div
                  role="group"
                  aria-label="作品对照呈现模式"
                  className="inline-flex flex-wrap rounded-md border p-0.5 text-xs"
                  style={{
                    borderColor: 'var(--border-card)',
                    backgroundColor: 'var(--bg-subtle)',
                  }}
                >
                  <button
                    type="button"
                    aria-pressed={viewMode === 'side-by-side'}
                    onClick={() => setViewMode('side-by-side')}
                    className="inline-flex items-center gap-1 rounded px-2.5 py-1.5 font-semibold cursor-pointer transition-colors"
                    style={
                      viewMode === 'side-by-side'
                        ? {
                            backgroundColor: 'var(--bg-surface)',
                            color: 'var(--ink-primary)',
                          }
                        : { color: 'var(--ink-secondary)' }
                    }
                  >
                    {canLive ? <ImageIcon className="h-3.5 w-3.5" /> : <Columns className="h-3.5 w-3.5" />}
                    <span>{canLive ? '实机截图' : '并排对照'}</span>
                  </button>

                  {canCurtain && (
                    <button
                      type="button"
                      aria-pressed={viewMode === 'curtain'}
                      onClick={() => setViewMode('curtain')}
                      className="inline-flex items-center gap-1 rounded px-2.5 py-1.5 font-semibold cursor-pointer transition-colors"
                      style={
                        viewMode === 'curtain'
                          ? {
                              backgroundColor: 'var(--bg-surface)',
                              color: 'var(--ink-primary)',
                            }
                          : { color: 'var(--ink-secondary)' }
                      }
                    >
                      <MoveHorizontal className="h-3.5 w-3.5" />
                      <span>卷帘滑块</span>
                    </button>
                  )}

                  {canLive && (
                    <button
                      type="button"
                      aria-pressed={viewMode === 'live'}
                      onClick={() => setViewMode('live')}
                      className="inline-flex items-center gap-1 rounded px-2.5 py-1.5 font-semibold cursor-pointer transition-colors"
                      style={
                        viewMode === 'live'
                          ? {
                              backgroundColor: 'var(--accent-primary)',
                              color: 'var(--accent-ink)',
                            }
                          : { color: 'var(--ink-secondary)' }
                      }
                    >
                      <PlayCircle className="h-3.5 w-3.5" />
                      <span>交互活作品</span>
                    </button>
                  )}
                </div>
              )}

              {/* Media sync toggle when sequence or video exists */}
              {canSyncMedia && viewMode === 'side-by-side' && (
                <button
                  type="button"
                  aria-pressed={syncMedia}
                  onClick={() => setSyncMedia((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-semibold cursor-pointer transition-colors"
                  style={
                    syncMedia
                      ? {
                          borderColor: 'var(--accent-primary)',
                          backgroundColor: 'var(--accent-primary)',
                          color: 'var(--accent-ink)',
                        }
                      : {
                          borderColor: 'var(--border-card)',
                          backgroundColor: 'var(--bg-surface)',
                          color: 'var(--ink-secondary)',
                        }
                  }
                >
                  <Link2 className="h-3.5 w-3.5" />
                  <span>{syncMedia ? '已开启同步锁' : '同步锁已关'}</span>
                </button>
              )}

              {/* Mobile layout mode (only when not in curtain mode) */}
              {viewMode !== 'curtain' && (
                <div
                  className="md:hidden inline-flex rounded-md border p-0.5 text-xs"
                  style={{
                    borderColor: 'var(--border-card)',
                    backgroundColor: 'var(--bg-subtle)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setMobileMode('stacked')}
                    className="inline-flex items-center gap-1 rounded px-2.5 py-1.5 font-semibold cursor-pointer transition-colors"
                    style={
                      mobileMode === 'stacked'
                        ? {
                            backgroundColor: 'var(--bg-surface)',
                            color: 'var(--ink-primary)',
                          }
                        : { color: 'var(--ink-secondary)' }
                    }
                  >
                    <Layers className="h-3.5 w-3.5" />
                    上下同屏
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileMode('switch')}
                    className="inline-flex items-center gap-1 rounded px-2.5 py-1.5 font-semibold cursor-pointer transition-colors"
                    style={
                      mobileMode === 'switch'
                        ? {
                            backgroundColor: 'var(--bg-surface)',
                            color: 'var(--ink-primary)',
                          }
                        : { color: 'var(--ink-secondary)' }
                    }
                  >
                    <SplitSquareHorizontal className="h-3.5 w-3.5" />
                    原位速切
                  </button>
                </div>
              )}
            </div>
          </div>

          {viewMode === 'curtain' && leftImg && rightImg ? (
            <ImageCurtainCompare
              leftSrc={leftImg.src}
              rightSrc={rightImg.src}
              leftLabel={
                isMasked
                  ? '盲测候选 左'
                  : `${idLeft.primaryTitle} · ${idLeft.harnessLabel}`
              }
              rightLabel={
                isMasked
                  ? '盲测候选 右'
                  : `${idRight.primaryTitle} · ${idRight.harnessLabel}`
              }
              leftColor={isMasked ? 'var(--ink-primary)' : swatchLeft.solid}
              rightColor={isMasked ? 'var(--ink-secondary)' : swatchRight.solid}
              labelColor={isMasked ? 'var(--accent-ink)' : '#ffffff'}
              footnote={
                leftImg.hasSampleData || rightImg.hasSampleData
                  ? '注：截图内数字为受试时的虚构示例数据'
                  : undefined
              }
            />
          ) : (
            <>
              <div className="hidden md:grid md:grid-cols-2 md:gap-5">
                {renderWorkCard('left', leftRun, scoreLeft?.total)}
                {renderWorkCard('right', rightRun, scoreRight?.total)}
              </div>

              <div className="md:hidden space-y-3.5">
                {mobileMode === 'stacked' ? (
                  <div className="space-y-3.5">
                    {renderWorkCard('left', leftRun, scoreLeft?.total, true)}
                    {renderWorkCard('right', rightRun, scoreRight?.total, true)}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div
                      role="group"
                      aria-label="原位切换两份作品"
                      className="grid grid-cols-2 gap-1.5 rounded-md border p-1"
                      style={{
                        borderColor: 'var(--border-card)',
                        backgroundColor: 'var(--bg-subtle)',
                      }}
                    >
                      <button
                        type="button"
                        aria-pressed={activeSide === 'a'}
                        onClick={() => setActiveSide('a')}
                        className="rounded py-2 px-2 text-[13px] font-semibold truncate cursor-pointer transition-colors"
                        style={
                          activeSide === 'a'
                            ? {
                                backgroundColor: 'var(--bg-surface)',
                                color: 'var(--ink-primary)',
                              }
                            : { color: 'var(--ink-secondary)' }
                        }
                      >
                        {isMasked
                          ? '盲测候选 · 左'
                          : `A · ${idLeft.comboCode} (${scoreLeft?.total ?? '—'})`}
                      </button>
                      <button
                        type="button"
                        aria-pressed={activeSide === 'b'}
                        onClick={() => setActiveSide('b')}
                        className="rounded py-2 px-2 text-[13px] font-semibold truncate cursor-pointer transition-colors"
                        style={
                          activeSide === 'b'
                            ? {
                                backgroundColor: 'var(--bg-surface)',
                                color: 'var(--ink-primary)',
                              }
                            : { color: 'var(--ink-secondary)' }
                        }
                      >
                        {isMasked
                          ? '盲测候选 · 右'
                          : `B · ${idRight.comboCode} (${scoreRight?.total ?? '—'})`}
                      </button>
                    </div>

                    {activeSide === 'a'
                      ? renderWorkCard('left', leftRun, scoreLeft?.total, true)
                      : renderWorkCard('right', rightRun, scoreRight?.total, true)}
                  </div>
                )}
              </div>

              {(leftRun.artifacts.some((a) => a.hasSampleData) ||
                rightRun.artifacts.some((a) => a.hasSampleData)) && (
                <div
                  className="rounded border px-3.5 py-2 text-xs"
                  style={{
                    borderColor: 'var(--draft-border)',
                    backgroundColor: 'var(--draft-bg)',
                    color: 'var(--draft-ink)',
                  }}
                >
                  注：截图或沙箱内展示的数字为受试时的虚构示例数据
                </div>
              )}
            </>
          )}

          {/* Blind Voting Bar */}
          {isMasked && (
            <div
              className="rounded-md p-4 space-y-3"
              style={{
                border: '2px solid var(--accent-primary)',
                backgroundColor: 'var(--bg-rail)',
              }}
            >
              <div
                className="text-center text-sm font-bold"
                style={{ color: 'var(--ink-primary)' }}
              >
                不看模型与分数，你更偏好哪一份交付作品？
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleBlindVote('left')}
                  className="pb-btn-primary rounded-md px-4 py-2.5 text-sm font-semibold cursor-pointer"
                >
                  更喜欢左侧作品
                </button>
                <button
                  type="button"
                  onClick={() => handleBlindVote('tie')}
                  className="pb-btn-secondary rounded-md px-4 py-2.5 text-sm font-semibold cursor-pointer"
                >
                  难分高下 · 直接揭晓
                </button>
                <button
                  type="button"
                  onClick={() => handleBlindVote('right')}
                  className="pb-btn-primary rounded-md px-4 py-2.5 text-sm font-semibold cursor-pointer"
                >
                  更喜欢右侧作品
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 2. Dimension Scores & Delta Bars (masked until revealed in blind mode) */}
        {!isMasked && activeSet && dimensions.length > 0 && (
          <div className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3
                className="text-base font-bold"
                style={{ color: 'var(--ink-primary)' }}
              >
                分项得分与差值（{activeSet.judge}）
              </h3>
              {totalDiff !== null && (
                <span
                  className="font-mono-tabular text-sm font-semibold"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  总分差：{formatDelta(totalDiff)}
                </span>
              )}
            </div>

            <div
              className="rounded-md border overflow-hidden"
              style={{ borderColor: 'var(--border-card)' }}
            >
              {dimensions.map((dim, dimIdx) => {
                const dimA = scoreA?.dimensions.find((d) => d.id === dim.id);
                const dimB = scoreB?.dimensions.find((d) => d.id === dim.id);
                const valA = dimA?.score ?? null;
                const valB = dimB?.score ?? null;
                const pctA =
                  valA !== null && dim.max > 0 ? Math.round((valA / dim.max) * 100) : 0;
                const pctB =
                  valB !== null && dim.max > 0 ? Math.round((valB / dim.max) * 100) : 0;
                const diff =
                  valA !== null && valB !== null ? valA - valB : null;

                return (
                  <div
                    key={dim.id}
                    className="p-4 space-y-2.5"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderTop:
                        dimIdx === 0 ? 'none' : '1px solid var(--border-hairline)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="text-[14.5px] font-bold"
                        style={{ color: 'var(--ink-primary)' }}
                      >
                        {dim.label}{' '}
                        <span
                          className="font-mono-tabular font-normal"
                          style={{ color: 'var(--ink-muted)' }}
                        >
                          (/{dim.max})
                        </span>
                      </span>

                      <span
                        className="rounded border px-2.5 py-0.5 font-mono-tabular text-xs font-semibold shrink-0"
                        style={{
                          backgroundColor: 'var(--bg-subtle)',
                          borderColor: 'var(--border-hairline)',
                          color: 'var(--ink-secondary)',
                        }}
                      >
                        {formatDelta(diff)}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex items-baseline justify-between font-mono-tabular text-sm gap-1">
                          <span
                            className="text-xs truncate"
                            style={{ color: 'var(--ink-muted)' }}
                          >
                            A · {idA.primaryTitle}
                          </span>
                          <span
                            className="font-bold shrink-0"
                            style={{ color: 'var(--ink-primary)' }}
                          >
                            {valA ?? '—'}/{dim.max}
                          </span>
                        </div>
                        <div
                          className="h-2 w-full rounded-full overflow-hidden"
                          style={{ backgroundColor: 'var(--bg-subtle)' }}
                        >
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${pctA}%`,
                              backgroundColor: swatchA.solid,
                            }}
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5 min-w-0">
                        <div className="flex items-baseline justify-between font-mono-tabular text-sm gap-1">
                          <span
                            className="text-xs truncate"
                            style={{ color: 'var(--ink-muted)' }}
                          >
                            B · {idB.primaryTitle}
                          </span>
                          <span
                            className="font-bold shrink-0"
                            style={{ color: 'var(--ink-primary)' }}
                          >
                            {valB ?? '—'}/{dim.max}
                          </span>
                        </div>
                        <div
                          className="h-2 w-full rounded-full overflow-hidden"
                          style={{ backgroundColor: 'var(--bg-subtle)' }}
                        >
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${pctB}%`,
                              backgroundColor: swatchB.solid,
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    {dimA?.items && dimA.items.length > 0 && (
                      <details className="pt-1">
                        <summary
                          className="cursor-pointer text-[13.5px] font-medium hover:underline select-none"
                          style={{ color: 'var(--dot-local)' }}
                        >
                          展开 {dimA.items.length} 个细分得分与评语对照
                        </summary>
                        <div
                          className="mt-2.5 rounded-md border"
                          style={{
                            borderColor: 'var(--border-hairline)',
                            backgroundColor: 'var(--bg-rail)',
                          }}
                        >
                          {dimA.items.map((subA, subIdx) => {
                            const subB = dimB?.items?.find(
                              (x) => x.id === subA.id
                            );
                            const subDiff =
                              typeof subB?.score === 'number'
                                ? subA.score - subB.score
                                : null;
                            return (
                              <div
                                key={subA.id}
                                className="p-3.5 space-y-2 text-sm"
                                style={{
                                  borderTop:
                                    subIdx === 0
                                      ? 'none'
                                      : '1px solid var(--border-hairline)',
                                }}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span
                                    className="font-semibold"
                                    style={{ color: 'var(--ink-primary)' }}
                                  >
                                    {subA.label} (/{subA.max})
                                  </span>
                                  <span
                                    className="font-mono-tabular text-[13px]"
                                    style={{ color: 'var(--ink-secondary)' }}
                                  >
                                    A:{subA.score} vs B:{subB?.score ?? '—'} (
                                    {formatDelta(subDiff)})
                                  </span>
                                </div>
                                {(subA.comment || subB?.comment) && (
                                  <div
                                    className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[13.5px] leading-relaxed"
                                    style={{ color: 'var(--ink-secondary)' }}
                                  >
                                    <div
                                      className="rounded border p-3"
                                      style={{
                                        backgroundColor: 'var(--bg-surface)',
                                        borderColor: 'var(--border-hairline)',
                                      }}
                                    >
                                      <strong style={{ color: 'var(--ink-primary)' }}>
                                        A：
                                      </strong>
                                      {subA.comment ?? '未单列公开评语'}
                                    </div>
                                    <div
                                      className="rounded border p-3"
                                      style={{
                                        backgroundColor: 'var(--bg-surface)',
                                        borderColor: 'var(--border-hairline)',
                                      }}
                                    >
                                      <strong style={{ color: 'var(--ink-primary)' }}>
                                        B：
                                      </strong>
                                      {subB?.comment ?? '未单列公开评语'}
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </details>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 3. Expandable Judge Impressions & Runtime Metadata */}
        {!isMasked && (
          <details
            open={standalone}
            className="rounded-md border overflow-hidden"
            style={{
              borderColor: 'var(--border-card)',
              backgroundColor: 'var(--bg-rail)',
            }}
          >
            <summary
              className="px-5 py-3.5 cursor-pointer text-[15px] font-bold select-none flex items-center justify-between transition-colors"
              style={{ color: 'var(--ink-primary)' }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = 'var(--bg-hover)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = 'transparent';
              }}
            >
              <span>评委总评与运行环境记录</span>
              <span
                className="text-sm font-normal"
                style={{ color: 'var(--ink-muted)' }}
              >
                展开
              </span>
            </summary>

            <div
              className="p-5 grid grid-cols-1 md:grid-cols-2 gap-5"
              style={{
                borderTop: '1px solid var(--border-hairline)',
                backgroundColor: 'var(--bg-surface)',
              }}
            >
              {[
                { side: 'A', run: runA, score: scoreA },
                { side: 'B', run: runB, score: scoreB },
              ].map(({ side, run, score }) => (
                <div key={run.id} className="space-y-3.5 min-w-0">
                  <div
                    className="text-[15px] font-bold"
                    style={{ color: 'var(--ink-primary)' }}
                  >
                    作品 {side} · {formatRunCompactLabel(run)}
                  </div>
                  {score?.impression && (
                    <p
                      className="text-sm leading-relaxed rounded-md border p-3.5"
                      style={{
                        color: 'var(--ink-secondary)',
                        backgroundColor: 'var(--code-bg)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      {score.impression}
                    </p>
                  )}
                  <RuntimeMetadataGrid run={run} columns={2} />
                </div>
              ))}
            </div>
          </details>
        )}
      </div>
    </section>
  );
};
