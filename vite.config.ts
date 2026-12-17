import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin, type ViteDevServer } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import {
  attachLocalWorkbenchMiddleware,
  hydrateTopicVisualFields,
  readLocalReleases,
  readLocalTopics,
  readPublishWhitelist,
  resolveLocalWorkspacePaths,
} from './server/localWorkbench';
import { buildDemoShowcaseData } from './server/demoShowcase';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** 题面与评测数据在旁边的私有内容仓;网站仓不保存副本。 */
const DEFAULT_CONTENT_DIR = path.resolve(__dirname, '..', 'personal-bench-content');

/** 环境变量 CONTENT_DIR 可覆盖;相对路径基于网站仓根解析。 */
function resolveContentDir(): string {
  const fromEnv = process.env.CONTENT_DIR;
  return fromEnv ? path.resolve(__dirname, fromEnv) : DEFAULT_CONTENT_DIR;
}

function assertContentDir(contentDir: string): void {
  if (!fs.existsSync(contentDir)) {
    throw new Error(
      [
        `找不到内容仓目录:${contentDir}`,
        '题面与评测数据已迁至独立的私有内容仓,网站仓不再保存副本。',
        '请确认该目录存在,或用环境变量 CONTENT_DIR 指向内容仓(相对路径基于网站仓根解析)。',
      ].join('\n')
    );
  }
  if (!fs.existsSync(path.resolve(contentDir, 'data', 'topics.json'))) {
    throw new Error(`内容仓结构不完整:缺少 ${path.resolve(contentDir, 'data', 'topics.json')}。`);
  }
}

interface PublishList {
  topics?: unknown;
}

interface DraftReleaseDisplay {
  releaseId: string;
  draftFile: string;
  trackId: string;
  dateFallback: string;
  title: string;
  shortConclusion: string;
  screenshotLabelTemplate: string;
}

/**
 * 草稿发布的展示文案(标题、结论、截图标注等)统一放在内容仓
 * data/draft/release-display.json —— 其中含未定稿的真实分数,
 * 不得随网站仓源码进入公开镜像仓。
 */
function loadDraftDisplay(contentDir: string): DraftReleaseDisplay {
  const displayPath = path.resolve(contentDir, 'data', 'draft', 'release-display.json');
  if (!fs.existsSync(displayPath)) {
    throw new Error(`内容仓缺少 ${displayPath}:草稿发布缺少展示文案配置,本地预览无法生成。`);
  }
  return JSON.parse(fs.readFileSync(displayPath, 'utf-8')) as DraftReleaseDisplay;
}

/**
 * 公开构建白名单:不在 publish.json `topics` 名单里的课题完全不进产物,
 * 连 id 与标题都不带出(避免泄露未定稿课题的方向)。空名单 = 全部不公开。
 */
function filterPublishedTopics(
  topics: Record<string, unknown>[],
  contentDir: string
): Record<string, unknown>[] {
  const publishPath = path.resolve(contentDir, 'publish.json');
  if (!fs.existsSync(publishPath)) {
    throw new Error(`内容仓缺少 publish.json(${publishPath}),公开构建无法确定可公开的课题名单。`);
  }
  const publish = JSON.parse(fs.readFileSync(publishPath, 'utf-8')) as PublishList;
  if (!Array.isArray(publish.topics)) {
    throw new Error('publish.json 的 topics 必须是课题 id 数组(空数组表示全部不公开)。');
  }
  const allowed = new Set(publish.topics.map((id) => String(id)));
  const known = new Set(topics.map((t) => String(t.id)));
  for (const id of allowed) {
    if (!known.has(id)) {
      throw new Error(`publish.json 的 topics 名单包含未知课题 id:${id}(data/topics.json 中不存在)。`);
    }
  }
  return topics.filter((t) => allowed.has(String(t.id)));
}

const MIME_MAP: Record<string, string> = {
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
};

interface RawComment {
  text?: string | null;
  withheld?: boolean;
}

interface RawDimension {
  id: string;
  label: string;
  max: number;
  score: number;
  comment?: RawComment;
  items?: RawDimension[];
}

function extractPublicComment(comment?: RawComment): string | undefined {
  if (comment && comment.withheld === false && typeof comment.text === 'string' && comment.text.trim()) {
    return comment.text.trim();
  }
  return undefined;
}

function sanitizeDimension(dim: RawDimension): Record<string, unknown> {
  return {
    id: dim.id,
    label: dim.label,
    max: dim.max,
    score: dim.score,
    comment: extractPublicComment(dim.comment),
    items: Array.isArray(dim.items) ? dim.items.map(sanitizeDimension) : undefined,
  };
}

function asText(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function sanitizeSrc(value: unknown): string | undefined {
  const text = asText(value);
  if (!text) return undefined;
  if (/^(javascript|vbscript|data):/i.test(text)) return undefined;
  return text;
}

function sanitizeFrames(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((frame) => {
    if (!frame || typeof frame !== 'object') return [];
    const record = frame as Record<string, unknown>;
    const src = sanitizeSrc(record.src ?? record.url);
    const label = asText(record.label);
    if (!src || !label) return [];
    return [
      {
        src,
        label,
        beat: asText(record.beat),
        caption: asText(record.caption),
      },
    ];
  });
}

function sanitizeTimestamps(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const record = item as Record<string, unknown>;
    const at = asText(record.at);
    const label = asText(record.label ?? record.note);
    if (!at || !label) return [];
    return [{ at, label }];
  });
}

function sanitizeMetrics(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const record = item as Record<string, unknown>;
    const label = asText(record.label);
    const metricValue =
      asText(record.value) ??
      (typeof record.value === 'number' && Number.isFinite(record.value)
        ? String(record.value)
        : undefined);
    if (!label || !metricValue) return [];
    return [{ label, value: metricValue, unit: asText(record.unit) }];
  });
}

/** Keep authored artifacts when a run already declares them; drop unknown types and unsafe URLs. */
function sanitizeArtifacts(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item): Record<string, unknown>[] => {
    if (!item || typeof item !== 'object') return [];
    const record = item as Record<string, unknown>;
    const type = asText(record.type);
    const label = asText(record.label) ?? '作品';
    const hasSampleData = record.hasSampleData === true ? true : undefined;
    const footnote = asText(record.footnote);
    const caption = asText(record.caption);

    if (type === 'image' || type === 'link') {
      const src = sanitizeSrc(record.src ?? record.url);
      if (!src) return [];
      return [{ type, label, src, caption, hasSampleData, footnote }];
    }

    if (type === 'live-preview') {
      const src = sanitizeSrc(record.src ?? record.url);
      if (!src) return [];
      const rawViewports = Array.isArray(record.viewports)
        ? record.viewports.filter((v): v is 'desktop' | 'mobile' => v === 'desktop' || v === 'mobile')
        : [];
      return [
        {
          type,
          label,
          src,
          poster: sanitizeSrc(record.poster),
          viewports: rawViewports.length > 0 ? rawViewports : undefined,
          caption,
          hasSampleData,
          footnote,
        },
      ];
    }

    if (type === 'video') {
      const src = sanitizeSrc(record.src ?? record.url);
      if (!src) return [];
      const timestamps = sanitizeTimestamps(record.timestamps);
      return [
        {
          type,
          label,
          src,
          poster: sanitizeSrc(record.poster),
          caption,
          timestamps: timestamps.length > 0 ? timestamps : undefined,
          hasSampleData,
          footnote,
        },
      ];
    }

    if (type === 'image-sequence' || type === 'image_set') {
      const frames = sanitizeFrames(record.frames);
      if (frames.length === 0) return [];
      return [
        {
          type: 'image-sequence',
          label,
          frames,
          hasSampleData,
          footnote,
        },
      ];
    }

    if (type === 'code-log') {
      const metrics = sanitizeMetrics(record.metrics);
      const command = asText(record.command);
      const output = asText(record.output);
      if (!command && !output && metrics.length === 0) return [];
      return [
        {
          type,
          label,
          command,
          output,
          metrics: metrics.length > 0 ? metrics : undefined,
          hasSampleData,
          footnote,
        },
      ];
    }

    return [];
  });
}

function buildContentBundle(
  contentDir: string,
  includeDraft: boolean,
  enableWorkbench: boolean
) {
  const dataDir = path.resolve(contentDir, 'data');
  const topicsPath = path.resolve(dataDir, 'topics.json');
  const rawPublicTopics = JSON.parse(fs.readFileSync(topicsPath, 'utf-8')) as Record<string, unknown>[];
  const publicTopics = rawPublicTopics.map((t) => hydrateTopicVisualFields(t, dataDir));

  if (!includeDraft) {
    const filtered = filterPublishedTopics(publicTopics, contentDir).map((t) => {
      const cleaned = { ...t };
      delete cleaned.cover;
      return cleaned;
    });
    return {
      preview: false,
      generatedAt: '2026-11-22',
      sourceLabel: '内容仓 data/topics.json（公开构建，按 publish.json 白名单输出，不含草稿与虚构夹具）',
      topics: filtered,
      releases: [],
    };
  }

  const publishTopics = readPublishWhitelist(contentDir);
  const publishSet = new Set(publishTopics);
  const localTopics = enableWorkbench ? readLocalTopics(contentDir) : [];
  const mergedTopics = enableWorkbench
    ? [
        ...publicTopics.map((t) => ({
          ...t,
          source: 'public',
          inPublishWhitelist: publishSet.has(String(t.id)),
        })),
        ...localTopics.map((t) => ({
          ...t,
          source: 'local',
          inPublishWhitelist: publishSet.has(String(t.id)),
        })),
      ]
    : publicTopics;

  const draftDisplay = loadDraftDisplay(contentDir);
  const draftPath = path.resolve(contentDir, 'data', 'draft', draftDisplay.draftFile);
  const artifactsMapPath = path.resolve(contentDir, 'data', 'preview-artifacts.json');
  const artifactsDir = path.resolve(contentDir, 'data', 'preview-artifacts');

  const draft = JSON.parse(fs.readFileSync(draftPath, 'utf-8'));
  const artifactsMap: Record<string, string> = fs.existsSync(artifactsMapPath)
    ? JSON.parse(fs.readFileSync(artifactsMapPath, 'utf-8'))
    : {};

  const runs = (draft.runs ?? []).map((run: Record<string, any>) => {
    const shortId = String(run.id).split('/').at(-1) ?? String(run.combo);
    const imgFile = artifactsMap[shortId];
    const hasFile = imgFile
      ? fs.existsSync(path.resolve(artifactsDir, imgFile))
      : false;
    const authoredArtifacts = sanitizeArtifacts(run.artifacts);
    const synthesizedArtifacts: Record<string, unknown>[] = hasFile
      ? [
          {
            type: 'image',
            label: draftDisplay.screenshotLabelTemplate.replace('{combo}', String(run.combo)),
            src: `./artifacts/${imgFile}`,
            hasSampleData: true,
          },
        ]
      : [];

    if (enableWorkbench) {
      synthesizedArtifacts.push({
        type: 'live-preview',
        label: `${String(run.combo)} · 可交互活作品沙箱（本地演示）`,
        src: `/live-demo/${encodeURIComponent(shortId)}.html`,
        poster: hasFile ? `./artifacts/${imgFile}` : undefined,
        viewports: ['desktop', 'mobile'],
        caption: '可直接在沙箱内点击排序、切换分档并测试 1440px 桌面 / 390px 手机视口表现。',
        hasSampleData: true,
        footnote: '注：本地工作台演示活作品，仅用于体验沙箱试玩与对照交互，不进入公开构建。',
      });
    }

    const baseArtifacts = authoredArtifacts.length > 0 ? authoredArtifacts : synthesizedArtifacts;

    return {
      id: shortId,
      combo: run.combo,
      harness: run.harness ?? null,
      model: run.model ?? null,
      reasoningTier: run.reasoning_tier ?? null,
      runEnvironment: run.run_environment ?? null,
      modelSourceNote: run.model_source_note ?? undefined,
      p0: run.p0 ?? null,
      statusReason: run.status_reason ?? null,
      p0FailedItems: run.p0_failed_items ?? [],
      failureTags: run.failure_tags ?? [],
      displayOnly: {
        costUsd: run.display_only?.cost_usd ?? null,
        timeImpl: run.display_only?.time_impl ?? null,
        userRounds: run.display_only?.user_rounds ?? null,
        askedUser: run.display_only?.asked_user ?? null,
        note: run.display_only?.note ?? undefined,
      },
      rawProcessPublic: false,
      artifacts: baseArtifacts,
      scores: (run.scoring ?? []).map((sc: Record<string, any>) => ({
        setId: sc.scoring_set_id,
        total: sc.total,
        rankInSet: sc.rank_in_set,
        headline: sc.headline ?? undefined,
        impression: extractPublicComment(sc.judge_impression),
        dimensions: (sc.dimensions ?? []).map(sanitizeDimension),
      })),
    };
  });

  const draftRelease = {
    id: draftDisplay.releaseId,
    topicId: draft.meta.question_id,
    trackId: draftDisplay.trackId,
    status: 'draft',
    date: draft.scoring_sets?.[0]?.judged_at ?? draftDisplay.dateFallback,
    title: draftDisplay.title,
    shortConclusion: draftDisplay.shortConclusion,
    primarySetId: null,
    rawProcessPublic: false,
    scoringSets: (draft.scoring_sets ?? []).map((s: Record<string, any>) => ({
      id: s.id,
      judge: s.judge,
      judgeKind: s.judge_kind,
      standard: s.standard,
      standardRef: s.standard_ref,
      judgedAt: s.judged_at,
      judgeEnvironment: s.judge_environment,
      primaryStatus: s.primary_status,
      notes: s.notes,
    })),
    runs,
    knownDiscrepancies: draft.known_discrepancies ?? [],
  };

  const localPaths = resolveLocalWorkspacePaths(contentDir);
  const localReleases = enableWorkbench ? readLocalReleases(contentDir) : [];
  const demoShowcase = enableWorkbench ? buildDemoShowcaseData() : { topics: [], releases: [] };
  const allTopics = enableWorkbench ? [...mergedTopics, ...demoShowcase.topics] : mergedTopics;
  const allReleases = enableWorkbench
    ? [draftRelease, ...localReleases, ...demoShowcase.releases]
    : [draftRelease];

  return {
    preview: true,
    generatedAt: '2026-11-22',
    sourceLabel: enableWorkbench
      ? `本地工作台模式：公开内容仓 + 本地工作区（${localTopics.length} 课题 / ${localReleases.length} 组本地结果 + ${demoShowcase.topics.length} 道结构示例）`
      : `内容仓 data/topics.json + data/draft/${draftDisplay.draftFile}（本地原型预览）`,
    topics: allTopics,
    releases: allReleases,
    ...(enableWorkbench
      ? {
          workbench: {
            enabled: true,
            workspaceDir: localPaths.workspaceRoot,
            exportDir: localPaths.exportDir,
            publicTopicIds: publicTopics.map((t) => String(t.id)),
            localTopicIds: localTopics.map((t) => String(t.id)),
            publishTopics,
          },
        }
      : {}),
  };
}

function personalBenchDataPlugin(
  rootDir: string,
  contentDir: string,
  includeDraft: boolean,
  enableWorkbench: boolean,
  outDirName: string,
  isBuild: boolean
): Plugin {
  const previewArtifactsDir = path.resolve(contentDir, 'data', 'preview-artifacts');
  const contentDataDir = path.resolve(contentDir, 'data');
  const localPaths = resolveLocalWorkspacePaths(contentDir);
  let resolvedOutDir = path.resolve(rootDir, outDirName);

  const attachMiddleware = (middlewares: ViteDevServer['middlewares']) => {
    if (enableWorkbench) {
      attachLocalWorkbenchMiddleware(middlewares, contentDir);
    }

    middlewares.use((req, res, next) => {
      if (!req.url) return next();
      const cleanUrl = decodeURIComponent(req.url.split('?')[0]);

      if (cleanUrl === '/data/content.json') {
        try {
          const payload = buildContentBundle(contentDir, includeDraft, enableWorkbench);
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          res.end(JSON.stringify(payload, null, 2));
          return;
        } catch (err) {
          res.statusCode = 500;
          res.end(JSON.stringify({ error: String(err) }));
          return;
        }
      }

      if (includeDraft && cleanUrl.startsWith('/artifacts/')) {
        const subPath = cleanUrl.slice('/artifacts/'.length);
        const candidate = path.resolve(previewArtifactsDir, subPath);
        if (
          candidate.startsWith(previewArtifactsDir) &&
          fs.existsSync(candidate) &&
          fs.statSync(candidate).isFile()
        ) {
          const ext = path.extname(candidate).toLowerCase();
          res.setHeader('Content-Type', MIME_MAP[ext] || 'application/octet-stream');
          res.setHeader('Cache-Control', 'no-cache');
          fs.createReadStream(candidate).pipe(res);
          return;
        }
      }

      next();
    });
  };

  return {
    name: 'personal-bench-data-bridge',
    configResolved(config) {
      resolvedOutDir = path.resolve(rootDir, config.build.outDir);
    },
    configureServer(server) {
      assertContentDir(contentDir);
      attachMiddleware(server.middlewares);
      server.watcher.add(contentDataDir);
      if (enableWorkbench) {
        // 只监听 Studio 实际读取的三个数据目录，不递归监听整个 local-workspace：
        // runs/<题>/<档>/<组合>/work/ 是受试自备的源码树（venv、克隆仓库），一组就有几十万个文件，
        // chokidar 逐个挂 fs.watch 会把事件循环和内存吃光，页面请求全部堵死。
        server.watcher.add([localPaths.topicsDir, localPaths.releasesDir, localPaths.artifactsDir]);
      }
      const reloadIfData = (changed: string) => {
        const resolved = path.resolve(changed);
        if (
          resolved.startsWith(contentDataDir) ||
          (enableWorkbench && resolved.startsWith(localPaths.workspaceRoot))
        ) {
          server.ws.send({ type: 'full-reload', path: '*' });
        }
      };
      server.watcher.on('change', reloadIfData);
      server.watcher.on('add', reloadIfData);
      server.watcher.on('unlink', reloadIfData);
    },
    closeBundle() {
      if (!isBuild) return;
      assertContentDir(contentDir);
      const targetOutDir = resolvedOutDir;
      if (!fs.existsSync(targetOutDir)) return;

      const outDataDir = path.join(targetOutDir, 'data');
      fs.mkdirSync(outDataDir, { recursive: true });
      const payload = buildContentBundle(contentDir, includeDraft, false);
      fs.writeFileSync(
        path.join(outDataDir, 'content.json'),
        JSON.stringify(payload, null, 2),
        'utf-8'
      );

      if (includeDraft && fs.existsSync(previewArtifactsDir)) {
        const outArtifactsDir = path.join(targetOutDir, 'artifacts');
        fs.mkdirSync(outArtifactsDir, { recursive: true });
        for (const entry of fs.readdirSync(previewArtifactsDir, { withFileTypes: true })) {
          if (entry.isFile()) {
            fs.copyFileSync(
              path.join(previewArtifactsDir, entry.name),
              path.join(outArtifactsDir, entry.name)
            );
          }
        }
      }
    },
  };
}

export default defineConfig(({ command, mode }) => {
  // Dev server defaults to draft-preview + local workbench; production build defaults to clean public build
  const isBuild = command === 'build';
  const includeDraft =
    mode === 'draft-preview' || (command === 'serve' && mode !== 'public');
  const enableWorkbench = command === 'serve' && mode !== 'public';
  const outDirName = mode === 'draft-preview' ? 'dist-preview' : 'dist';
  const contentDir = resolveContentDir();

  return {
    base: './',
    build: {
      outDir: outDirName,
      emptyOutDir: true,
      sourcemap: false,
    },
    plugins: [
      react(),
      tailwindcss(),
      personalBenchDataPlugin(__dirname, contentDir, includeDraft, enableWorkbench, outDirName, isBuild),
    ],
    server: {
      port: 4317,
      strictPort: false,
    },
  };
});
