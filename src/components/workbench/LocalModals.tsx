import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  FolderPlus,
  GitBranch,
  PackageCheck,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Square,
  Upload,
  X,
} from 'lucide-react';
import {
  exportPublicBundle,
  saveLocalTopic,
  type ExportPublicResult,
} from '../../data/contentProvider';
import {
  getRankedRuns,
  getReleaseForTrack,
  resolveActiveScoringSet,
  resolveTrack,
} from '../../data/selectors';
import { TOPIC_KINDS } from '../../config/topicKinds';
import {
  buildCreateTopicPrompt,
  buildTopicAgentPromptPacks,
  type AgentPromptStage,
} from '../../utils/agentPrompts';
import type { ContentBundle, Topic, TopicKind } from '../../types/content';
import { CompareWorkbench } from '../compare/CompareWorkbench';

function useEscapeToClose(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
}

const ModalFrame: React.FC<{
  open: boolean;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ open, title, subtitle, maxWidthClass = 'max-w-2xl', onClose, children }) => {
  useEscapeToClose(open, onClose);
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[4px] p-3 sm:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`pb-modal-card pb-card w-full ${maxWidthClass} max-h-[90dvh] flex flex-col overflow-hidden`}
      >
        <div
          className="px-5 py-3.5 flex items-center justify-between gap-3 shrink-0"
          style={{
            backgroundColor: 'var(--bg-rail)',
            borderBottom: '1px solid var(--border-hairline)',
          }}
        >
          <div className="min-w-0">
            <h2
              className="text-base font-bold truncate"
              style={{ color: 'var(--ink-primary)' }}
            >
              {title}
            </h2>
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
    </div>
  );
};

/* =========================================================================
   1. New / Import Local Topic Modal (M1 Real FileSystem Write)
   ========================================================================= */

function createSampleLocalTopic(existingIds: string[]): Topic {
  let id = 'L01';
  let seq = 1;
  while (existingIds.some((x) => x.toLowerCase() === id.toLowerCase())) {
    seq += 1;
    id = `L${String(seq).padStart(2, '0')}`;
  }

  return {
    id,
    title: '本地 JSON 日志差异审阅器',
    brief: '本地私有课题示例：评测 Agent 单轮交付轻量日志对比与筛选工具的能力。',
    subtitle: '本地工作区示例课题（默认不自动进入公开构建）',
    version: 'local-v0.1',
    subject: '模型 + Harness 组合',
    trackAxis: '单轮 S 档',
    summary:
      '要求受试组合基于给定样例日志实现纯前端本地 JSON/JSONL 差异审阅页，支持字段高亮、筛选与 390px 窄屏可用。',
    coreGoals: [
      '清晰呈现两份结构化记录的增删改差异，支持按字段名搜索。',
      '桌面与 390px 手机视口均零横向溢出，不依赖后端服务。',
    ],
    rankingRules: ['先过 P0 门槛，再按 100 分公开细则独立打分。'],
    materials: [
      { name: 'sample-before.json / sample-after.json', usage: '本地差异审阅样例', note: '本地材料' },
    ],
    selfEvalSteps: [
      { title: '准备隔离工作区', detail: '使用 Git Worktree 或独立目录隔离每个待测组合。' },
      { title: '投喂 S 档初始 Prompt', detail: '复制本页 Prompt 通过 ACP 或 CLI 启动受试组合。' },
      { title: '采集作品并对照', detail: '保存截图与活作品构建包，使用侧栏「工具箱」进行盲测或拉帘对照。' },
    ],
    sharedP0: [
      '能够独立构建并加载两份 JSON 样本，无控制台阻断报错。',
      '390px 手机视口无整页横向溢出。',
    ],
    sharedP1: ['支持一键仅查看差异字段。'],
    doNot: ['不得硬编码假差异替代真实解析逻辑。'],
    sharedDimensions: [
      { id: 'diff', label: '差异识别准确度', max: 40, rule: '嵌套字段、数组变化与空值识别准确。' },
      { id: 'ux', label: '阅读与交互体验', max: 35, rule: '层次清晰、搜索快捷、窄屏易读。' },
      { id: 'code', label: '工程可接手性', max: 25, rule: '代码整洁、无冗余依赖、可复测。' },
    ],
    displayOnlyMetrics: ['耗时', '花费（USD）', '用户追问轮次'],
    protocol: ['同题单档内独立计榜；未知模型或环境字段保持「未记录」。'],
    tracks: [
      {
        id: 'S',
        label: 'S · 单轮自由交付',
        shortLabel: '单轮 S',
        budget: '1 轮初始 Prompt',
        description: '仅给初始 Prompt，不允许中途人工介入修改代码。',
        prompt:
          '请使用 React + TypeScript 实现一个纯前端 JSON 差异审阅器：支持贴入或切换左右两份 JSON，展示增/删/改字段高亮、按路径搜索，以及桌面与 390px 手机端均无横向溢出的对照布局。',
      },
    ],
    source: 'local',
  };
}

export const NewLocalTopicModal: React.FC<{
  open: boolean;
  bundle: ContentBundle;
  onClose: () => void;
  onSaved: (topicId: string) => Promise<void>;
}> = ({ open, bundle, onClose, onSaved }) => {
  const [formId, setFormId] = useState('L01');
  const [formKind, setFormKind] = useState<TopicKind>('benchmark');
  const [formTitle, setFormTitle] = useState('');
  const [formSummary, setFormSummary] = useState('');
  const [formPrompt, setFormPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleCopyCreatePrompt = async () => {
    try {
      await navigator.clipboard.writeText(buildCreateTopicPrompt(bundle, formKind));
      setCopiedPrompt(true);
      window.setTimeout(() => setCopiedPrompt(false), 1800);
    } catch {
      setErr('浏览器未授权剪贴板写入，可直接阅读仓库内 skills/pb-create-topic/SKILL.md。');
    }
  };

  useEffect(() => {
    if (!open) return;
    setErr(null);
    setFormKind('benchmark');
    let seq = 1;
    let nextId = 'L01';
    while (bundle.topics.some((t) => t.id.toLowerCase() === nextId.toLowerCase())) {
      seq += 1;
      nextId = `L${String(seq).padStart(2, '0')}`;
    }
    setFormId(nextId);
  }, [open, bundle.topics]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const kindMeta = TOPIC_KINDS[formKind];
      const topic: Topic = {
        id: formId.trim(),
        ...(formKind !== 'benchmark' ? { kind: formKind } : {}),
        title: formTitle.trim(),
        brief: formSummary.trim() || `${formTitle.trim()}（本地私有课题）`,
        summary: formSummary.trim() || `${formTitle.trim()}（本地私有课题）`,
        subject: kindMeta.defaultSubject,
        trackAxis: kindMeta.defaultTrackAxis,
        coreGoals: ['按题面交付可验证成果，支持同题双作品并排或拉帘对照。'],
        rankingRules: ['先过 P0 门槛，再按 100 分细则独立计榜。'],
        materials: [{ name: '本地题面与提示词', usage: '受试组合初始输入', note: '本地工作区' }],
        selfEvalSteps: [
          { title: '创建隔离目录', detail: '用 Git Worktree 或拷贝目录隔离受试组合。' },
          { title: '投喂初始 Prompt', detail: '复制本题 Prompt 启动 ACP / CLI 组合。' },
          { title: '留存作品与评分', detail: '保存截图或活作品，缺失字段保持「未记录」。' },
        ],
        sharedP0: ['交付物可正常运行，无阻断性错误。', '390px 手机视口零横向溢出。'],
        doNot: ['禁止以虚构成绩代替真实运行结果。'],
        displayOnlyMetrics: ['耗时', '花费（USD）', '用户追问轮次'],
        protocol: ['同题单档内可比；未知字段统一标「未记录」。'],
        tracks: [
          {
            id: 'S',
            label: 'S · 标准交付',
            shortLabel: '标准 S',
            budget: '1 轮初始 Prompt',
            description: '统一初始提示词，评测一次交付质量。',
            prompt:
              formPrompt.trim() ||
              `请完成本地课题 ${formId.trim()}「${formTitle.trim()}」，确保在桌面与 390px 手机端均可顺畅使用。`,
          },
        ],
      };
      const res = await saveLocalTopic(topic);
      setFormTitle('');
      setFormSummary('');
      setFormPrompt('');
      await onSaved(res.topic.id);
      onClose();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : String(e2));
    } finally {
      setBusy(false);
    }
  };

  const handleSample = async () => {
    setBusy(true);
    setErr(null);
    try {
      const sample = createSampleLocalTopic(bundle.topics.map((t) => t.id));
      const res = await saveLocalTopic(sample);
      await onSaved(res.topic.id);
      onClose();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : String(e2));
    } finally {
      setBusy(false);
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setErr(null);
    try {
      const parsed = JSON.parse(await file.text()) as Topic;
      const res = await saveLocalTopic(parsed);
      await onSaved(res.topic.id);
      onClose();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : String(e2));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalFrame
      open={open}
      title="新建本地课题"
      subtitle="真写入 local-workspace/topics/*.json，与公开课题同架共存，默认不进入公开站"
      maxWidthClass="max-w-xl"
      onClose={onClose}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={handleSample}
            className="pb-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            <FolderPlus className="h-3.5 w-3.5" />
            <span>一键写入示例课题 ({formId})</span>
          </button>

          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImport}
            className="hidden"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => fileRef.current?.click()}
            className="pb-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>导入 JSON 课题</span>
          </button>

          <button
            type="button"
            onClick={handleCopyCreatePrompt}
            className="pb-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer"
            title="复制后直接发给 Antigravity / Cursor / Claude Code / Codex 即可帮你写课题 JSON 并校验"
          >
            {copiedPrompt ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            <span>{copiedPrompt ? '已复制出题提示词' : '复制给 Agent 出题'}</span>
          </button>
        </div>

        {err && (
          <div
            className="rounded px-3.5 py-2.5 text-xs"
            style={{
              backgroundColor: 'var(--fail-bg)',
              color: 'var(--fail-ink)',
              border: '1px solid var(--fail-border)',
            }}
          >
            {err}
          </div>
        )}

        <form onSubmit={handleCreate} className="space-y-3.5">
          <div className="space-y-1.5">
            <span className="text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
              课题形态
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(['benchmark', 'collaboration', 'solutions'] as const).map((k) => {
                const meta = TOPIC_KINDS[k];
                const active = formKind === k;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setFormKind(k)}
                    className="px-2.5 py-2 text-left cursor-pointer transition-colors"
                    style={{
                      borderRadius: 'var(--radius-md)',
                      border: 'var(--border-w) solid var(--border-card)',
                      backgroundColor: active ? 'var(--accent-primary)' : 'var(--bg-surface)',
                      color: active ? 'var(--accent-ink)' : 'var(--ink-primary)',
                    }}
                  >
                    <div className="text-xs font-bold">{meta.label}</div>
                    <div className="text-[11px] opacity-75 mt-0.5 line-clamp-1">
                      {meta.worksLabel} · {meta.analysisLabel}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                课题编号 *
              </span>
              <input
                type="text"
                required
                value={formId}
                onChange={(e) => setFormId(e.target.value)}
                className="w-full px-3 py-2 font-mono-tabular text-sm"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--ink-primary)',
                  border: 'var(--border-w) solid var(--border-card)',
                  borderRadius: 'var(--radius-md)',
                }}
              />
            </label>

            <label className="block space-y-1 sm:col-span-2">
              <span className="text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                课题名称 *
              </span>
              <input
                type="text"
                required
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="如：SQL 慢查询可视化面板"
                className="w-full px-3 py-2 text-sm"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--ink-primary)',
                  border: 'var(--border-w) solid var(--border-card)',
                  borderRadius: 'var(--radius-md)',
                }}
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
              一句话简介
            </span>
            <input
              type="text"
              value={formSummary}
              onChange={(e) => setFormSummary(e.target.value)}
              placeholder="说明这道题主要考什么实际交付能力…"
              className="w-full px-3 py-2 text-sm"
              style={{
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--ink-primary)',
                border: 'var(--border-w) solid var(--border-card)',
                borderRadius: 'var(--radius-md)',
              }}
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
              S 档初始 Prompt
            </span>
            <textarea
              rows={4}
              value={formPrompt}
              onChange={(e) => setFormPrompt(e.target.value)}
              placeholder="写下投喂给各 ACP / CLI 组合的统一初始 Prompt…"
              className="w-full px-3 py-2 text-sm"
              style={{
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--ink-primary)',
                border: 'var(--border-w) solid var(--border-card)',
                borderRadius: 'var(--radius-md)',
              }}
            />
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="pb-btn-secondary px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={busy}
              className="pb-btn-primary px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {busy ? '正在写入…' : '保存到本地题库'}
            </button>
          </div>
        </form>
      </div>
    </ModalFrame>
  );
};

/* =========================================================================
   2. Export Public Bundle Modal (M1 Real Sanitized Export)
   ========================================================================= */

export const ExportPublicModal: React.FC<{
  open: boolean;
  bundle: ContentBundle;
  onClose: () => void;
}> = ({ open, bundle, onClose }) => {
  const [selectedIds, setSelectedIds] = useState<string[]>(
    () => bundle.workbench?.publishTopics ?? []
  );
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [result, setResult] = useState<ExportPublicResult | null>(null);

  useEffect(() => {
    if (open) {
      setSelectedIds(bundle.workbench?.publishTopics ?? []);
      setErr(null);
      setResult(null);
    }
  }, [open, bundle.workbench]);

  const toggleId = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleExport = async () => {
    setBusy(true);
    setErr(null);
    try {
      const res = await exportPublicBundle(selectedIds);
      setResult(res);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : String(e2));
    } finally {
      setBusy(false);
    }
  };

  const downloadJson = () => {
    if (!result) return;
    const blob = new Blob([JSON.stringify(result.bundle, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `personalbench-public-${result.topicCount}topics.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <ModalFrame
      open={open}
      title="导出脱敏公开包"
      subtitle="按白名单导出至 local-workspace/exported-public/content.json，绝不改写原 publish.json"
      maxWidthClass="max-w-xl"
      onClose={onClose}
    >
      <div className="space-y-4">
        <div
          className="divide-y overflow-hidden"
          style={{
            border: 'var(--border-w) solid var(--border-card)',
            borderRadius: 'var(--radius-md)',
            borderColor: 'var(--border-card)',
          }}
        >
          {bundle.topics.filter((t) => !t.isDemo).map((topic) => {
            const checked = selectedIds.includes(topic.id);
            return (
              <label
                key={topic.id}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 cursor-pointer hover:bg-[var(--bg-hover)]"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleId(topic.id)}
                    className="h-4 w-4 cursor-pointer"
                  />
                  <span className="font-mono-tabular text-xs font-bold">{topic.id}</span>
                  <span className="text-sm font-semibold truncate">{topic.title}</span>
                  {topic.source === 'local' && (
                    <span
                      className="px-1.5 py-0.5 text-[10px] font-bold shrink-0"
                      style={{
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: 'var(--local-bg)',
                        color: 'var(--local-ink)',
                      }}
                    >
                      本地
                    </span>
                  )}
                </div>
                <span className="font-mono-tabular text-xs opacity-70 shrink-0">
                  {topic.tracks.length} 档
                </span>
              </label>
            );
          })}
        </div>

        <div className="text-xs space-y-1.5" style={{ color: 'var(--ink-secondary)' }}>
          <div className="flex items-center gap-1.5 font-semibold" style={{ color: 'var(--pass-ink)' }}>
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>自动脱敏审计保障</span>
          </div>
          <p className="flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 opacity-70" />
            未勾选课题连 ID 与标题都不带出；自动剥离 `workbench`、`source` 与 `withheld` 评语。
          </p>
        </div>

        {err && (
          <div
            className="rounded px-3.5 py-2 text-xs"
            style={{
              backgroundColor: 'var(--fail-bg)',
              color: 'var(--fail-ink)',
              border: '1px solid var(--fail-border)',
            }}
          >
            {err}
          </div>
        )}

        {result && (
          <div
            className="rounded p-3.5 space-y-2 text-xs"
            style={{
              backgroundColor: 'var(--pass-bg)',
              color: 'var(--pass-ink)',
              border: '1px solid var(--pass-border)',
            }}
          >
            <div className="font-bold">
              已落盘（{result.topicCount} 题 · {(result.byteLength / 1024).toFixed(1)} KB）
            </div>
            <div className="font-mono-tabular break-all opacity-90">{result.outputFile}</div>
            <button
              type="button"
              onClick={downloadJson}
              className="pb-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>下载 content.json 核验</span>
            </button>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 pt-1">
          <span className="font-mono-tabular text-xs" style={{ color: 'var(--ink-muted)' }}>
            已选 {selectedIds.length} / {bundle.topics.filter((t) => !t.isDemo).length} 题（内置结构示例已自动排除）
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="pb-btn-secondary px-3 py-1.5 text-xs font-semibold cursor-pointer"
            >
              清空
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleExport}
              className="pb-btn-primary inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              <PackageCheck className="h-3.5 w-3.5" />
              <span>{busy ? '导出中…' : '生成脱敏公开包'}</span>
            </button>
          </div>
        </div>
      </div>
    </ModalFrame>
  );
};

/* =========================================================================
   3. Local Run Add-on Modal (M3 Interactive Demo Bound to Current Topic)
   ========================================================================= */

type PulsePhase = 'read' | 'edit' | 'verify' | 'retry';

const PRESETS: Array<{
  id: string;
  name: string;
  protocol: 'ACP' | 'CLI';
  cmd: string;
  profile: PulsePhase[];
}> = [
  {
    id: 'claude-acp',
    name: 'Claude Code',
    protocol: 'ACP',
    cmd: 'acp-spawn claude-code --stdio --sandbox worktree',
    profile: ['read', 'read', 'edit', 'edit', 'verify', 'edit', 'verify'],
  },
  {
    id: 'codex-cli',
    name: 'Codex CLI',
    protocol: 'CLI',
    cmd: 'codex exec --full-auto --json -C ./worktree',
    profile: ['read', 'edit', 'edit', 'verify', 'retry', 'edit', 'verify'],
  },
  {
    id: 'gemini-acp',
    name: 'Gemini CLI',
    protocol: 'ACP',
    cmd: 'acp-spawn gemini --stdio --approval workspace-only',
    profile: ['read', 'read', 'read', 'edit', 'edit', 'verify', 'verify'],
  },
];

const PHASE_META: Record<PulsePhase, { label: string; color: string; event: string }> = {
  read: { label: '阅读探索', color: '#3b82f6', event: 'fs/read_text_file · 扫描题面与材料' },
  edit: { label: '编写代码', color: '#141413', event: 'fs/write_text_file · 实现核心页面' },
  verify: { label: '运行验证', color: '#0f766e', event: 'terminal/exec · typecheck 与 390px 检查' },
  retry: { label: '报错返工', color: '#dc2626', event: 'stderr · 捕获断言错误并修复' },
};

export const LocalRunAddonModal: React.FC<{
  open: boolean;
  topic?: Topic;
  trackId: string;
  onClose: () => void;
}> = ({ open, topic, trackId, onClose }) => {
  const [selected, setSelected] = useState<string[]>(['claude-acp', 'codex-cli', 'gemini-acp']);
  const [isolation, setIsolation] = useState<'worktree' | 'copy'>('worktree');
  const [running, setRunning] = useState(false);
  const [runs, setRuns] = useState<
    Array<{ id: string; name: string; protocol: 'ACP' | 'CLI'; step: number; sec: number; done: boolean; logs: string[]; profile: PulsePhase[] }>
  >([]);

  useEffect(() => {
    if (!open) {
      setRunning(false);
    }
  }, [open]);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setRuns((prev) => {
        let allDone = true;
        const next = prev.map((r, idx) => {
          if (r.done) return r;
          const adv = (r.sec + idx) % 2 === 0;
          const nextStep = adv ? Math.min(r.profile.length, r.step + 1) : r.step;
          const done = nextStep >= r.profile.length;
          if (!done) allDone = false;
          const ph = r.profile[Math.min(nextStep - 1, r.profile.length - 1)] ?? 'read';
          return {
            ...r,
            step: nextStep,
            sec: r.sec + 1,
            done,
            logs:
              adv && nextStep > r.step
                ? [...r.logs, `[${String(r.sec + 1).padStart(2, '0')}s] [${r.protocol}] ${PHASE_META[ph].event}`]
                : r.logs,
          };
        });
        if (allDone) setRunning(false);
        return next;
      });
    }, 550);
    return () => window.clearInterval(timer);
  }, [running]);

  const startDemo = () => {
    const picked = PRESETS.filter((p) => selected.includes(p.id));
    if (picked.length === 0) return;
    setRuns(
      picked.map((p) => ({
        id: p.id,
        name: p.name,
        protocol: p.protocol,
        step: 1,
        sec: 1,
        done: false,
        profile: p.profile,
        logs: [
          `[00s] [sandbox] 创建 ${isolation === 'worktree' ? 'Git Worktree' : '独立拷贝目录'} (${topic?.id ?? ''}-${trackId})`,
          `[01s] [${p.protocol}] ${p.cmd}`,
        ],
      }))
    );
    setRunning(true);
  };

  return (
    <ModalFrame
      open={open}
      title={`工具箱 · 本机运行 (${topic?.id ?? ''} · ${trackId} 档)`}
      subtitle="M3 交互流程原型：前端模拟 ACP / CLI 施工心电图，不调用真实子进程"
      maxWidthClass="max-w-3xl"
      onClose={onClose}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => {
              const on = selected.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() =>
                    setSelected((prev) =>
                      prev.includes(p.id) ? prev.filter((x) => x !== p.id) : [...prev, p.id]
                    )
                  }
                  className="px-3 py-1.5 text-xs font-semibold cursor-pointer"
                  style={{
                    borderRadius: 'var(--radius-md)',
                    border: 'var(--border-w) solid var(--border-card)',
                    backgroundColor: on ? 'var(--accent-primary)' : 'var(--bg-surface)',
                    color: on ? 'var(--accent-ink)' : 'var(--ink-secondary)',
                  }}
                >
                  {p.name} ({p.protocol})
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setIsolation((v) => (v === 'worktree' ? 'copy' : 'worktree'))}
            className="pb-btn-secondary inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
          >
            <GitBranch className="h-3.5 w-3.5" />
            <span>隔离：{isolation === 'worktree' ? 'Git Worktree' : '目录拷贝'}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap gap-3" style={{ color: 'var(--ink-muted)' }}>
            {Object.entries(PHASE_META).map(([k, m]) => (
              <span key={k} className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: m.color }} />
                {m.label}
              </span>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {running ? (
              <button
                type="button"
                onClick={() => setRunning(false)}
                className="pb-btn-secondary inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold cursor-pointer"
              >
                <Square className="h-3.5 w-3.5" />
                暂停
              </button>
            ) : (
              <button
                type="button"
                disabled={selected.length === 0}
                onClick={startDemo}
                className="pb-btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>{runs.length > 0 ? '重新启动观战' : '启动并行观战演示'}</span>
              </button>
            )}
            {runs.length > 0 && !running && (
              <button
                type="button"
                onClick={() => setRuns([])}
                className="pb-btn-secondary p-1.5 cursor-pointer"
                title="重置"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {runs.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {runs.map((r) => (
              <div
                key={r.id}
                className="p-3.5 space-y-2.5"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  border: '1px solid var(--border-card)',
                  borderRadius: 'var(--radius-md)',
                }}
              >
                <div className="flex items-center justify-between text-xs font-bold">
                  <span>{r.name}</span>
                  <span className="font-mono-tabular">{r.sec}s</span>
                </div>
                <div className="grid grid-cols-7 gap-1 h-2">
                  {r.profile.map((ph, idx) => (
                    <div
                      key={idx}
                      className="rounded-sm transition-colors"
                      style={{
                        backgroundColor: idx < r.step ? PHASE_META[ph].color : 'var(--border-hairline)',
                      }}
                    />
                  ))}
                </div>
                <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                  {r.done ? '交付完成（待评分，不顶替 0 分）' : '实时执行中…'}
                </div>
                <pre
                  className="m-0 max-h-24 overflow-auto text-[10.5px] font-mono-tabular p-2 rounded whitespace-pre-wrap"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--ink-secondary)',
                    border: '1px solid var(--border-hairline)',
                  }}
                >
                  {r.logs.join('\n')}
                </pre>
              </div>
            ))}
          </div>
        )}
      </div>
    </ModalFrame>
  );
};

/* =========================================================================
   4. Compare Add-on Overlay (Blind PK / Curtain Slider — Clean Overlay)
   ========================================================================= */

export const CompareAddonModal: React.FC<{
  open: boolean;
  bundle: ContentBundle;
  topicId: string;
  trackId: string;
  mode: 'blind' | 'curtain';
  onClose: () => void;
  onInspectRun: (topicId: string, trackId: string, runId: string) => void;
}> = ({ open, bundle, topicId, trackId, mode, onClose, onInspectRun }) => {
  const topic = useMemo(
    () => bundle.topics.find((t) => t.id === topicId) ?? bundle.topics[0],
    [bundle.topics, topicId]
  );
  const track = useMemo(
    () => (topic ? resolveTrack(topic, trackId, bundle.releases) : undefined),
    [topic, trackId, bundle.releases]
  );
  const release = useMemo(
    () => (topic && track ? getReleaseForTrack(bundle, topic.id, track.id) : undefined),
    [bundle, topic, track]
  );
  const { activeSet } = useMemo(() => resolveActiveScoringSet(release), [release]);
  const ranked = useMemo(
    () => (release ? getRankedRuns(release, activeSet?.id) : []),
    [release, activeSet?.id]
  );

  const [pairIds, setPairIds] = useState<[string, string]>(() => [
    ranked[0]?.run.id ?? '',
    ranked[1]?.run.id ?? '',
  ]);

  useEffect(() => {
    if (ranked.length >= 2) {
      setPairIds([ranked[0].run.id, ranked[1].run.id]);
    }
  }, [topicId, trackId, open]);

  if (!open || !topic || !track || !release || ranked.length < 2) return null;

  const runA = ranked.find((r) => r.run.id === pairIds[0])?.run ?? ranked[0].run;
  const runB =
    ranked.find((r) => r.run.id === pairIds[1] && r.run.id !== runA.id)?.run ??
    ranked.find((r) => r.run.id !== runA.id)?.run ??
    ranked[1].run;

  return (
    <ModalFrame
      open={open}
      title={mode === 'blind' ? `工具箱 · 盲测 PK (${topic.id}-${track.id})` : `工具箱 · 作品对比 (${topic.id}-${track.id})`}
      subtitle="独立沉浸画布，用完即关，不打扰主展厅浏览"
      maxWidthClass="max-w-6xl"
      onClose={onClose}
    >
      <CompareWorkbench
        key={`${topic.id}-${track.id}-${mode}`}
        topic={topic}
        track={track}
        release={release}
        activeSet={activeSet}
        runA={runA}
        runB={runB}
        initialBlind={mode === 'blind'}
        initialViewMode={mode === 'curtain' ? 'curtain' : 'side-by-side'}
        onChangePair={(a, b) => setPairIds([a, b])}
        onInspectRun={(run) => {
          onClose();
          onInspectRun(topic.id, track.id, run.id);
        }}
      />
    </ModalFrame>
  );
};

/* =========================================================================
   5. Agent Prompts & Skill Kit Modal (Copy-ready Prompts for Any Agent)
   ========================================================================= */

export const AgentPromptModal: React.FC<{
  open: boolean;
  bundle: ContentBundle;
  topicId: string;
  trackId: string;
  onClose: () => void;
}> = ({ open, bundle, topicId, trackId, onClose }) => {
  const topic = useMemo(
    () => bundle.topics.find((t) => t.id === topicId) ?? bundle.topics[0],
    [bundle.topics, topicId]
  );
  const track = useMemo(
    () => (topic ? resolveTrack(topic, trackId, bundle.releases) : undefined),
    [topic, trackId, bundle.releases]
  );
  const release = useMemo(
    () => (topic && track ? getReleaseForTrack(bundle, topic.id, track.id) : undefined),
    [bundle, topic, track]
  );

  const packs = useMemo(
    () => (topic && track ? buildTopicAgentPromptPacks(bundle, topic, track, release) : []),
    [bundle, topic, track, release]
  );

  const [stage, setStage] = useState<AgentPromptStage>('add-run');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open) {
      setStage('add-run');
      setCopied(false);
    }
  }, [open, topicId, trackId]);

  if (!open || !topic || !track || packs.length === 0) return null;

  const activePack = packs.find((p) => p.stage === stage) ?? packs[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activePack.prompt);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard denial
    }
  };

  return (
    <ModalFrame
      open={open}
      title={`工具箱 · Agent 协作提示词 (${topic.id}-${track.id})`}
      subtitle="粘贴给任意 Agent（Antigravity / Cursor / Claude Code / Codex），落盘后页面自动热更新"
      maxWidthClass="max-w-3xl"
      onClose={onClose}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap gap-1.5">
          {packs.map((pack) => {
            const active = pack.stage === activePack.stage;
            return (
              <button
                key={pack.stage}
                type="button"
                onClick={() => {
                  setStage(pack.stage);
                  setCopied(false);
                }}
                className="px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors"
                style={{
                  borderRadius: 'var(--radius-md)',
                  border: 'var(--border-w) solid var(--border-card)',
                  backgroundColor: active ? 'var(--accent-primary)' : 'var(--bg-surface)',
                  color: active ? 'var(--accent-ink)' : 'var(--ink-secondary)',
                }}
              >
                {pack.title}
              </button>
            );
          })}
        </div>

        <div
          className="p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
          style={{
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--bg-subtle)',
            border: '1px solid var(--border-card)',
          }}
        >
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className="font-mono-tabular font-bold px-1.5 py-0.5"
                style={{
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: 'var(--pill-bg)',
                  color: 'var(--ink-primary)',
                }}
              >
                {activePack.skillName}
              </span>
              <span className="font-mono-tabular opacity-75">{activePack.skillPath}</span>
            </div>
            <p style={{ color: 'var(--ink-secondary)' }}>{activePack.summary}</p>
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="pb-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold cursor-pointer shrink-0"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? '已复制到剪贴板' : '复制完整提示词'}</span>
          </button>
        </div>

        <pre
          className="m-0 max-h-[46vh] overflow-auto p-4 text-xs font-mono-tabular leading-relaxed whitespace-pre-wrap"
          style={{
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--bg-surface)',
            color: 'var(--ink-primary)',
            border: '1px solid var(--border-card)',
          }}
        >
          {activePack.prompt}
        </pre>

        <div className="text-xs flex flex-wrap items-center justify-between gap-2" style={{ color: 'var(--ink-muted)' }}>
          <span>通用 Skill 包位于仓库 `skills/pb-*/SKILL.md`，可直接装进常用 Agent。</span>
          <span className="font-mono-tabular">校验命令：node scripts/pb-validate.mjs</span>
        </div>
      </div>
    </ModalFrame>
  );
};
