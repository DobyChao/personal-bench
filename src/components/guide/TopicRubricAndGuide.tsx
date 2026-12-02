import React, { useState } from 'react';
import {
  Ban,
  Check,
  CheckCircle2,
  Code,
  Copy,
  Package,
  Scale,
  Sparkles,
  Terminal,
} from 'lucide-react';
import {
  getP0List,
  getP1List,
  getRubricDimensions,
  isPresentationTrack,
} from '../../data/selectors';
import { ReleaseStateBadge } from '../common/Badges';
import { TopicPosterArtwork } from '../../extensions/topicSlots';
import type { RubricDimension, Topic, TopicTrack } from '../../types/content';

const WEIGHT_COLORS = ['#1e40af', '#0f766e', '#d97706', '#be123c', '#4338ca', '#334155'];

export const RubricWeightBar: React.FC<{ dimensions: RubricDimension[] }> = ({
  dimensions,
}) => {
  const total = dimensions.reduce((sum, d) => sum + d.max, 0);
  if (dimensions.length === 0 || total <= 0) return null;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-sm">
        <span className="font-semibold" style={{ color: 'var(--ink-secondary)' }}>
          公开评分权重分布（满分 {total}）
        </span>
      </div>
      <div
        className="flex h-3 w-full overflow-hidden rounded-full gap-0.5"
        style={{ backgroundColor: 'var(--bg-subtle)' }}
      >
        {dimensions.map((d, i) => (
          <div
            key={d.id}
            title={`${d.label}：${d.max} 分`}
            style={{
              width: `${(d.max / total) * 100}%`,
              backgroundColor: WEIGHT_COLORS[i % WEIGHT_COLORS.length],
            }}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-2 text-[13.5px]">
        {dimensions.map((d, i) => (
          <span key={d.id} className="inline-flex items-center gap-1.5" style={{ color: 'var(--ink-secondary)' }}>
            <span
              className="h-2.5 w-2.5 rounded-full shrink-0"
              style={{ backgroundColor: WEIGHT_COLORS[i % WEIGHT_COLORS.length] }}
            />
            <span>{d.label}</span>
            <span className="font-mono-tabular font-semibold" style={{ color: 'var(--ink-primary)' }}>
              {d.max}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
};

/** 课题海报：封面插画 + 规格行 + 标语 + 三个看点。带提示词的课题与展示型课题共用。 */
const TopicPosterCard: React.FC<{ topic: Topic; fallbackBudget?: string }> = ({
  topic,
  fallbackBudget,
}) => {
  const highlightItems =
    topic.highlights && topic.highlights.length > 0
      ? topic.highlights.slice(0, 3)
      : topic.coreGoals.slice(0, 3).map((g, i) => ({
          label: `看点 0${i + 1}`,
          detail: g,
        }));

  const specParts = [
    topic.quickSpec?.format,
    topic.quickSpec?.duration ?? fallbackBudget,
    topic.quickSpec?.deliverable,
  ].filter(Boolean) as string[];

  return (
    <section
      aria-label="课题视觉海报"
      className="pb-card overflow-hidden grid grid-cols-1 md:grid-cols-[248px_minmax(0,1fr)]"
    >
      <TopicPosterArtwork
        topic={topic}
        className="h-full min-h-[190px] border-b md:border-b-0 md:border-r border-[var(--border-hairline)]"
      />

      <div className="p-6 sm:p-7 flex flex-col justify-between gap-5 min-w-0">
        <div className="space-y-2.5 min-w-0">
          {specParts.length > 0 && (
            <div
              className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13.5px] font-medium"
              style={{ color: 'var(--ink-muted)' }}
            >
              {specParts.map((part, idx) => (
                <React.Fragment key={`${part}-${idx}`}>
                  {idx > 0 && <span aria-hidden="true">·</span>}
                  <span className="font-mono-tabular">{part}</span>
                </React.Fragment>
              ))}
            </div>
          )}

          {topic.tagline && (
            <p
              className="text-xl sm:text-[22px] font-bold leading-snug tracking-tight"
              style={{ color: 'var(--ink-primary)' }}
            >
              {topic.tagline}
            </p>
          )}
        </div>

        {/* 3 Spacious Typographic Highlights (no nested boxes) */}
        {highlightItems.length > 0 && (
          <div
            className="grid grid-cols-1 sm:grid-cols-3 gap-5 pt-4"
            style={{ borderTop: '1px solid var(--border-hairline)' }}
          >
            {highlightItems.map((h, i) => (
              <div key={`${h.label}-${i}`} className="space-y-1 min-w-0">
                <div
                  className="text-[14.5px] font-bold leading-snug"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  {h.label}
                </div>
                {h.detail && (
                  <p
                    className="text-[13.5px] leading-[1.6]"
                    style={{ color: 'var(--ink-secondary)' }}
                  >
                    {h.detail}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

const MaterialsGrid: React.FC<{ materials: Topic['materials'] }> = ({ materials }) => (
  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
    {materials.map((mat) => (
      <div
        key={mat.name}
        className="rounded-md border p-4 space-y-1.5"
        style={{
          borderColor: 'var(--border-hairline)',
          backgroundColor: 'var(--bg-subtle)',
        }}
      >
        <div
          className="font-mono-tabular text-[13.5px] font-semibold break-all"
          style={{ color: 'var(--ink-primary)' }}
        >
          {mat.name}
        </div>
        <p className="text-sm leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
          {mat.usage}
        </p>
        {mat.note && (
          <p className="text-[13px]" style={{ color: 'var(--draft-ink)' }}>
            提示：{mat.note}
          </p>
        )}
      </div>
    ))}
  </div>
);

/**
 * 展示型课题的说明卡：只陈述问题与「解决方案需要达成什么」。
 * 不发提示词、不做百分制评分；没有方案时明写「暂无解决方案」。
 */
const TopicPresentationCard: React.FC<{ topic: Topic }> = ({ topic }) => {
  const notes = [...topic.rankingRules, ...topic.protocol];

  return (
    <section className="pb-card overflow-hidden">
      <div
        className="flex flex-wrap items-center gap-2.5 px-5 sm:px-6 py-3"
        style={{
          backgroundColor: 'var(--bg-subtle)',
          borderBottom: '1px solid var(--border-hairline)',
        }}
      >
        <ReleaseStateBadge status="empty" emptyLabel="暂无解决方案" />
        <span className="text-sm" style={{ color: 'var(--ink-secondary)' }}>
          展示型课题 · 不发提示词 · 不做百分制评分
        </span>
      </div>

      <div className="p-6 sm:p-7 space-y-5">
        {topic.summary && (
          <p
            className="text-[15px] leading-[1.8]"
            style={{ color: 'var(--ink-primary)' }}
          >
            {topic.summary}
          </p>
        )}

        {topic.coreGoals.length > 0 && (
          <div className="space-y-2.5">
            <h2
              className="text-base sm:text-lg font-bold tracking-tight"
              style={{ color: 'var(--ink-primary)' }}
            >
              解决方案需要达成
            </h2>
            <ol className="space-y-2">
              {topic.coreGoals.map((goal, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-3 text-[14.5px] leading-relaxed"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  <span
                    className="font-mono-tabular text-xs font-bold shrink-0 mt-0.5 px-1.5 py-0.5"
                    style={{
                      borderRadius: 'var(--radius-sm)',
                      backgroundColor: 'var(--accent-primary)',
                      color: 'var(--accent-ink)',
                    }}
                  >
                    0{idx + 1}
                  </span>
                  <span>{goal}</span>
                </li>
              ))}
            </ol>
          </div>
        )}

        <p className="text-sm leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
          方案就绪后在这里并列呈现，各份写明路径、工具链与取舍。
        </p>

        {(topic.materials.length > 0 || notes.length > 0) && (
          <details
            className="rounded-lg border overflow-hidden"
            style={{
              borderColor: 'var(--border-hairline)',
              backgroundColor: 'var(--bg-subtle)',
            }}
          >
            <summary
              className="px-5 py-3.5 cursor-pointer hover:bg-[var(--bg-hover)] flex items-center justify-between gap-2 text-sm font-semibold select-none"
              style={{ color: 'var(--ink-primary)' }}
            >
              <span>
                课题材料（{topic.materials.length} 项）与呈现约定
              </span>
              <span className="text-xs font-normal" style={{ color: 'var(--ink-muted)' }}>
                展开
              </span>
            </summary>
            <div
              className="p-5 space-y-5"
              style={{
                borderTop: '1px solid var(--border-hairline)',
                backgroundColor: 'var(--bg-surface)',
              }}
            >
              {topic.materials.length > 0 && (
                <div className="space-y-3">
                  <div
                    className="inline-flex items-center gap-2 text-sm font-bold"
                    style={{ color: 'var(--ink-primary)' }}
                  >
                    <Package className="h-4 w-4" style={{ color: 'var(--ink-muted)' }} />
                    <span>课题材料</span>
                  </div>
                  <MaterialsGrid materials={topic.materials} />
                </div>
              )}

              {notes.length > 0 && (
                <div
                  className="space-y-2 text-sm leading-relaxed"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  <h3 className="font-bold" style={{ color: 'var(--ink-primary)' }}>
                    呈现约定
                  </h3>
                  <ul className="space-y-1.5">
                    {notes.map((note, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span
                          className="font-mono-tabular shrink-0"
                          style={{ color: 'var(--ink-muted)' }}
                        >
                          0{idx + 1}.
                        </span>
                        <span>{note}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </details>
        )}
      </div>
    </section>
  );
};

/**
 * 提示词代码块：标题条带标签、行数与复制按钮，正文等宽字体。
 * 配色走主题的代码面令牌（--code-*），浅色主题是浅底深字，深色主题是深底浅字；
 * 此前写死的黑底在深色主题下和卡片糊成一片，在浅色主题下又显得过重。
 */
const PromptCodeBlock: React.FC<{
  label: string;
  value: string;
  copied: boolean;
  onCopy: () => void;
}> = ({ label, value, copied, onCopy }) => {
  const lineCount = value.split('\n').length;

  return (
    <div
      className="rounded-lg border overflow-hidden"
      style={{ borderColor: 'var(--code-border)', backgroundColor: 'var(--code-bg)' }}
    >
      <div
        className="flex items-center justify-between gap-3 px-4 py-2"
        style={{
          backgroundColor: 'var(--code-head)',
          borderBottom: '1px solid var(--code-border)',
        }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Code className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--code-muted)' }} />
          <span className="text-xs font-semibold truncate" style={{ color: 'var(--code-ink)' }}>
            {label}
          </span>
          <span
            className="font-mono-tabular text-xs shrink-0"
            style={{ color: 'var(--code-muted)' }}
          >
            text · {lineCount} 行
          </span>
        </div>

        <button
          type="button"
          onClick={onCopy}
          aria-label="复制完整提示词"
          className="inline-flex items-center gap-1.5 px-2 py-1 text-xs font-semibold cursor-pointer transition-colors shrink-0"
          style={{
            borderRadius: 'var(--radius-sm)',
            border: '1px solid var(--code-border)',
            backgroundColor: copied ? 'var(--accent-soft)' : 'transparent',
            color: copied ? 'var(--ink-primary)' : 'var(--code-ink)',
          }}
        >
          {copied ? (
            <Check className="h-3.5 w-3.5" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
          <span>{copied ? '已复制' : '复制'}</span>
        </button>
      </div>

      <pre
        className="m-0 px-5 py-4 font-mono-tabular text-[13.5px] leading-[1.75] whitespace-pre-wrap break-words overflow-x-auto"
        style={{ color: 'var(--code-ink)' }}
      >
        {value}
      </pre>
    </div>
  );
};

interface TopicRubricAndGuideProps {
  topic: Topic;
  activeTrack: TopicTrack;
  onSelectTrack: (trackId: string) => void;
}

export const TopicRubricAndGuide: React.FC<TopicRubricAndGuideProps> = ({
  topic,
  activeTrack,
  onSelectTrack,
}) => {
  const [copiedTrackId, setCopiedTrackId] = useState<string | null>(null);

  // 展示型课题没有提示词、门槛与评分：只给「课题说明 + 暂无解决方案」。
  // 必须放在 hooks 之后、其余逻辑之前，保持 hooks 调用顺序稳定。
  if (isPresentationTrack(activeTrack)) {
    return (
      <div className="space-y-7 min-w-0">
        <TopicPosterCard topic={topic} fallbackBudget={activeTrack.budget} />
        <TopicPresentationCard topic={topic} />
      </div>
    );
  }

  const dimensions = getRubricDimensions(topic, activeTrack);
  const p0Items = getP0List(topic, activeTrack);
  const p1Items = getP1List(topic, activeTrack);
  const totalMax = dimensions.reduce((acc, d) => acc + d.max, 0);
  const rubricTitle =
    dimensions.length > 0 ? `评分细则（${totalMax} 分）` : '评分与协议';
  const hasRubricContent =
    dimensions.length > 0 ||
    topic.displayOnlyMetrics.length > 0 ||
    topic.rankingRules.length > 0 ||
    topic.protocol.length > 0;
  const hasGatesContent =
    p0Items.length > 0 || p1Items.length > 0 || topic.doNot.length > 0;

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(activeTrack.prompt ?? '');
      setCopiedTrackId(activeTrack.id);
      setTimeout(() => setCopiedTrackId(null), 1800);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = activeTrack.prompt ?? '';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedTrackId(activeTrack.id);
      setTimeout(() => setCopiedTrackId(null), 1800);
    }
  };

  const isCopied = copiedTrackId === activeTrack.id;

  return (
    <div className="space-y-7 min-w-0">
      <TopicPosterCard topic={topic} fallbackBudget={activeTrack.budget} />

      {/* 多档课题的页内分档切换条（与侧栏分档同步，手机端也能切档） */}
      {topic.tracks.length > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <span className="text-xs font-semibold" style={{ color: 'var(--ink-muted)' }}>
            分档（{topic.trackAxis}）
          </span>
          <div
            role="group"
            aria-label="选择分档"
            className="inline-flex flex-wrap items-center rounded-md border p-0.5 gap-0.5"
            style={{
              borderColor: 'var(--border-card)',
              backgroundColor: 'var(--bg-surface)',
            }}
          >
            {topic.tracks.map((tr) => {
              const active = tr.id === activeTrack.id;
              return (
                <button
                  key={tr.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelectTrack(tr.id)}
                  className="inline-flex items-center rounded-md px-2.5 py-1.5 text-sm font-semibold transition-colors cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                    color: active ? 'var(--ink-primary)' : 'var(--ink-secondary)',
                  }}
                >
                  <span className="font-mono-tabular mr-1">{tr.id}</span>
                  <span>{tr.shortLabel ?? tr.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== SECTION 1: 初始提示词 ==================== */}
      <section
        id="guide-prompt"
        aria-labelledby="guide-prompt-heading"
        className="pb-card overflow-hidden scroll-mt-20 lg:scroll-mt-6"
      >
        <div
          className="flex flex-wrap items-center justify-between gap-2 px-5 sm:px-6 py-3.5"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            borderBottom: '1px solid var(--border-hairline)',
          }}
        >
          <h2
            id="guide-prompt-heading"
            className="inline-flex items-center gap-2 text-[15px] sm:text-base font-bold tracking-tight"
            style={{ color: 'var(--ink-primary)' }}
          >
            <Terminal className="h-4 w-4 shrink-0" style={{ color: 'var(--ink-muted)' }} />
            <span>
              {topic.tracks.length > 1
                ? `初始提示词 · ${activeTrack.id} 档`
                : '初始提示词'}
            </span>
          </h2>
          {activeTrack.budget && (
            <span
              className="font-mono-tabular text-xs"
              style={{ color: 'var(--ink-muted)' }}
            >
              {activeTrack.budget}
            </span>
          )}
        </div>

        <div className="p-5 sm:p-7 flex flex-col gap-5 min-w-0">
          {(topic.tracks.length > 1 ? activeTrack.description : activeTrack.promptNote) && (
            <p
              className="m-0 text-sm leading-relaxed"
              style={{ color: 'var(--ink-secondary)' }}
            >
              {topic.tracks.length > 1
                ? activeTrack.description
                : activeTrack.promptNote}
            </p>
          )}

          {/* 不设高度上限：避免把略长的提示词裁掉一两行、留一条没用的内滚动条 */}
          <PromptCodeBlock
            label={
              topic.tracks.length > 1 ? `初始提示词 · ${activeTrack.id} 档` : '初始提示词'
            }
            value={activeTrack.prompt ?? ''}
            copied={isCopied}
            onCopy={handleCopyPrompt}
          />

          {/* Collapsible background, steps & materials */}
          <details
            className="rounded-lg border overflow-hidden"
            style={{
              borderColor: 'var(--border-hairline)',
              backgroundColor: 'var(--bg-subtle)',
            }}
          >
            <summary
              className="px-5 py-3.5 cursor-pointer hover:bg-[var(--bg-hover)] flex items-center justify-between gap-2 text-sm font-semibold select-none"
              style={{ color: 'var(--ink-primary)' }}
            >
              <span>
                课题背景、复现步骤（{topic.selfEvalSteps.length} 步）与前置材料（{topic.materials.length} 项）
              </span>
              <span className="text-xs font-normal shrink-0" style={{ color: 'var(--ink-muted)' }}>
                展开
              </span>
            </summary>
            <div
              className="p-5 space-y-5"
              style={{
                borderTop: '1px solid var(--border-hairline)',
                backgroundColor: 'var(--bg-surface)',
              }}
            >
              {topic.brief && topic.summary && topic.summary !== topic.brief && (
                <p
                  className="text-[14.5px] leading-[1.75]"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  {topic.summary}
                </p>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {topic.selfEvalSteps.map((step, idx) => (
                  <div
                    key={step.title}
                    className="rounded-md border p-4 space-y-1.5"
                    style={{
                      borderColor: 'var(--border-hairline)',
                      backgroundColor: 'var(--bg-subtle)',
                    }}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="inline-flex h-6 px-2 items-center justify-center rounded font-mono-tabular text-xs font-bold shrink-0"
                        style={{
                          backgroundColor: 'var(--accent-primary)',
                          color: 'var(--accent-ink)',
                        }}
                      >
                        0{idx + 1}
                      </span>
                      <h3
                        className="text-[15px] font-bold"
                        style={{ color: 'var(--ink-primary)' }}
                      >
                        {step.title}
                      </h3>
                    </div>
                    <p
                      className="text-sm leading-[1.7]"
                      style={{ color: 'var(--ink-secondary)' }}
                    >
                      {step.detail}
                    </p>
                  </div>
                ))}
              </div>

              {topic.materials.length > 0 && (
                <div
                  className="space-y-3 pt-3"
                  style={{ borderTop: '1px solid var(--border-hairline)' }}
                >
                  <div
                    className="inline-flex items-center gap-2 text-sm font-bold"
                    style={{ color: 'var(--ink-primary)' }}
                  >
                    <Package className="h-4 w-4" style={{ color: 'var(--ink-muted)' }} />
                    <span>前置材料与输入约定</span>
                  </div>
                  <MaterialsGrid materials={topic.materials} />
                </div>
              )}
            </div>
          </details>
        </div>
      </section>

      {/* ==================== SECTION 2: 评分细则 ==================== */}
      {hasRubricContent && (
        <section
          id="guide-rubric"
          aria-labelledby="guide-rubric-heading"
          className="pb-card overflow-hidden scroll-mt-20 lg:scroll-mt-6"
        >
          <div
            className="flex flex-wrap items-center justify-between gap-2 px-5 sm:px-6 py-3.5"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderBottom: '1px solid var(--border-hairline)',
            }}
          >
            <h2
              id="guide-rubric-heading"
              className="inline-flex items-center gap-2 text-[15px] sm:text-base font-bold tracking-tight"
              style={{ color: 'var(--ink-primary)' }}
            >
              <Scale className="h-4 w-4 shrink-0" style={{ color: 'var(--ink-muted)' }} />
              <span>{rubricTitle}</span>
            </h2>
            <span className="text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
              {dimensions.length > 0
                ? '先核验 P0，再按维度独立打分'
                : '侧重方案思路、协作链路与实际效果'}
            </span>
          </div>

          <div className="p-5 sm:p-7 space-y-6">
            {dimensions.length > 0 && (
              <>
                <div
                  className="rounded-md border p-4 sm:p-5"
                  style={{
                    borderColor: 'var(--border-hairline)',
                    backgroundColor: 'var(--bg-subtle)',
                  }}
                >
                  <RubricWeightBar dimensions={dimensions} />
                </div>

                <div
                  className="rounded-md border overflow-hidden divide-y"
                  style={{ borderColor: 'var(--border-card)' }}
                >
                  <div
                    className="hidden md:grid md:grid-cols-[190px_115px_minmax(0,1fr)] px-5 py-3 text-[13px] font-semibold"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      color: 'var(--ink-secondary)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <span>计分维度</span>
                    <span>权重</span>
                    <span>公开判分口径与细则</span>
                  </div>

                  {dimensions.map((dim) => {
                    const weightPct =
                      totalMax > 0 ? Math.round((dim.max / totalMax) * 100) : 0;
                    return (
                      <div
                        key={dim.id}
                        className="p-5 md:grid md:grid-cols-[190px_115px_minmax(0,1fr)] md:gap-5 space-y-2.5 md:space-y-0"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-hairline)',
                        }}
                      >
                        <div className="flex items-baseline justify-between md:block">
                          <span
                            className="text-[15.5px] font-bold"
                            style={{ color: 'var(--ink-primary)' }}
                          >
                            {dim.label}
                          </span>
                          <span
                            className="md:hidden font-mono-tabular text-sm font-bold"
                            style={{ color: 'var(--ink-primary)' }}
                          >
                            {dim.max} 分
                          </span>
                        </div>

                        <div className="hidden md:flex md:flex-col md:justify-start md:pr-4">
                          <span
                            className="font-mono-tabular text-base font-bold"
                            style={{ color: 'var(--ink-primary)' }}
                          >
                            {dim.max}
                            <span
                              className="text-xs font-normal"
                              style={{ color: 'var(--ink-muted)' }}
                            >
                              {' '}
                              / {totalMax}
                            </span>
                          </span>
                          <div
                            className="mt-2 h-1.5 w-full rounded-full overflow-hidden"
                            style={{ backgroundColor: 'var(--bg-subtle)' }}
                          >
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${weightPct}%`,
                                backgroundColor: 'var(--accent-primary)',
                              }}
                            />
                          </div>
                        </div>

                        <div
                          className="space-y-3 text-[14.5px] leading-relaxed min-w-0"
                          style={{ color: 'var(--ink-secondary)' }}
                        >
                          <p>{dim.rule}</p>

                          {dim.subItems && dim.subItems.length > 0 && (
                            <div
                              className="rounded-md border divide-y"
                              style={{
                                borderColor: 'var(--border-hairline)',
                                backgroundColor: 'var(--bg-subtle)',
                              }}
                            >
                              {dim.subItems.map((sub) => (
                                <div
                                  key={sub.label}
                                  className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-3 text-sm"
                                  style={{ borderColor: 'var(--border-hairline)' }}
                                >
                                  <div className="flex items-center gap-1.5 shrink-0 sm:w-40">
                                    <span
                                      className="font-semibold"
                                      style={{ color: 'var(--ink-primary)' }}
                                    >
                                      {sub.label}
                                    </span>
                                    <span
                                      className="font-mono-tabular text-xs"
                                      style={{ color: 'var(--ink-muted)' }}
                                    >
                                      ({sub.max}分)
                                    </span>
                                  </div>
                                  <span style={{ color: 'var(--ink-secondary)' }}>
                                    {sub.rule}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {(topic.displayOnlyMetrics.length > 0 ||
              topic.rankingRules.length > 0 ||
              topic.protocol.length > 0) && (
              <details
                open={dimensions.length === 0}
                className="rounded-md border overflow-hidden"
                style={{
                  borderColor: 'var(--border-hairline)',
                  backgroundColor: 'var(--bg-subtle)',
                }}
              >
                <summary
                  className="px-4 py-3 cursor-pointer hover:bg-[var(--bg-hover)] flex items-center justify-between gap-2 text-sm font-semibold select-none"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  <span>只记录不计分项与评测协议说明</span>
                  <span className="text-xs font-normal" style={{ color: 'var(--ink-muted)' }}>
                    展开
                  </span>
                </summary>
                <div
                  className="p-4 grid grid-cols-1 lg:grid-cols-2 gap-5 text-sm leading-relaxed"
                  style={{
                    borderTop: '1px solid var(--border-hairline)',
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  <div className="space-y-2">
                    <h3 className="font-bold" style={{ color: 'var(--ink-primary)' }}>
                      只呈现、不进总分
                    </h3>
                    <ul className="space-y-1.5">
                      {topic.displayOnlyMetrics.map((m, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span style={{ color: 'var(--ink-muted)' }} className="shrink-0">
                            •
                          </span>
                          <span>{m}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="space-y-2">
                    <h3 className="font-bold" style={{ color: 'var(--ink-primary)' }}>
                      分榜与评测协议
                    </h3>
                    <ul className="space-y-1.5">
                      {[...topic.rankingRules, ...topic.protocol].map((p, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span
                            className="font-mono-tabular shrink-0"
                            style={{ color: 'var(--ink-muted)' }}
                          >
                            0{idx + 1}.
                          </span>
                          <span>{p}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </details>
            )}
          </div>
        </section>
      )}

      {/* ==================== SECTION 3: 门槛 P0 / P1 与红线 ==================== */}
      {hasGatesContent && (
        <section
          id="guide-gates"
          aria-labelledby="guide-gates-heading"
          className="pb-card overflow-hidden scroll-mt-20 lg:scroll-mt-6"
        >
          <div
            className="flex flex-wrap items-center justify-between gap-2 px-5 sm:px-6 py-3.5"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderBottom: '1px solid var(--border-hairline)',
            }}
          >
            <h2
              id="guide-gates-heading"
              className="inline-flex items-center gap-2 text-[15px] sm:text-base font-bold tracking-tight"
              style={{ color: 'var(--ink-primary)' }}
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" style={{ color: 'var(--ink-muted)' }} />
              <span>
                {p0Items.length > 0 ? `门槛 P0 / P1（${p0Items.length}）` : '加分项与红线'}
              </span>
            </h2>
            {p0Items.length > 0 && (
              <span className="text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
                P0 全过 PASS · 任一未过 FAIL
              </span>
            )}
          </div>

          <div className="p-5 sm:p-7 space-y-5">
            {p0Items.length > 0 && (
              <div
                className="rounded-md border p-5 space-y-3"
                style={{
                  borderColor: 'var(--pass-border)',
                  backgroundColor: 'var(--pass-bg)',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className="inline-flex items-center gap-2 text-[15px] font-bold"
                    style={{ color: 'var(--pass-ink)' }}
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    门槛 P0（全部满足记 PASS，任一未过记 FAIL）
                  </span>
                  <span
                    className="font-mono-tabular text-xs font-semibold"
                    style={{ color: 'var(--pass-ink)' }}
                  >
                    共 {p0Items.length} 项
                  </span>
                </div>
                <ol
                  className="space-y-2.5 text-[14.5px] leading-relaxed pl-0 list-none"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  {p0Items.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-3">
                      <span
                        className="font-mono-tabular text-xs font-semibold rounded border px-2 py-0.5 shrink-0 mt-0.5"
                        style={{
                          color: 'var(--pass-ink)',
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--pass-border)',
                        }}
                      >
                        P0-{idx + 1}
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {(p1Items.length > 0 || topic.doNot.length > 0) && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {p1Items.length > 0 && (
                  <div
                    className="rounded-md border p-5 space-y-2.5"
                    style={{
                      borderColor: 'var(--border-hairline)',
                      backgroundColor: 'var(--bg-subtle)',
                    }}
                  >
                    <div
                      className="flex items-center gap-2 text-[15px] font-bold"
                      style={{ color: 'var(--ink-primary)' }}
                    >
                      <Sparkles className="h-4 w-4" style={{ color: 'var(--dot-local)' }} />
                      <span>加分项 P1</span>
                    </div>
                    <ul
                      className="space-y-2 text-sm leading-relaxed"
                      style={{ color: 'var(--ink-secondary)' }}
                    >
                      {p1Items.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <span
                            className="font-mono-tabular shrink-0 font-bold"
                            style={{ color: 'var(--dot-local)' }}
                          >
                            +
                          </span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {topic.doNot.length > 0 && (
                  <div
                    className="rounded-md border p-5 space-y-2.5"
                    style={{
                      borderColor: 'var(--fail-border)',
                      backgroundColor: 'var(--fail-bg)',
                    }}
                  >
                    <div
                      className="flex items-center gap-2 text-[15px] font-bold"
                      style={{ color: 'var(--fail-ink)' }}
                    >
                      <Ban className="h-4 w-4" />
                      <span>明确不要做（红线）</span>
                    </div>
                    <ul
                      className="space-y-2 text-sm leading-relaxed"
                      style={{ color: 'var(--ink-primary)' }}
                    >
                      {topic.doNot.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <span
                            className="font-mono-tabular shrink-0 font-bold"
                            style={{ color: 'var(--fail-ink)' }}
                          >
                            ×
                          </span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
};
