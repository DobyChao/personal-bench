import React, { useState } from 'react';
import {
  Ban,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Package,
  Scale,
  Sparkles,
  Terminal,
} from 'lucide-react';
import {
  getP0List,
  getP1List,
  getRubricDimensions,
} from '../../data/selectors';
import type { Topic, TopicTrack } from '../../types/content';

type GuideSubTab = 'quickstart' | 'rubric' | 'gates';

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
  const [subTab, setSubTab] = useState<GuideSubTab>('quickstart');
  const [copiedTrackId, setCopiedTrackId] = useState<string | null>(null);

  const dimensions = getRubricDimensions(topic, activeTrack);
  const p0Items = getP0List(topic, activeTrack);
  const p1Items = getP1List(topic, activeTrack);
  const totalMax = dimensions.reduce((acc, d) => acc + d.max, 0);

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(activeTrack.prompt);
      setCopiedTrackId(activeTrack.id);
      setTimeout(() => setCopiedTrackId(null), 1800);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = activeTrack.prompt;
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
    <div className="space-y-6 min-w-0">
      {/* Sub-Navigation Tabs to Prevent Wall-of-Text Overload */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="自测与评分标准分区"
          className="inline-flex flex-wrap items-center rounded-lg border border-[#d6d3c9] bg-white p-1 gap-1 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'quickstart'}
            onClick={() => setSubTab('quickstart')}
            className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
              subTab === 'quickstart'
                ? 'bg-[#141413] text-white'
                : 'text-[#45443f] hover:text-[#141413] hover:bg-[#f6f5f0]'
            }`}
          >
            <Terminal className="h-4 w-4" />
            <span>快速开跑与 Prompt</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'rubric'}
            onClick={() => setSubTab('rubric')}
            className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
              subTab === 'rubric'
                ? 'bg-[#141413] text-white'
                : 'text-[#45443f] hover:text-[#141413] hover:bg-[#f6f5f0]'
            }`}
          >
            <Scale className="h-4 w-4" />
            <span>100 分评分细则</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'gates'}
            onClick={() => setSubTab('gates')}
            className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
              subTab === 'gates'
                ? 'bg-[#141413] text-white'
                : 'text-[#45443f] hover:text-[#141413] hover:bg-[#f6f5f0]'
            }`}
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>验收门槛（P0 / P1）</span>
          </button>
        </div>
      </div>

      {/* SUB-TAB 1: Quickstart Workflow + Verbatim Copyable Prompt */}
      {subTab === 'quickstart' && (
        <div className="space-y-6 min-w-0">
          {/* 4-Step Self-Eval Flow */}
          <section className="rounded-lg border border-[#dcdad1] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-4">
            <h2 className="text-lg font-bold text-[#141413] tracking-tight">
              本地复现四步流程
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {topic.selfEvalSteps.map((step, idx) => (
                <div
                  key={step.title}
                  className="rounded-md border border-[#e5e3db] bg-[#fbfaf7] p-4 space-y-2"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-6 px-2 items-center justify-center rounded bg-[#141413] font-mono-tabular text-xs font-bold text-white shrink-0">
                      0{idx + 1}
                    </span>
                    <h3 className="text-[15px] font-bold text-[#141413]">
                      {step.title}
                    </h3>
                  </div>
                  <p className="text-sm text-[#45443f] leading-relaxed">
                    {step.detail}
                  </p>
                </div>
              ))}
            </div>

            {/* Expandable Materials & Core Intent so screen stays clean */}
            <details className="rounded-md border border-[#e5e3db] bg-[#faf9f5] overflow-hidden">
              <summary className="px-4 py-3 cursor-pointer hover:bg-[#f3f2ed] flex items-center justify-between gap-2 text-sm font-semibold text-[#141413] select-none">
                <span className="inline-flex items-center gap-2">
                  <Package className="h-4 w-4 text-[#57554e]" />
                  前置材料与输入约定（{topic.materials.length} 项）
                </span>
                <span className="text-xs font-normal text-[#66645d]">展开</span>
              </summary>
              <div className="border-t border-[#e5e3db] p-4 space-y-3 bg-white">
                {topic.materials.map((mat) => (
                  <div
                    key={mat.name}
                    className="rounded-md border border-[#eae8e1] bg-[#fbfaf7] p-3.5 space-y-1.5"
                  >
                    <div className="font-mono-tabular text-sm font-semibold text-[#141413] break-all">
                      {mat.name}
                    </div>
                    <p className="text-sm text-[#45443f] leading-relaxed">
                      {mat.usage}
                    </p>
                    {mat.note && (
                      <p className="text-[13px] text-[#854d0e] leading-relaxed">
                        提示：{mat.note}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </details>
          </section>

          {/* Verbatim Initial Prompt Box */}
          <section className="rounded-lg border border-[#dcdad1] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-[#141413] tracking-tight">
                初始提示词（{activeTrack.label}）
              </h2>

              <div className="inline-flex flex-wrap items-center rounded-lg border border-[#d6d3c9] bg-[#efeee9] p-1 gap-1">
                {topic.tracks.map((tr) => {
                  const active = tr.id === activeTrack.id;
                  return (
                    <button
                      key={tr.id}
                      type="button"
                      onClick={() => onSelectTrack(tr.id)}
                      className={`rounded-md px-3 py-1.5 text-[13px] font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-white text-[#141413] shadow-[0_1px_2px_rgba(0,0,0,0.08)]'
                          : 'text-[#57554e] hover:text-[#141413]'
                      }`}
                    >
                      <span className="font-mono-tabular mr-1">{tr.id}</span>
                      <span>{tr.shortLabel ?? tr.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-md border border-[#dcdad1] overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-[#f7f6f2] border-b border-[#e5e3db]">
                <div className="flex items-center gap-2.5 flex-wrap min-w-0">
                  <span className="rounded bg-[#141413] px-2.5 py-0.5 font-mono-tabular text-xs font-bold text-white">
                    {topic.id}-{activeTrack.id}
                  </span>
                  {activeTrack.budget && (
                    <span className="rounded border border-[#dcdad1] bg-white px-2.5 py-0.5 font-mono-tabular text-xs text-[#45443f]">
                      {activeTrack.budget}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleCopyPrompt}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-3.5 py-1.5 text-[13.5px] font-semibold transition-colors cursor-pointer ${
                    isCopied
                      ? 'border-[#0f6338] bg-[#eaf6ef] text-[#0f6338]'
                      : 'border-[#141413] bg-[#141413] text-white hover:bg-[#2b2b28]'
                  }`}
                >
                  {isCopied ? (
                    <>
                      <Check className="h-4 w-4" />
                      已复制
                    </>
                  ) : (
                    <>
                      <ClipboardCopy className="h-4 w-4" />
                      复制完整提示词
                    </>
                  )}
                </button>
              </div>

              <div className="px-4 py-3 bg-[#fbfaf7] border-b border-[#eae8e1] text-sm text-[#45443f] space-y-1">
                <p>{activeTrack.description}</p>
                {activeTrack.promptNote && (
                  <p className="text-[#854d0e] font-medium">
                    注：{activeTrack.promptNote}
                  </p>
                )}
              </div>

              <pre className="m-0 p-5 bg-[#181816] text-[#f2f1ec] font-mono-tabular text-[13.5px] leading-[1.75] whitespace-pre-wrap break-words overflow-x-auto max-h-[420px] overflow-y-auto">
                {activeTrack.prompt}
              </pre>
            </div>
          </section>
        </div>
      )}

      {/* SUB-TAB 2: 100-Point Public Scoring Rubric */}
      {subTab === 'rubric' && (
        <section className="rounded-lg border border-[#dcdad1] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-bold text-[#141413] tracking-tight">
              公开评分标准（{activeTrack.label} · 满分 {totalMax}）
            </h2>
            <span className="text-sm text-[#66645d]">
              先判 P0 门槛，再用总分拉开差距
            </span>
          </div>

          <div className="rounded-md border border-[#dcdad1] divide-y divide-[#eae8e1] overflow-hidden">
            <div className="hidden md:grid md:grid-cols-[190px_115px_minmax(0,1fr)] bg-[#f6f5f0] px-5 py-3 text-[13px] font-semibold text-[#33322e]">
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
                  className="p-5 md:grid md:grid-cols-[190px_115px_minmax(0,1fr)] md:gap-5 space-y-2.5 md:space-y-0 bg-white"
                >
                  <div className="flex items-baseline justify-between md:block">
                    <span className="text-[15.5px] font-bold text-[#141413]">
                      {dim.label}
                    </span>
                    <span className="md:hidden font-mono-tabular text-sm font-bold text-[#141413]">
                      {dim.max} 分
                    </span>
                  </div>

                  <div className="hidden md:flex md:flex-col md:justify-start md:pr-4">
                    <span className="font-mono-tabular text-base font-bold text-[#141413]">
                      {dim.max}
                      <span className="text-xs font-normal text-[#66645d]">
                        {' '}
                        / {totalMax}
                      </span>
                    </span>
                    <div className="mt-2 h-1.5 w-full rounded-full bg-[#efeee9] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#141413]"
                        style={{ width: `${weightPct}%` }}
                      />
                    </div>
                  </div>

                  <div className="space-y-3 text-[14.5px] text-[#33322e] leading-relaxed min-w-0">
                    <p>{dim.rule}</p>

                    {dim.subItems && dim.subItems.length > 0 && (
                      <div className="rounded-md border border-[#e5e3db] bg-[#fbfaf7] divide-y divide-[#eae8e1]">
                        {dim.subItems.map((sub) => (
                          <div
                            key={sub.label}
                            className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-3 text-sm"
                          >
                            <div className="flex items-center gap-1.5 shrink-0 sm:w-40">
                              <span className="font-semibold text-[#141413]">
                                {sub.label}
                              </span>
                              <span className="font-mono-tabular text-xs text-[#66645d]">
                                ({sub.max}分)
                              </span>
                            </div>
                            <span className="text-[#45443f]">{sub.rule}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <details className="rounded-md border border-[#e5e3db] bg-[#faf9f5] overflow-hidden">
            <summary className="px-4 py-3 cursor-pointer hover:bg-[#f3f2ed] flex items-center justify-between gap-2 text-sm font-semibold text-[#141413] select-none">
              <span>只记录不计分项与评测协议说明</span>
              <span className="text-xs font-normal text-[#66645d]">展开</span>
            </summary>
            <div className="border-t border-[#e5e3db] p-4 grid grid-cols-1 lg:grid-cols-2 gap-5 bg-white text-sm text-[#45443f] leading-relaxed">
              <div className="space-y-2">
                <h3 className="font-bold text-[#141413]">只呈现、不进总分</h3>
                <ul className="space-y-1.5">
                  {topic.displayOnlyMetrics.map((m, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-[#8a8880] shrink-0">•</span>
                      <span>{m}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2">
                <h3 className="font-bold text-[#141413]">分榜与评测协议</h3>
                <ul className="space-y-1.5">
                  {[...topic.rankingRules, ...topic.protocol].map((p, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="font-mono-tabular text-[#8a8880] shrink-0">
                        0{idx + 1}.
                      </span>
                      <span>{p}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </details>
        </section>
      )}

      {/* SUB-TAB 3: P0 Gate, P1 Bonus, and Explicit Anti-Goals */}
      {subTab === 'gates' && (
        <section className="rounded-lg border border-[#dcdad1] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-5">
          <h2 className="text-lg font-bold text-[#141413] tracking-tight">
            验收门槛清单（{activeTrack.label}）
          </h2>

          <div className="rounded-md border border-[#b7e1c8] bg-[#f6fbf8] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-[15px] font-bold text-[#0f6338]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                门槛 P0（全部满足记 PASS，任一未过记 FAIL）
              </span>
              <span className="font-mono-tabular text-xs font-semibold text-[#0f6338]">
                共 {p0Items.length} 项
              </span>
            </div>
            <ol className="space-y-2.5 text-[14.5px] text-[#1f2922] leading-relaxed pl-0 list-none">
              {p0Items.map((item, idx) => (
                <li key={idx} className="flex items-start gap-3">
                  <span className="font-mono-tabular text-xs font-semibold text-[#0f6338] bg-white border border-[#b7e1c8] rounded px-2 py-0.5 shrink-0 mt-0.5">
                    P0-{idx + 1}
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {p1Items.length > 0 && (
              <div className="rounded-md border border-[#e5e3db] bg-[#fbfaf7] p-5 space-y-2.5">
                <div className="flex items-center gap-2 text-[15px] font-bold text-[#141413]">
                  <Sparkles className="h-4 w-4 text-[#1d4ed8]" />
                  <span>加分项 P1</span>
                </div>
                <ul className="space-y-2 text-sm text-[#45443f] leading-relaxed">
                  {p1Items.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <span className="font-mono-tabular text-[#1d4ed8] shrink-0">
                        +
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {topic.doNot.length > 0 && (
              <div className="rounded-md border border-[#f5c2be] bg-[#fff8f8] p-5 space-y-2.5">
                <div className="flex items-center gap-2 text-[15px] font-bold text-[#9f1c13]">
                  <Ban className="h-4 w-4" />
                  <span>明确不要做（红线）</span>
                </div>
                <ul className="space-y-2 text-sm text-[#5f1d18] leading-relaxed">
                  {topic.doNot.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <span className="font-mono-tabular text-[#b42318] shrink-0">
                        ×
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
};
