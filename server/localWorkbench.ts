import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { sanitizeBlueprintSvg } from '../scripts/lib/svg-sanitize.mjs';

export interface LocalWorkspacePaths {
  workspaceRoot: string;
  topicsDir: string;
  releasesDir: string;
  artifactsDir: string;
  exportDir: string;
}

export function resolveLocalWorkspacePaths(contentDir: string): LocalWorkspacePaths {
  const workspaceRoot = path.resolve(contentDir, 'local-workspace');
  return {
    workspaceRoot,
    topicsDir: path.join(workspaceRoot, 'topics'),
    releasesDir: path.join(workspaceRoot, 'releases'),
    artifactsDir: path.join(workspaceRoot, 'artifacts'),
    exportDir: path.join(workspaceRoot, 'exported-public'),
  };
}

const LOCAL_ARTIFACT_MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.woff2': 'font/woff2',
};

function sanitizeCommentValue(val: unknown): string | undefined {
  if (typeof val === 'string') {
    const t = val.trim();
    return t || undefined;
  }
  if (val && typeof val === 'object') {
    const obj = val as { text?: unknown; withheld?: unknown };
    if (obj.withheld === true) return undefined;
    if (typeof obj.text === 'string' && obj.text.trim()) return obj.text.trim();
  }
  return undefined;
}

function sanitizeLocalDimension(dim: Record<string, unknown>): Record<string, unknown> {
  const comment = sanitizeCommentValue(dim.comment);
  const rawItems = Array.isArray(dim.items) ? dim.items : undefined;
  const items = rawItems
    ? rawItems
        .filter((it): it is Record<string, unknown> => Boolean(it && typeof it === 'object'))
        .map(sanitizeLocalDimension)
    : undefined;
  return {
    id: String(dim.id ?? ''),
    label: String(dim.label ?? ''),
    max: Number(dim.max ?? 0),
    score: Number(dim.score ?? 0),
    ...(comment ? { comment } : {}),
    ...(items && items.length > 0 ? { items } : {}),
  };
}

function normalizeArtifactSrc(rawSrc: unknown): string {
  const src = String(rawSrc ?? '').trim();
  if (!src) return '';
  if (
    src.startsWith('http://') ||
    src.startsWith('https://') ||
    src.startsWith('/local-artifacts/') ||
    src.startsWith('/artifacts/') ||
    src.startsWith('/live-demo/') ||
    src.startsWith('./')
  ) {
    return src;
  }
  const trimmed = src.replace(/^\/+/, '').replace(/^artifacts\//, '');
  return `/local-artifacts/${trimmed}`;
}

function normalizeLocalArtifact(raw: Record<string, unknown>): Record<string, unknown> {
  const type = String(raw.type ?? '');
  if (type === 'image-sequence' && Array.isArray(raw.frames)) {
    return {
      ...raw,
      frames: raw.frames.map((frame) => {
        if (!frame || typeof frame !== 'object') return frame;
        const f = frame as Record<string, unknown>;
        return { ...f, src: normalizeArtifactSrc(f.src) };
      }),
    };
  }
  if (type === 'image' || type === 'video' || type === 'live-preview') {
    return {
      ...raw,
      src: normalizeArtifactSrc(raw.src),
      ...(raw.poster ? { poster: normalizeArtifactSrc(raw.poster) } : {}),
    };
  }
  return raw;
}

export function readLocalReleases(contentDir: string): Record<string, unknown>[] {
  const { releasesDir } = resolveLocalWorkspacePaths(contentDir);
  if (!fs.existsSync(releasesDir)) return [];

  const entries = fs.readdirSync(releasesDir, { withFileTypes: true });
  const releases: Record<string, unknown>[] = [];
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.json')) continue;
    const fullPath = path.join(releasesDir, entry.name);
    try {
      const raw = JSON.parse(fs.readFileSync(fullPath, 'utf-8')) as Record<string, unknown>;
      if (typeof raw.topicId !== 'string' || typeof raw.trackId !== 'string') continue;

      const rawRuns = Array.isArray(raw.runs) ? raw.runs : [];
      const runs = rawRuns
        .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
        .map((r) => {
          const rawArtifacts = Array.isArray(r.artifacts) ? r.artifacts : [];
          const artifacts = rawArtifacts
            .filter((a): a is Record<string, unknown> => Boolean(a && typeof a === 'object'))
            .map(normalizeLocalArtifact);

          const rawScores = Array.isArray(r.scores) ? r.scores : [];
          const scores = rawScores
            .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
            .map((s) => {
              const impression = sanitizeCommentValue(s.impression);
              const rawDims = Array.isArray(s.dimensions) ? s.dimensions : [];
              return {
                setId: String(s.setId ?? ''),
                total: Number(s.total ?? 0),
                ...(typeof s.rankInSet === 'number' ? { rankInSet: s.rankInSet } : {}),
                ...(typeof s.headline === 'string' && s.headline.trim()
                  ? { headline: s.headline.trim() }
                  : {}),
                ...(impression ? { impression } : {}),
                dimensions: rawDims
                  .filter((d): d is Record<string, unknown> => Boolean(d && typeof d === 'object'))
                  .map(sanitizeLocalDimension),
              };
            });

          const displayOnly = (r.displayOnly && typeof r.displayOnly === 'object'
            ? r.displayOnly
            : {}) as Record<string, unknown>;

          return {
            id: String(r.id ?? ''),
            combo: String(r.combo ?? r.id ?? '未命名交付'),
            harness: typeof r.harness === 'string' ? r.harness : null,
            model: typeof r.model === 'string' ? r.model : null,
            reasoningTier: typeof r.reasoningTier === 'string' ? r.reasoningTier : null,
            runEnvironment: typeof r.runEnvironment === 'string' ? r.runEnvironment : null,
            ...(typeof r.modelSourceNote === 'string' && r.modelSourceNote.trim()
              ? { modelSourceNote: r.modelSourceNote.trim() }
              : {}),
            p0: typeof r.p0 === 'string' ? r.p0 : null,
            statusReason: typeof r.statusReason === 'string' ? r.statusReason : null,
            p0FailedItems: Array.isArray(r.p0FailedItems) ? r.p0FailedItems.map(String) : [],
            failureTags: Array.isArray(r.failureTags) ? r.failureTags.map(String) : [],
            displayOnly: {
              costUsd:
                typeof displayOnly.costUsd === 'number' || typeof displayOnly.costUsd === 'string'
                  ? displayOnly.costUsd
                  : null,
              timeImpl: typeof displayOnly.timeImpl === 'string' ? displayOnly.timeImpl : null,
              userRounds: typeof displayOnly.userRounds === 'number' ? displayOnly.userRounds : null,
              askedUser: typeof displayOnly.askedUser === 'boolean' ? displayOnly.askedUser : null,
              ...(typeof displayOnly.note === 'string' && displayOnly.note.trim()
                ? { note: displayOnly.note.trim() }
                : {}),
            },
            rawProcessPublic: Boolean(r.rawProcessPublic),
            artifacts,
            scores,
            ...(typeof r.approach === 'string' && r.approach.trim()
              ? { approach: r.approach.trim() }
              : {}),
            ...(typeof r.approachSummary === 'string' && r.approachSummary.trim()
              ? { approachSummary: r.approachSummary.trim() }
              : {}),
            ...(r.tradeoffs && typeof r.tradeoffs === 'object' ? { tradeoffs: r.tradeoffs } : {}),
            ...(Array.isArray(r.pipeline) ? { pipeline: r.pipeline } : {}),
          };
        });

      const scoringSets = Array.isArray(raw.scoringSets) ? raw.scoringSets : [];
      releases.push({
        id: String(raw.id ?? entry.name.replace(/\.json$/i, '')),
        topicId: raw.topicId,
        trackId: raw.trackId,
        status: raw.status === 'published' ? 'published' : 'draft',
        date: typeof raw.date === 'string' ? raw.date : new Date().toISOString().slice(0, 10),
        title: typeof raw.title === 'string' ? raw.title : `${raw.topicId}-${raw.trackId} 本地记录`,
        shortConclusion: typeof raw.shortConclusion === 'string' ? raw.shortConclusion : '',
        primarySetId: typeof raw.primarySetId === 'string' ? raw.primarySetId : null,
        rawProcessPublic: Boolean(raw.rawProcessPublic),
        scoringSets,
        runs,
        ...(Array.isArray(raw.knownDiscrepancies)
          ? { knownDiscrepancies: raw.knownDiscrepancies.map(String) }
          : {}),
      });
    } catch {
      // 忽略损坏的本地 release 文件，不阻塞工作台启动
    }
  }
  return releases.sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

function ensureDir(dir: string): void {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function isSafeTopicId(id: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$/.test(id);
}

export function readPublishWhitelist(contentDir: string): string[] {
  const publishPath = path.resolve(contentDir, 'publish.json');
  if (!fs.existsSync(publishPath)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(publishPath, 'utf-8')) as { topics?: unknown };
    if (!Array.isArray(parsed.topics)) return [];
    return parsed.topics.map((item) => String(item));
  } catch {
    return [];
  }
}

export function hydrateTopicVisualFields(
  topic: Record<string, unknown>,
  baseDir: string
): Record<string, unknown> {
  const next: Record<string, unknown> = { ...topic };
  let resolvedSvg: string | null = null;

  if (typeof next.coverSvg === 'string' && next.coverSvg.trim()) {
    resolvedSvg = sanitizeBlueprintSvg(next.coverSvg);
  }

  if (!resolvedSvg) {
    const coverRel =
      typeof next.cover === 'string' && next.cover.trim()
        ? next.cover.trim()
        : typeof next.id === 'string' && next.id.trim()
          ? `${next.id.trim()}.cover.svg`
          : '';
    if (coverRel) {
      const candidate = path.resolve(baseDir, coverRel);
      const safeBase = path.resolve(baseDir);
      if (
        (candidate === safeBase || candidate.startsWith(safeBase + path.sep)) &&
        fs.existsSync(candidate) &&
        fs.statSync(candidate).isFile()
      ) {
        resolvedSvg = sanitizeBlueprintSvg(fs.readFileSync(candidate, 'utf-8'));
      }
    }
  }

  if (resolvedSvg) {
    next.coverSvg = resolvedSvg;
  } else {
    delete next.coverSvg;
  }
  return next;
}

export function readLocalTopics(contentDir: string): Record<string, unknown>[] {
  const { topicsDir } = resolveLocalWorkspacePaths(contentDir);
  if (!fs.existsSync(topicsDir)) return [];

  const entries = fs.readdirSync(topicsDir, { withFileTypes: true });
  const topics: Record<string, unknown>[] = [];
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.json')) continue;
    const fullPath = path.join(topicsDir, entry.name);
    try {
      const parsed = JSON.parse(fs.readFileSync(fullPath, 'utf-8')) as Record<string, unknown>;
      if (typeof parsed.id === 'string' && typeof parsed.title === 'string') {
        topics.push({
          ...hydrateTopicVisualFields(parsed, topicsDir),
          source: 'local',
        });
      }
    } catch {
      // 忽略损坏的本地草稿文件，不阻塞工作台启动
    }
  }
  return topics.sort((a, b) => String(a.id).localeCompare(String(b.id), 'zh-CN'));
}

function stripInternalTopicFields(topic: Record<string, unknown>): Record<string, unknown> {
  const cleaned: Record<string, unknown> = { ...topic };
  delete cleaned.source;
  delete cleaned.isDemo;
  delete cleaned.inPublishWhitelist;
  delete cleaned.cover;
  return cleaned;
}

function normalizeIncomingTopic(raw: Record<string, unknown>): Record<string, unknown> {
  const id = String(raw.id ?? '').trim();
  const title = String(raw.title ?? '').trim();
  if (!isSafeTopicId(id)) {
    throw new Error('课题编号仅支持字母、数字、连字符或下划线（如 L01、MY-TASK），长度 1–32。');
  }
  if (!title) {
    throw new Error('请填写课题名称。');
  }

  const summary = String(raw.summary ?? '').trim() || `${title}（本地收录课题）`;
  const brief = String(raw.brief ?? '').trim() || summary;
  const subject = String(raw.subject ?? '').trim() || '模型 + Harness 组合';
  const trackAxis = String(raw.trackAxis ?? '').trim() || '单档 / 自由发挥';

  const rawTracks = Array.isArray(raw.tracks) ? raw.tracks : [];
  const tracks =
    rawTracks.length > 0
      ? rawTracks.map((tr: Record<string, unknown>, idx: number) => ({
          id: String(tr.id ?? `T${idx + 1}`).trim() || `T${idx + 1}`,
          label: String(tr.label ?? `分档 ${idx + 1}`).trim(),
          shortLabel: typeof tr.shortLabel === 'string' && tr.shortLabel.trim() ? tr.shortLabel.trim() : undefined,
          budget: typeof tr.budget === 'string' && tr.budget.trim() ? tr.budget.trim() : undefined,
          description: String(tr.description ?? '').trim() || '按题面与提示词完成交付。',
          promptNote: typeof tr.promptNote === 'string' && tr.promptNote.trim() ? tr.promptNote.trim() : undefined,
          prompt: String(tr.prompt ?? '').trim() || `请完成本地课题「${title}」，并附带可复核的交付证据。`,
          p0: Array.isArray(tr.p0) ? tr.p0.map(String).filter(Boolean) : undefined,
          p1: Array.isArray(tr.p1) ? tr.p1.map(String).filter(Boolean) : undefined,
          dimensions: Array.isArray(tr.dimensions) ? tr.dimensions : undefined,
        }))
      : [
          {
            id: 'S',
            label: 'S · 标准一轮交付',
            shortLabel: '标准档',
            budget: '1 轮初始 Prompt',
            description: '给出统一初始提示词，评测端到端交付质量。',
            prompt: `请完成课题 ${id}「${title}」，交付可运行成果与说明文档。`,
          },
        ];

  const asStringList = (val: unknown, fallback: string[]): string[] => {
    if (!Array.isArray(val)) return fallback;
    const cleaned = val.map((x) => String(x).trim()).filter(Boolean);
    return cleaned.length > 0 ? cleaned : fallback;
  };

  const sharedDimensions = Array.isArray(raw.sharedDimensions) && raw.sharedDimensions.length > 0
    ? raw.sharedDimensions
    : [
        { id: 'delivery', label: '核心交付完成度', max: 40, rule: '满足题面核心功能与基本可用性。' },
        { id: 'craft', label: '交互与细节品质', max: 30, rule: '界面/代码可读性、边界处理与整体完成度。' },
        { id: 'repro', label: '可复现与可接手性', max: 30, rule: '工程结构清晰，能够按说明独立复测。' },
      ];

  const sanitizedCoverSvg =
    typeof raw.coverSvg === 'string' && raw.coverSvg.trim()
      ? sanitizeBlueprintSvg(raw.coverSvg)
      : null;

  return {
    id,
    title,
    brief,
    ...(typeof raw.tagline === 'string' && raw.tagline.trim() ? { tagline: raw.tagline.trim() } : {}),
    ...(Array.isArray(raw.highlights) && raw.highlights.length > 0 ? { highlights: raw.highlights } : {}),
    ...(raw.quickSpec && typeof raw.quickSpec === 'object' ? { quickSpec: raw.quickSpec } : {}),
    ...(typeof raw.cover === 'string' && raw.cover.trim() ? { cover: raw.cover.trim() } : {}),
    ...(sanitizedCoverSvg ? { coverSvg: sanitizedCoverSvg } : {}),
    subtitle: typeof raw.subtitle === 'string' && raw.subtitle.trim() ? raw.subtitle.trim() : undefined,
    version: typeof raw.version === 'string' && raw.version.trim() ? raw.version.trim() : 'local-v0.1',
    subject,
    trackAxis,
    summary,
    briefBlocks: Array.isArray(raw.briefBlocks) ? raw.briefBlocks : undefined,
    coreGoals: asStringList(raw.coreGoals, ['按题面完成可验证的实际交付，并能与同题其他组合并排对照。']),
    rankingRules: asStringList(raw.rankingRules, ['先过 P0 门槛，再按 100 分公开细则独立计分排序。']),
    materials: Array.isArray(raw.materials) && raw.materials.length > 0
      ? raw.materials
      : [{ name: '本地题面与初始 Prompt', usage: '作为受试组合的唯一初始输入', note: '本地课题' }],
    selfEvalSteps: Array.isArray(raw.selfEvalSteps) && raw.selfEvalSteps.length > 0
      ? raw.selfEvalSteps
      : [
          { title: '准备隔离工作区', detail: '为每个待测模型 + Harness 组合建立独立目录或 Git Worktree。' },
          { title: '投喂初始 Prompt', detail: '复制本页对应分档的初始 Prompt 启动 ACP / CLI 组合。' },
          { title: '采集交付作品', detail: '留存截图、录屏、静态构建或命令日志，避免事后口头追记。' },
          { title: '独立对照与打分', detail: '先核验 P0，再对照评分细则逐项打分，缺失字段统一留空标「未记录」。' },
        ],
    sharedP0: asStringList(raw.sharedP0, ['能够按说明运行或打开交付物，无阻断性崩溃。']),
    sharedP1: asStringList(raw.sharedP1, ['在 390px 窄屏或目标环境下保持基本可用。']),
    doNot: asStringList(raw.doNot, ['禁止伪造测试结果或用虚构输出替代真实交付。']),
    sharedDimensions,
    displayOnlyMetrics: asStringList(raw.displayOnlyMetrics, ['耗时', '花费（USD）', '用户追问轮次']),
    protocol: asStringList(raw.protocol, ['同题单档内可比；缺失模型、推理档或运行环境时标「未记录」。']),
    tracks,
  };
}

function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > 2 * 1024 * 1024) {
        reject(new Error('请求体超过 2MB 限制'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf-8').trim();
        resolve(text ? (JSON.parse(text) as Record<string, unknown>) : {});
      } catch (err) {
        reject(new Error(`JSON 解析失败：${String(err)}`));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, statusCode: number, data: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data, null, 2));
}

interface DemoTheme {
  title: string;
  subtitle: string;
  accent: string;
  bg: string;
  surface: string;
  ink: string;
  muted: string;
  border: string;
  layoutNote: string;
  rows: Array<{ combo: string; harness: string; p0: 'PASS' | 'FAIL'; total: number; craft: number; ia: number; note: string }>;
}

const LIVE_DEMO_THEMES: DemoTheme[] = [
  {
    title: 'EvalBoard · 高密度指标视图（交互演示）',
    subtitle: '风格样本 A：紧凑指标条 + 快捷排序 + 高信息密度',
    accent: '#0f766e',
    bg: '#f4f7f6',
    surface: '#ffffff',
    ink: '#0f172a',
    muted: '#475569',
    border: '#cbd5e1',
    layoutNote: '紧凑数据面板布局 · 支持点击表头切换排序与筛选',
    rows: [
      { combo: 'Model Alpha · Harness A', harness: 'CLI-A', p0: 'PASS', total: 93, craft: 28, ia: 34, note: '示例数据：交互响应快，筛选直观' },
      { combo: 'Model Beta · Harness B', harness: 'ACP-B', p0: 'PASS', total: 88, craft: 26, ia: 31, note: '示例数据：细节略保守但稳定' },
      { combo: 'Model Gamma · Harness C', harness: 'CLI-C', p0: 'PASS', total: 82, craft: 24, ia: 29, note: '示例数据：移动端卡片紧凑' },
    ],
  },
  {
    title: 'PaperBench · 纸感编辑视图（交互演示）',
    subtitle: '风格样本 B：暖灰纸底、细边框、炭黑强调、等宽数字',
    accent: '#141413',
    bg: '#f6f5f1',
    surface: '#ffffff',
    ink: '#141413',
    muted: '#57554e',
    border: '#dcdad1',
    layoutNote: '克制纸感编辑排布 · 点击任意行展开证据明细',
    rows: [
      { combo: 'Model Alpha · Harness A', harness: 'CLI-A', p0: 'PASS', total: 93, craft: 29, ia: 33, note: '示例数据：视觉克制，层级清晰' },
      { combo: 'Model Beta · Harness B', harness: 'ACP-B', p0: 'PASS', total: 88, craft: 27, ia: 31, note: '示例数据：对比操作顺手' },
      { combo: 'Model Gamma · Harness C', harness: 'CLI-C', p0: 'PASS', total: 82, craft: 23, ia: 29, note: '示例数据：缺少空态说明' },
    ],
  },
  {
    title: 'BenchSpec · 工程手册风视图（交互演示）',
    subtitle: '风格样本 C：等宽索引、强结构分隔、极速导航',
    accent: '#1d4ed8',
    bg: '#f8fafc',
    surface: '#ffffff',
    ink: '#111827',
    muted: '#4b5563',
    border: '#d1d5db',
    layoutNote: '工程规格手册风 · 支持分档切换与明细展开',
    rows: [
      { combo: 'Model Alpha · Harness A', harness: 'CLI-A', p0: 'PASS', total: 93, craft: 27, ia: 35, note: '示例数据：代码结构干净易接手' },
      { combo: 'Model Beta · Harness B', harness: 'ACP-B', p0: 'PASS', total: 88, craft: 25, ia: 32, note: '示例数据：指标条对齐精准' },
      { combo: 'Model Gamma · Harness C', harness: 'CLI-C', p0: 'PASS', total: 82, craft: 24, ia: 28, note: '示例数据：配色素朴' },
    ],
  },
  {
    title: 'ArenaDeck · 卡片聚焦视图（交互演示）',
    subtitle: '风格样本 D：大字号得分卡、醒目状态胶囊与对照入口',
    accent: '#b45309',
    bg: '#faf8f4',
    surface: '#ffffff',
    ink: '#1c1917',
    muted: '#57534e',
    border: '#e7e5e4',
    layoutNote: '卡片化大字号阅读 · 强调首屏短结论',
    rows: [
      { combo: 'Model Alpha · Harness A', harness: 'CLI-A', p0: 'PASS', total: 93, craft: 28, ia: 32, note: '示例数据：结论直给，首屏清晰' },
      { combo: 'Model Beta · Harness B', harness: 'ACP-B', p0: 'PASS', total: 88, craft: 26, ia: 30, note: '示例数据：窄屏自动折行' },
      { combo: 'Model Gamma · Harness C', harness: 'CLI-C', p0: 'PASS', total: 82, craft: 22, ia: 28, note: '示例数据：次级信息略密' },
    ],
  },
  {
    title: 'EvalLite · 轻量化列表视图（交互演示）',
    subtitle: '风格样本 E：单列清爽卡片、基础榜单与快速切换',
    accent: '#4338ca',
    bg: '#f5f6fa',
    surface: '#ffffff',
    ink: '#18181b',
    muted: '#52525b',
    border: '#e4e4e7',
    layoutNote: '轻量清爽布局 · 适合快速浏览',
    rows: [
      { combo: 'Model Alpha · Harness A', harness: 'CLI-A', p0: 'PASS', total: 93, craft: 25, ia: 31, note: '示例数据：基础功能完整' },
      { combo: 'Model Beta · Harness B', harness: 'ACP-B', p0: 'PASS', total: 88, craft: 24, ia: 29, note: '示例数据：结构直接' },
      { combo: 'Model Gamma · Harness C', harness: 'CLI-C', p0: 'PASS', total: 82, craft: 21, ia: 27, note: '示例数据：细节打磨空间较大' },
    ],
  },
];

function pickDemoTheme(runId: string): DemoTheme {
  let hash = 0;
  for (let i = 0; i < runId.length; i += 1) {
    hash = (hash * 31 + runId.charCodeAt(i)) >>> 0;
  }
  return LIVE_DEMO_THEMES[hash % LIVE_DEMO_THEMES.length];
}

function renderSpecialDemoHtml(runId: string): string | null {
  if (runId.startsWith('demo-c01-')) {
    const mode =
      runId === 'demo-c01-relay'
        ? {
            badge: '三角色接力 · 规划 → 编码 → 视觉审校',
            accent: '#c83e2b',
            bg: '#faf7f2',
            surface: '#ffffff',
            note: '视觉审校已修补：390px 抽屉无溢出，双击手柄可还原 256px，焦点态对比度达标。',
            steps: ['1. 架构拆解（已交付契约）', '2. 核心实现（钻取+拖拽）', '3. 视觉审校（修补 2 处窄屏边界）'],
            hasAuditBadge: true,
          }
        : runId === 'demo-c01-pair'
          ? {
              badge: '双 Agent 结对 · 主程 + 测试哨兵',
              accent: '#1d4ed8',
              bg: '#f5f7fb',
              surface: '#ffffff',
              note: '测试哨兵断言全部通过：状态机切换 12/12 PASS，视觉细节偏向工程简洁风格。',
              steps: ['1. 主程实现（核心交互）', '2. 测试哨兵（12 项交互断言 PASS）'],
              hasAuditBadge: true,
            }
          : {
              badge: '单模型独立直出（基线对照）',
              accent: '#57554e',
              bg: '#f6f5f1',
              surface: '#ffffff',
              note: '基线版本：一次生成核心钻取切换，未做独立二审，细节打磨较朴素。',
              steps: ['1. 单模型一次直出（无独立审校环节）'],
              hasAuditBadge: false,
            };

    return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${mode.badge}</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif; background: ${mode.bg}; color: #18181b; }
    .top { background: ${mode.accent}; color: #fff; padding: 8px 14px; font-size: 12px; display: flex; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
    .shell { display: flex; min-height: calc(100vh - 34px); }
    .rail { width: 210px; background: ${mode.surface}; border-right: 1px solid #d4d1c7; padding: 12px; flex-shrink: 0; transition: width .2s ease; }
    .rail.narrow { width: 165px; }
    .main { flex: 1; padding: 16px; min-width: 0; }
    .btn { display: block; width: 100%; text-align: left; border: 1px solid #d4d1c7; background: #fff; border-radius: 6px; padding: 7px 10px; margin-bottom: 6px; font-size: 12.5px; font-weight: 600; cursor: pointer; }
    .btn.active { background: ${mode.accent}; color: #fff; border-color: ${mode.accent}; }
    .chip { display: inline-block; font-size: 11px; padding: 2px 7px; border-radius: 4px; background: #efeee9; margin: 0 6px 6px 0; }
    .card { background: ${mode.surface}; border: 1px solid #d4d1c7; border-radius: 8px; padding: 14px; margin-bottom: 10px; }
    @media (max-width: 520px) { .shell { flex-direction: column; } .rail, .rail.narrow { width: 100%; border-right: 0; border-bottom: 1px solid #d4d1c7; } }
  </style>
</head>
<body>
  <div class="top"><span>${mode.badge}</span><span id="vp"></span></div>
  <div class="shell">
    <aside class="rail" id="rail">
      <button class="btn" id="toggleLevel" type="button">← 切换一级 / 二级钻取</button>
      <div id="menu"></div>
      <button class="btn" id="toggleW" type="button" style="margin-top:10px;font-weight:500;">切换窄/宽侧栏</button>
    </aside>
    <main class="main">
      <div class="card">
        <div style="font-size:15px;font-weight:700;margin-bottom:6px;">协作链路交付预览（虚构演示）</div>
        <div style="font-size:13px;color:#52525b;margin-bottom:10px;">${mode.note}</div>
        <div>${mode.steps.map((s) => '<span class="chip">' + s + '</span>').join('')}</div>
      </div>
      <div class="card" id="stage" style="font-size:13px;color:#3f3f46;">当前处于：二级课题菜单 · 成果展厅（点击左侧按钮可体验钻取切换）</div>
    </main>
  </div>
  <script>
    let level = 'topic';
    const items = { index: ['E01 课题 A', 'E02 课题 B', 'DEMO-C01 协作重构'], topic: ['成果展厅', '协作剖析', '课题与编排'] };
    let active = 0;
    const render = () => {
      document.getElementById('vp').textContent = window.innerWidth + 'px';
      const menu = document.getElementById('menu');
      menu.innerHTML = items[level].map((t, i) => '<button class="btn ' + (i === active ? 'active' : '') + '" data-i="' + i + '">' + t + '</button>').join('');
      menu.querySelectorAll('button').forEach((b) => b.onclick = () => { active = Number(b.dataset.i); document.getElementById('stage').textContent = '当前视图：' + (level === 'topic' ? '二级页内导航 · ' : '一级题库索引 · ') + items[level][active]; render(); });
    };
    document.getElementById('toggleLevel').onclick = () => { level = level === 'topic' ? 'index' : 'topic'; active = 0; render(); };
    document.getElementById('toggleW').onclick = () => document.getElementById('rail').classList.toggle('narrow');
    window.addEventListener('resize', render);
    render();
  </script>
</body>
</html>`;
  }

  if (runId.startsWith('demo-s01-')) {
    const isCanvas = runId === 'demo-s01-canvas';
    const isWasm = runId === 'demo-s01-wasm';
    const title = isCanvas
      ? '方案 B · Canvas 2D 时间轴引擎（交互演示）'
      : isWasm
        ? '方案 C · 前端 SQL 分组聚合（交互演示）'
        : '方案 A · DOM 虚拟滚动列表（交互演示）';
    const accent = isCanvas ? '#0f766e' : isWasm ? '#4338ca' : '#c83e2b';

    return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${title}</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif; background: #f8f8f5; color: #18181b; }
    .top { background: ${accent}; color: #fff; padding: 8px 14px; font-size: 12px; display: flex; justify-content: space-between; gap: 8px; }
    .wrap { padding: 14px; max-width: 860px; margin: 0 auto; }
    .card { background: #fff; border: 1px solid #d4d1c7; border-radius: 8px; padding: 12px 14px; margin-bottom: 10px; }
    .bar { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin-bottom: 10px; }
    button { border: 1px solid #d4d1c7; background: #fff; border-radius: 6px; padding: 5px 10px; font-size: 12px; font-weight: 600; cursor: pointer; }
    button.on { background: ${accent}; color: #fff; border-color: ${accent}; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12px; }
    .row { display: flex; justify-content: space-between; gap: 8px; padding: 6px 8px; border-bottom: 1px solid #efeee9; font-size: 12px; }
    .meter { height: 10px; border-radius: 4px; background: #e5e3db; overflow: hidden; flex: 1; }
    .meter > div { height: 100%; background: ${accent}; }
  </style>
</head>
<body>
  <div class="top"><span>${title}</span><span class="mono">100,000 条模拟日志</span></div>
  <div class="wrap">
    <div class="card" id="app"></div>
  </div>
  <script>
    const app = document.getElementById('app');
    const kind = ${JSON.stringify(isCanvas ? 'canvas' : isWasm ? 'wasm' : 'dom')};
    if (kind === 'canvas') {
      app.innerHTML = '<div class="bar"><strong style="font-size:13px;">时间缩放倍率：</strong><input id="z" type="range" min="1" max="20" value="6" /><span class="mono" id="zv">6x</span></div><canvas id="cv" width="760" height="170" style="width:100%;height:170px;border:1px solid #e5e3db;border-radius:6px;background:#fcfbf9;"></canvas><div style="font-size:12px;color:#52525b;margin-top:8px;">拖动滑块体验按缩放倍率动态聚合事件脉冲桶（模拟 Canvas 2D LOD 渲染）。</div>';
      const draw = () => {
        const z = Number(document.getElementById('z').value);
        document.getElementById('zv').textContent = z + 'x（窗口 ' + Math.round(60 / z) + ' 秒）';
        const cv = document.getElementById('cv');
        const ctx = cv.getContext('2d');
        ctx.clearRect(0, 0, cv.width, cv.height);
        const bars = 38 + z * 2;
        const w = cv.width / bars;
        for (let i = 0; i < bars; i++) {
          const seed = Math.sin(i * 1.7 + z * 0.6) * 0.5 + 0.5;
          const spike = (i % 13 === 0) ? 0.92 : seed * 0.65;
          const h = Math.max(8, Math.round(spike * 130));
          ctx.fillStyle = spike > 0.8 ? '#dc2626' : '#0f766e';
          ctx.fillRect(i * w + 1, 150 - h, Math.max(2, w - 2), h);
        }
      };
      document.getElementById('z').oninput = draw;
      draw();
    } else if (kind === 'wasm') {
      const datasets = {
        service: [['auth-gateway', 41200], ['billing-worker', 28900], ['search-index', 19400], ['export-cron', 10500]],
        level: [['INFO', 78400], ['WARN', 16200], ['ERROR', 5400]],
        status: [['200 OK', 83100], ['429 LIMIT', 11200], ['502 BAD_GW', 5700]],
      };
      let dim = 'service';
      const render = () => {
        const rows = datasets[dim];
        app.innerHTML = '<div class="bar"><strong style="font-size:13px;">GROUP BY：</strong>'
          + ['service', 'level', 'status'].map((k) => '<button class="' + (k === dim ? 'on' : '') + '" data-k="' + k + '">' + k + '</button>').join('')
          + '</div>'
          + rows.map(([name, cnt]) => '<div class="row" style="align-items:center;"><span class="mono" style="width:120px;">' + name + '</span><div class="meter"><div style="width:' + Math.round(cnt / 1000) + '%"></div></div><span class="mono">' + cnt.toLocaleString() + '</span></div>').join('')
          + '<div style="font-size:12px;color:#52525b;margin-top:8px;">客户端列式索引即时聚合 100,000 行（虚构演示数据）。</div>';
        app.querySelectorAll('button').forEach((b) => b.onclick = () => { dim = b.dataset.k; render(); });
      };
      render();
    } else {
      let lv = 'ALL';
      let offset = 12480;
      const levels = ['INFO', 'WARN', 'ERROR'];
      const render = () => {
        const rows = [];
        for (let i = 0; i < 8; i++) {
          const idx = offset + i;
          const itemLv = levels[idx % 7 === 0 ? 2 : idx % 3 === 0 ? 1 : 0];
          if (lv !== 'ALL' && itemLv !== lv) continue;
          rows.push('<div class="row mono"><span>#' + idx + ' · ' + itemLv + '</span><span>worker-pool batch flushed in ' + (12 + (idx % 45)) + 'ms</span></div>');
        }
        app.innerHTML = '<div class="bar">'
          + ['ALL', 'INFO', 'WARN', 'ERROR'].map((k) => '<button class="' + (k === lv ? 'on' : '') + '" data-k="' + k + '">' + k + '</button>').join('')
          + '<button id="jump" style="margin-left:auto;">跳转到下一万行 ↓</button></div>'
          + '<div style="border:1px solid #efeee9;border-radius:6px;">' + (rows.join('') || '<div class="row">当前窗口无匹配行</div>') + '</div>'
          + '<div style="font-size:12px;color:#52525b;margin-top:8px;">当前仅挂载可视窗口内 8 个真实 DOM 节点（窗口起点 #' + offset + ' / 100,000）。</div>';
        app.querySelectorAll('button[data-k]').forEach((b) => b.onclick = () => { lv = b.dataset.k; render(); });
        document.getElementById('jump').onclick = () => { offset = (offset + 10000) % 95000; render(); };
      };
      render();
    }
  </script>
</body>
</html>`;
  }

  return null;
}

function renderLiveDemoPosterSvg(runId: string): string | null {
  const font = `-apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Noto Sans SC', sans-serif`;
  const mono = `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;

  if (runId.startsWith('demo-c01-')) {
    const cfg =
      runId === 'demo-c01-relay'
        ? {
            accent: '#c83e2b',
            bg: '#faf7f2',
            title: '三角色接力 · 规划 → 编码 → 视觉审校',
            tag: '3-STAGE RELAY · 审校已修补',
            note: '视觉审校拦截 2 处 390px 窄屏折行与焦点对比度缺陷',
            chips: ['1. 架构拆解', '2. 核心实现', '3. 视觉审校 ✓'],
            railW: 230,
            pillBg: '#fef2f2',
            pillInk: '#b91c1c',
          }
        : runId === 'demo-c01-pair'
          ? {
              accent: '#1d4ed8',
              bg: '#f5f7fb',
              title: '双 Agent 结对 · 主程 + 测试哨兵',
              tag: '2-AGENT PAIR · 12/12 ASSERT PASS',
              note: '主程实现 + 测试哨兵同步回归，状态机切换零错误',
              chips: ['1. 主程实现', '2. 测试哨兵 · 12/12 PASS'],
              railW: 220,
              pillBg: '#eff6ff',
              pillInk: '#1d4ed8',
            }
          : {
              accent: '#57554e',
              bg: '#f6f5f1',
              title: '单模型独立直出（基线对照）',
              tag: 'SINGLE BASELINE · 无二审节点',
              note: '一次直出核心钻取切换，窄屏与收起顶栏细节较朴素',
              chips: ['1. 单模型全流程直出'],
              railW: 205,
              pillBg: '#f3f2ed',
              pillInk: '#57554e',
            };

    const chipNodes = cfg.chips
      .map(
        (label, idx) =>
          `<rect x="${cfg.railW + 52 + idx * 188}" y="220" width="176" height="30" rx="6" fill="${idx === cfg.chips.length - 1 ? cfg.pillBg : '#f4f3ee'}" stroke="${idx === cfg.chips.length - 1 ? cfg.accent : '#d6d3c9'}" />
           <text x="${cfg.railW + 64 + idx * 188}" y="240" font-family="${font}" font-size="13" font-weight="600" fill="${idx === cfg.chips.length - 1 ? cfg.pillInk : '#3f3f46'}">${label}</text>`
      )
      .join('');

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 600" width="960" height="600">
  <rect width="960" height="600" fill="${cfg.bg}" />
  <!-- Top Bar -->
  <rect width="960" height="44" fill="${cfg.accent}" />
  <text x="24" y="27" font-family="${font}" font-size="15" font-weight="700" fill="#ffffff">${cfg.title}</text>
  <text x="936" y="27" text-anchor="end" font-family="${mono}" font-size="13" fill="#ffffff" opacity="0.9">${cfg.tag}</text>
  <!-- Sidebar Rail -->
  <rect x="0" y="44" width="${cfg.railW}" height="556" fill="#ffffff" />
  <line x1="${cfg.railW}" y1="44" x2="${cfg.railW}" y2="600" stroke="#d4d1c7" stroke-width="1.5" />
  <rect x="${cfg.railW - 3}" y="280" width="6" height="64" rx="3" fill="${cfg.accent}" opacity="0.65" />
  <rect x="18" y="66" width="${cfg.railW - 36}" height="34" rx="6" fill="#f7f6f2" stroke="#d4d1c7" />
  <text x="32" y="88" font-family="${font}" font-size="13" font-weight="600" fill="#27272a">← 返回题目索引</text>
  <rect x="18" y="116" width="${cfg.railW - 36}" height="38" rx="6" fill="${cfg.accent}" />
  <text x="32" y="140" font-family="${font}" font-size="14" font-weight="700" fill="#ffffff">作品展厅</text>
  <rect x="18" y="164" width="${cfg.railW - 36}" height="36" rx="6" fill="#ffffff" stroke="#e4e2da" />
  <text x="32" y="187" font-family="${font}" font-size="13" font-weight="600" fill="#3f3f46">评测与对比</text>
  <rect x="18" y="210" width="${cfg.railW - 36}" height="36" rx="6" fill="#ffffff" stroke="#e4e2da" />
  <text x="32" y="233" font-family="${font}" font-size="13" font-weight="600" fill="#3f3f46">课题与复现</text>
  <line x1="18" y1="518" x2="${cfg.railW - 18}" y2="518" stroke="#eceae2" />
  <rect x="18" y="534" width="${cfg.railW - 36}" height="36" rx="6" fill="#f7f6f2" stroke="#dcdad1" />
  <text x="32" y="557" font-family="${mono}" font-size="12" fill="#57554e">WIDTH ${cfg.railW}px · Ctrl+B</text>
  <!-- Main Stage -->
  <rect x="${cfg.railW + 32}" y="76" width="${960 - cfg.railW - 64}" height="206" rx="12" fill="#ffffff" stroke="#d4d1c7" />
  <text x="${cfg.railW + 52}" y="114" font-family="${font}" font-size="20" font-weight="700" fill="#18181b">协作链路交付预览（结构演示）</text>
  <text x="${cfg.railW + 52}" y="146" font-family="${font}" font-size="14" fill="#52525b">${cfg.note}</text>
  <text x="${cfg.railW + 52}" y="196" font-family="${mono}" font-size="12" font-weight="700" fill="#71717a">COLLABORATION PIPELINE</text>
  ${chipNodes}
  <!-- Lower Preview Cards -->
  <rect x="${cfg.railW + 32}" y="308" width="${Math.floor((960 - cfg.railW - 84) / 2)}" height="248" rx="10" fill="#ffffff" stroke="#d4d1c7" />
  <rect x="${cfg.railW + 50}" y="328" width="${Math.floor((960 - cfg.railW - 84) / 2) - 36}" height="130" rx="6" fill="${cfg.bg}" stroke="#e4e2da" />
  <rect x="${cfg.railW + 66}" y="346" width="84" height="94" rx="4" fill="#ffffff" stroke="${cfg.accent}" stroke-width="1.5" />
  <rect x="${cfg.railW + 162}" y="346" width="${Math.floor((960 - cfg.railW - 84) / 2) - 164}" height="94" rx="4" fill="#ffffff" stroke="#d4d1c7" />
  <text x="${cfg.railW + 50}" y="492" font-family="${font}" font-size="14" font-weight="700" fill="#18181b">1440px 桌面满幅钻取视图</text>
  <text x="${cfg.railW + 50}" y="518" font-family="${mono}" font-size="12" fill="#71717a">drag-resize 200-380px · zero flicker</text>
  <rect x="${cfg.railW + 52 + Math.floor((960 - cfg.railW - 84) / 2)}" y="308" width="${Math.floor((960 - cfg.railW - 84) / 2)}" height="248" rx="10" fill="#ffffff" stroke="#d4d1c7" />
  <rect x="${cfg.railW + 124 + Math.floor((960 - cfg.railW - 84) / 2)}" y="328" width="128" height="196" rx="14" fill="${cfg.bg}" stroke="#3f3f46" stroke-width="2" />
  <rect x="${cfg.railW + 134 + Math.floor((960 - cfg.railW - 84) / 2)}" y="344" width="108" height="24" rx="4" fill="${cfg.accent}" />
  <rect x="${cfg.railW + 134 + Math.floor((960 - cfg.railW - 84) / 2)}" y="378" width="108" height="54" rx="4" fill="#ffffff" stroke="#d4d1c7" />
  <rect x="${cfg.railW + 134 + Math.floor((960 - cfg.railW - 84) / 2)}" y="442" width="108" height="64" rx="4" fill="#ffffff" stroke="#d4d1c7" />
  <text x="${cfg.railW + 70 + Math.floor((960 - cfg.railW - 84) / 2)}" y="544" font-family="${mono}" font-size="12" fill="#71717a">390px 抽屉零溢出适配</text>
</svg>`;
  }

  if (runId.startsWith('demo-s01-')) {
    if (runId === 'demo-s01-canvas') {
      const bars = Array.from({ length: 42 }, (_, i) => {
        const seed = Math.sin(i * 1.45 + 1.2) * 0.5 + 0.5;
        const spike = i % 11 === 4 ? 0.94 : seed * 0.62 + 0.12;
        const h = Math.round(spike * 220);
        const fill = spike > 0.85 ? '#dc2626' : '#0f766e';
        return `<rect x="${66 + i * 19.5}" y="${392 - h}" width="14" height="${h}" rx="2" fill="${fill}" opacity="${spike > 0.85 ? '0.95' : '0.82'}" />`;
      }).join('');
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 600" width="960" height="600">
  <rect width="960" height="600" fill="#f8f8f5" />
  <rect width="960" height="44" fill="#0f766e" />
  <text x="24" y="27" font-family="${font}" font-size="15" font-weight="700" fill="#ffffff">方案 B · Canvas 2D 时间轴引擎（100,000 条日志）</text>
  <text x="936" y="27" text-anchor="end" font-family="${mono}" font-size="13" fill="#ffffff" opacity="0.9">60fps · LOD 抽样</text>
  <rect x="36" y="72" width="888" height="488" rx="12" fill="#ffffff" stroke="#d4d1c7" />
  <text x="64" y="114" font-family="${font}" font-size="16" font-weight="700" fill="#18181b">时间缩放倍率：6x（当前窗口 10 秒 · 3 处异常尖峰）</text>
  <rect x="64" y="136" width="832" height="276" rx="8" fill="#fcfbf9" stroke="#e5e3db" />
  <line x1="64" y1="210" x2="896" y2="210" stroke="#efeee9" stroke-dasharray="4 4" />
  <line x1="64" y1="300" x2="896" y2="300" stroke="#efeee9" stroke-dasharray="4 4" />
  ${bars}
  <line x1="64" y1="392" x2="896" y2="392" stroke="#18181b" stroke-width="1.5" />
  <text x="64" y="454" font-family="${mono}" font-size="13" fill="#52525b">00:00.000</text>
  <text x="480" y="454" text-anchor="middle" font-family="${mono}" font-size="13" font-weight="700" fill="#dc2626">▲ SPIKE #15 (P99 842ms)</text>
  <text x="896" y="454" text-anchor="end" font-family="${mono}" font-size="13" fill="#52525b">00:10.000</text>
  <rect x="64" y="484" width="248" height="46" rx="8" fill="#f0fdfa" stroke="#99f6e4" />
  <text x="82" y="512" font-family="${font}" font-size="13" font-weight="600" fill="#115e59">连续缩放平滑 · 异常尖峰一眼清</text>
  <rect x="330" y="484" width="268" height="46" rx="8" fill="#f7f6f2" stroke="#dcdad1" />
  <text x="348" y="512" font-family="${font}" font-size="13" fill="#57554e">代价：文本复制与无障碍须自绘命中</text>
</svg>`;
    }

    if (runId === 'demo-s01-wasm') {
      const rows = [
        ['auth-gateway', 41200, 390],
        ['billing-worker', 28900, 274],
        ['search-index', 19400, 184],
        ['export-cron', 10500, 100],
      ];
      const barNodes = rows
        .map(
          ([name, cnt, w], i) => `
  <text x="64" y="${214 + i * 68}" font-family="${mono}" font-size="15" font-weight="700" fill="#18181b">${name}</text>
  <rect x="240" y="${194 + i * 68}" width="520" height="28" rx="6" fill="#eeedf7" />
  <rect x="240" y="${194 + i * 68}" width="${w}" height="28" rx="6" fill="#4338ca" />
  <text x="892" y="${214 + i * 68}" text-anchor="end" font-family="${mono}" font-size="15" font-weight="700" fill="#4338ca">${Number(cnt).toLocaleString()}</text>`
        )
        .join('');
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 600" width="960" height="600">
  <rect width="960" height="600" fill="#f8f8f5" />
  <rect width="960" height="44" fill="#4338ca" />
  <text x="24" y="27" font-family="${font}" font-size="15" font-weight="700" fill="#ffffff">方案 C · 浏览器内 SQL 聚合（100,000 条日志）</text>
  <text x="936" y="27" text-anchor="end" font-family="${mono}" font-size="13" fill="#ffffff" opacity="0.9">LOCAL WORKER · GROUP BY</text>
  <rect x="36" y="72" width="888" height="488" rx="12" fill="#ffffff" stroke="#d4d1c7" />
  <rect x="64" y="102" width="112" height="36" rx="6" fill="#4338ca" />
  <text x="120" y="125" text-anchor="middle" font-family="${mono}" font-size="13" font-weight="700" fill="#ffffff">service</text>
  <rect x="188" y="102" width="100" height="36" rx="6" fill="#f7f6f2" stroke="#d4d1c7" />
  <text x="238" y="125" text-anchor="middle" font-family="${mono}" font-size="13" fill="#3f3f46">level</text>
  <rect x="300" y="102" width="108" height="36" rx="6" fill="#f7f6f2" stroke="#d4d1c7" />
  <text x="354" y="125" text-anchor="middle" font-family="${mono}" font-size="13" fill="#3f3f46">status</text>
  <text x="892" y="125" text-anchor="end" font-family="${mono}" font-size="13" fill="#71717a">SELECT service, COUNT(*) GROUP BY 1</text>
  ${barNodes}
  <rect x="64" y="484" width="320" height="46" rx="8" fill="#eef2ff" stroke="#c7d2fe" />
  <text x="82" y="512" font-family="${font}" font-size="13" font-weight="600" fill="#3730a3">敏感日志不出本机 · 多维即时统计下钻</text>
</svg>`;
    }

    // demo-s01-dom
    const domRows = [
      ['#12480', 'INFO', 'worker-pool batch flushed in 12ms', '#0f766e'],
      ['#12481', 'INFO', 'auth-gateway token verified in 13ms', '#0f766e'],
      ['#12482', 'WARN', 'retry queue latency spike 38ms', '#b45309'],
      ['#12483', 'INFO', 'billing-worker checkpoint saved', '#0f766e'],
      ['#12484', 'ERROR', 'upstream 502 timeout on shard-04', '#b91c1c'],
      ['#12485', 'INFO', 'search-index segment merged 19ms', '#0f766e'],
    ];
    const rowNodes = domRows
      .map(
        ([idx, lv, msg, col], i) => `
  <rect x="64" y="${168 + i * 48}" width="832" height="40" rx="6" fill="${i % 2 === 0 ? '#ffffff' : '#faf9f5'}" stroke="#eceae2" />
  <text x="82" y="${193 + i * 48}" font-family="${mono}" font-size="13" font-weight="700" fill="#57554e">${idx}</text>
  <text x="166" y="${193 + i * 48}" font-family="${mono}" font-size="12" font-weight="700" fill="${col}">${lv}</text>
  <text x="242" y="${193 + i * 48}" font-family="${mono}" font-size="13" fill="#27272a">${msg}</text>`
      )
      .join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 600" width="960" height="600">
  <rect width="960" height="600" fill="#f8f8f5" />
  <rect width="960" height="44" fill="#c83e2b" />
  <text x="24" y="27" font-family="${font}" font-size="15" font-weight="700" fill="#ffffff">方案 A · DOM 虚拟滚动窗口（100,000 条日志）</text>
  <text x="936" y="27" text-anchor="end" font-family="${mono}" font-size="13" fill="#ffffff" opacity="0.9">MOUNTED 24 / 100,000 NODES</text>
  <rect x="36" y="72" width="888" height="488" rx="12" fill="#ffffff" stroke="#d4d1c7" />
  <rect x="64" y="102" width="72" height="36" rx="6" fill="#c83e2b" />
  <text x="100" y="125" text-anchor="middle" font-family="${mono}" font-size="13" font-weight="700" fill="#ffffff">ALL</text>
  <rect x="148" y="102" width="76" height="36" rx="6" fill="#f7f6f2" stroke="#d4d1c7" />
  <text x="186" y="125" text-anchor="middle" font-family="${mono}" font-size="13" fill="#3f3f46">INFO</text>
  <rect x="236" y="102" width="76" height="36" rx="6" fill="#f7f6f2" stroke="#d4d1c7" />
  <text x="274" y="125" text-anchor="middle" font-family="${mono}" font-size="13" fill="#3f3f46">WARN</text>
  <rect x="324" y="102" width="84" height="36" rx="6" fill="#f7f6f2" stroke="#d4d1c7" />
  <text x="366" y="125" text-anchor="middle" font-family="${mono}" font-size="13" fill="#3f3f46">ERROR</text>
  <rect x="744" y="102" width="152" height="36" rx="6" fill="#f7f6f2" stroke="#d4d1c7" />
  <text x="820" y="125" text-anchor="middle" font-family="${font}" font-size="13" font-weight="600" fill="#18181b">跳转下一万行 ↓</text>
  ${rowNodes}
  <rect x="64" y="484" width="320" height="46" rx="8" fill="#fef2f2" stroke="#fecaca" />
  <text x="82" y="512" font-family="${font}" font-size="13" font-weight="600" fill="#991b1b">原生 Cmd+F / 文本复制 / 无障碍零门槛</text>
</svg>`;
  }

  return null;
}

function renderLiveDemoHtml(runId: string): string {
  const special = renderSpecialDemoHtml(runId);
  if (special) return special;
  const theme = pickDemoTheme(runId);
  const serializedRows = JSON.stringify(theme.rows);
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${theme.title}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Noto Sans SC", sans-serif;
      background: ${theme.bg};
      color: ${theme.ink};
      line-height: 1.5;
      overflow-x: hidden;
    }
    .banner {
      background: ${theme.accent};
      color: #fff;
      padding: 8px 14px;
      font-size: 12px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
    }
    .wrap { max-width: 960px; margin: 0 auto; padding: 16px; }
    .card {
      background: ${theme.surface};
      border: 1px solid ${theme.border};
      border-radius: 8px;
      padding: 14px 16px;
      margin-bottom: 12px;
    }
    h1 { margin: 0 0 4px; font-size: 18px; }
    .sub { margin: 0; font-size: 13px; color: ${theme.muted}; }
    .toolbar {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 12px;
    }
    button {
      border: 1px solid ${theme.border};
      background: ${theme.surface};
      color: ${theme.ink};
      border-radius: 6px;
      padding: 6px 10px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    button.active {
      background: ${theme.accent};
      color: #fff;
      border-color: ${theme.accent};
    }
    .row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 10px 12px;
      border: 1px solid ${theme.border};
      border-radius: 6px;
      margin-bottom: 8px;
      background: ${theme.surface};
      cursor: pointer;
    }
    .row:hover { border-color: ${theme.accent}; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-variant-numeric: tabular-nums; }
    .score { font-size: 18px; font-weight: 700; color: ${theme.accent}; }
    .pill {
      display: inline-block;
      padding: 2px 7px;
      border-radius: 4px;
      font-size: 11px;
      font-weight: 600;
      background: #eaf6ef;
      color: #0f6338;
      border: 1px solid #b7e1c8;
    }
    .detail {
      margin-top: 8px;
      padding-top: 8px;
      border-top: 1px dashed ${theme.border};
      font-size: 12.5px;
      color: ${theme.muted};
      width: 100%;
    }
  </style>
</head>
<body>
  <div class="banner">
    <span>可交互活作品沙箱原型 · 虚构示例数据（非真实模型分数）</span>
    <span class="mono" id="vp"></span>
  </div>
  <div class="wrap">
    <div class="card">
      <h1>${theme.title}</h1>
      <p class="sub">${theme.subtitle}</p>
      <div class="toolbar">
        <button id="sort-total" class="active" type="button">按总分排序</button>
        <button id="sort-craft" type="button">按审美排序</button>
        <button id="sort-ia" type="button">按架构排序</button>
        <button id="toggle-track" type="button">当前分档：S 档（点此切换 A 档）</button>
      </div>
    </div>
    <div id="list"></div>
    <p class="sub" style="margin-top:8px;">${theme.layoutNote}</p>
  </div>
  <script>
    const rows = ${serializedRows};
    let sortKey = 'total';
    let track = 'S';
    let expanded = 0;

    function updateVp() {
      const el = document.getElementById('vp');
      if (el) el.textContent = window.innerWidth + 'px 视口';
    }
    window.addEventListener('resize', updateVp);
    updateVp();

    function render() {
      const list = document.getElementById('list');
      const sorted = [...rows].sort((a, b) => b[sortKey] - a[sortKey]);
      list.innerHTML = sorted.map((r, i) => {
        const isOpen = expanded === i;
        return '<div class="row" data-idx="' + i + '">'
          + '<div><div style="font-weight:700;font-size:14px;">#' + (i + 1) + ' ' + r.combo + '</div>'
          + '<div class="sub mono" style="font-size:12px;">' + track + ' 档 · ' + r.harness + ' · 审美 ' + r.craft + '/30 · 架构 ' + r.ia + '/40</div></div>'
          + '<div style="display:flex;align-items:center;gap:8px;"><span class="pill">P0 ' + r.p0 + '</span><span class="mono score">' + r.total + '<span style="font-size:11px;font-weight:400;">/100</span></span></div>'
          + (isOpen ? '<div class="detail">评语摘要：' + r.note + '（点击任意卡片可切换展开明细）</div>' : '')
          + '</div>';
      }).join('');
      list.querySelectorAll('.row').forEach((el) => {
        el.addEventListener('click', () => {
          expanded = Number(el.getAttribute('data-idx'));
          render();
        });
      });
    }

    ['total', 'craft', 'ia'].forEach((key) => {
      const btn = document.getElementById('sort-' + key);
      btn.addEventListener('click', () => {
        sortKey = key;
        ['total', 'craft', 'ia'].forEach((k) => {
          document.getElementById('sort-' + k).classList.toggle('active', k === key);
        });
        render();
      });
    });

    const trackBtn = document.getElementById('toggle-track');
    trackBtn.addEventListener('click', () => {
      track = track === 'S' ? 'A' : 'S';
      trackBtn.textContent = '当前分档：' + track + ' 档（点此切换 ' + (track === 'S' ? 'A' : 'S') + ' 档）';
      render();
    });

    render();
  </script>
</body>
</html>`;
}

export function attachLocalWorkbenchMiddleware(
  middlewares: { use: (fn: (req: IncomingMessage, res: ServerResponse, next: () => void) => void) => void },
  contentDir: string
): void {
  const paths = resolveLocalWorkspacePaths(contentDir);

  middlewares.use((req, res, next) => {
    if (!req.url) return next();
    const cleanUrl = decodeURIComponent(req.url.split('?')[0]);
    const method = (req.method ?? 'GET').toUpperCase();

    // 0. 本地作品静态文件端点（支持图片、视频 Range 拖拽、以及多文件 live-preview 静态网页）
    if (method === 'GET' && cleanUrl.startsWith('/local-artifacts/')) {
      const subPath = cleanUrl.slice('/local-artifacts/'.length).replace(/^\/+/, '');
      let candidate = path.resolve(paths.artifactsDir, subPath);
      const safeRoot = path.resolve(paths.artifactsDir);
      if (candidate !== safeRoot && !candidate.startsWith(safeRoot + path.sep)) {
        res.statusCode = 403;
        res.end('Forbidden');
        return;
      }
      if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) {
        candidate = path.join(candidate, 'index.html');
      }
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        const ext = path.extname(candidate).toLowerCase();
        const mime = LOCAL_ARTIFACT_MIME[ext] || 'application/octet-stream';
        const stat = fs.statSync(candidate);
        const rangeHeader = req.headers.range;

        if (rangeHeader && (ext === '.mp4' || ext === '.webm')) {
          const match = /bytes=(\d*)-(\d*)/.exec(rangeHeader);
          if (match) {
            const start = match[1] ? Number(match[1]) : 0;
            const end = match[2] ? Math.min(Number(match[2]), stat.size - 1) : stat.size - 1;
            if (start <= end && start < stat.size) {
              res.statusCode = 206;
              res.setHeader('Content-Range', `bytes ${start}-${end}/${stat.size}`);
              res.setHeader('Accept-Ranges', 'bytes');
              res.setHeader('Content-Length', String(end - start + 1));
              res.setHeader('Content-Type', mime);
              fs.createReadStream(candidate, { start, end }).pipe(res);
              return;
            }
          }
        }

        res.statusCode = 200;
        res.setHeader('Content-Type', mime);
        res.setHeader('Content-Length', String(stat.size));
        res.setHeader('Accept-Ranges', 'bytes');
        res.setHeader('Cache-Control', 'no-cache');
        fs.createReadStream(candidate).pipe(res);
        return;
      }
      res.statusCode = 404;
      res.end('Local artifact not found');
      return;
    }

    // 1. 本地活作品沙箱演示 HTML 与海报 SVG 端点（仅 dev/studio 本地模式存在，不进 dist/）
    if (method === 'GET' && cleanUrl.startsWith('/live-demo/') && cleanUrl.endsWith('.svg')) {
      const runId = cleanUrl.slice('/live-demo/'.length, -'.svg'.length);
      const svg = renderLiveDemoPosterSvg(runId);
      if (svg) {
        res.statusCode = 200;
        res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.end(svg);
        return;
      }
      res.statusCode = 404;
      res.end('Demo poster not found');
      return;
    }

    if (method === 'GET' && cleanUrl.startsWith('/live-demo/') && cleanUrl.endsWith('.html')) {
      const runId = cleanUrl.slice('/live-demo/'.length, -'.html'.length);
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.end(renderLiveDemoHtml(runId));
      return;
    }

    // 2. 新建或更新本地课题（写入 local-workspace/topics/<id>.json）
    if (method === 'POST' && cleanUrl === '/api/workbench/topics') {
      void readJsonBody(req)
        .then((body) => {
          const normalized = normalizeIncomingTopic(body);
          const id = String(normalized.id);

          // 检查是否与公开内容仓主课题 ID 冲突
          const publicTopicsPath = path.resolve(contentDir, 'data', 'topics.json');
          const publicTopics = JSON.parse(fs.readFileSync(publicTopicsPath, 'utf-8')) as Array<{ id: string }>;
          if (publicTopics.some((t) => String(t.id).toLowerCase() === id.toLowerCase())) {
            sendJson(res, 409, {
              error: `课题编号「${id}」已被公开内容仓占用，请使用独立本地编号（如 L01、${id}-local）。`,
            });
            return;
          }

          ensureDir(paths.topicsDir);
          const filePath = path.join(paths.topicsDir, `${id}.json`);
          fs.writeFileSync(filePath, JSON.stringify(normalized, null, 2), 'utf-8');
          sendJson(res, 200, {
            topic: { ...normalized, source: 'local' },
            filePath,
          });
        })
        .catch((err) => {
          sendJson(res, 400, { error: err instanceof Error ? err.message : String(err) });
        });
      return;
    }

    // 3. 删除本地课题（仅删 local-workspace/topics/<id>.json，绝不动主内容仓）
    if (method === 'DELETE' && cleanUrl.startsWith('/api/workbench/topics/')) {
      const id = cleanUrl.slice('/api/workbench/topics/'.length).trim();
      if (!isSafeTopicId(id)) {
        sendJson(res, 400, { error: '无效的课题编号。' });
        return;
      }
      const target = path.join(paths.topicsDir, `${id}.json`);
      if (!target.startsWith(paths.topicsDir) || !fs.existsSync(target)) {
        sendJson(res, 404, { error: `本地课题「${id}」不存在或属于只读公开源。` });
        return;
      }
      fs.unlinkSync(target);
      sendJson(res, 200, { deleted: id });
      return;
    }

    // 4. 按用户勾选白名单导出脱敏公开包到 local-workspace/exported-public/content.json
    if (method === 'POST' && cleanUrl === '/api/workbench/export') {
      void readJsonBody(req)
        .then((body) => {
          const requestedIds = Array.isArray(body.topics)
            ? Array.from(new Set(body.topics.map((x) => String(x).trim()).filter(Boolean)))
            : [];

          const publicTopicsPath = path.resolve(contentDir, 'data', 'topics.json');
          const publicTopics = JSON.parse(fs.readFileSync(publicTopicsPath, 'utf-8')) as Record<string, unknown>[];
          const localTopics = readLocalTopics(contentDir);
          const allTopics = [...publicTopics, ...localTopics];

          const selectedTopics = allTopics
            .filter((t) => requestedIds.includes(String(t.id)))
            .map(stripInternalTopicFields);

          const today = new Date().toISOString().slice(0, 10);
          const exportedBundle = {
            preview: false,
            generatedAt: today,
            sourceLabel: '本地工作台白名单脱敏导出包（不含草稿、虚构夹具、withheld 评语与非白名单课题）',
            topics: selectedTopics,
            releases: [],
          };

          ensureDir(paths.exportDir);
          const outputFile = path.join(paths.exportDir, 'content.json');
          const snapshotFile = path.join(paths.exportDir, 'publish.snapshot.json');
          const serialized = JSON.stringify(exportedBundle, null, 2);
          fs.writeFileSync(outputFile, serialized, 'utf-8');
          fs.writeFileSync(
            snapshotFile,
            JSON.stringify({ topics: selectedTopics.map((t) => String(t.id)), releases: [] }, null, 2),
            'utf-8'
          );

          sendJson(res, 200, {
            exportedAt: new Date().toISOString(),
            outputFile,
            snapshotFile,
            topicIds: selectedTopics.map((t) => String(t.id)),
            topicCount: selectedTopics.length,
            byteLength: Buffer.byteLength(serialized, 'utf-8'),
            bundle: exportedBundle,
          });
        })
        .catch((err) => {
          sendJson(res, 400, { error: err instanceof Error ? err.message : String(err) });
        });
      return;
    }

    next();
  });
}
