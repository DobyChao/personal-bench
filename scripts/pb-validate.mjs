#!/usr/bin/env node
/**
 * PersonalBench 确定性数据与隐私隔离校验脚本（零外部依赖，供用户与各类 Agent 调用）。
 *
 * 用法：
 *   node scripts/pb-validate.mjs                          校验 local-workspace 下所有课题与结果
 *   node scripts/pb-validate.mjs --file <path>            校验单个课题或结果 JSON 文件
 *   node scripts/pb-validate.mjs --check-export <path>    审计公开构建/脱敏导出 content.json 是否零泄露
 *   node scripts/pb-validate.mjs --check-dist <dir>       逐文件扫描公开构建产物目录是否零泄露、无 sourcemap
 *   node scripts/pb-validate.mjs --content-dir <dir>      指定内容仓路径（默认 CONTENT_DIR 或 ../personal-bench-content）
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { auditDirectoryForLeaks, scanTextForPrivateLeaks } from './lib/io.mjs';
import { validateBlueprintSvg } from './lib/svg-sanitize.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE_ROOT = path.resolve(__dirname, '..');

const args = process.argv.slice(2);
const argValue = (flag) => {
  const idx = args.indexOf(flag);
  return idx >= 0 && args[idx + 1] ? args[idx + 1] : null;
};

const contentDirArg = argValue('--content-dir') ?? process.env.CONTENT_DIR;
const CONTENT_DIR = contentDirArg
  ? path.resolve(SITE_ROOT, contentDirArg)
  : path.resolve(SITE_ROOT, '..', 'personal-bench-content');

const WORKSPACE_DIR = path.join(CONTENT_DIR, 'local-workspace');
const LOCAL_TOPICS_DIR = path.join(WORKSPACE_DIR, 'topics');
const LOCAL_RELEASES_DIR = path.join(WORKSPACE_DIR, 'releases');
const LOCAL_ARTIFACTS_DIR = path.join(WORKSPACE_DIR, 'artifacts');

const VALID_ARTIFACT_TYPES = new Set([
  'image',
  'image-sequence',
  'video',
  'code-log',
  'link',
  'live-preview',
]);
const GUESS_WORDS = new Set(['unknown', 'n/a', 'na', 'tbd', '未知', '未记录', '待补', '猜测']);
const ID_REGEX = /^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$/;

const errors = [];
const warnings = [];

function addError(file, msg) {
  errors.push(`[ERROR] ${file}: ${msg}`);
}

function addWarn(file, msg) {
  warnings.push(`[WARN]  ${file}: ${msg}`);
}

function readJsonSafe(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch (err) {
    addError(filePath, `JSON 解析失败：${err instanceof Error ? err.message : String(err)}`);
    return null;
  }
}

function loadPublicTopics() {
  const p = path.join(CONTENT_DIR, 'data', 'topics.json');
  if (!fs.existsSync(p)) return [];
  const data = readJsonSafe(p);
  return Array.isArray(data) ? data : [];
}

function validateDimensionList(file, label, dims) {
  if (!Array.isArray(dims) || dims.length === 0) return;
  let sum = 0;
  for (const d of dims) {
    if (!d || typeof d !== 'object') {
      addError(file, `${label} 包含非对象条目`);
      continue;
    }
    if (!d.id || !d.label) {
      addError(file, `${label} 维度缺少 id 或 label`);
    }
    if (typeof d.max !== 'number' || d.max <= 0) {
      addError(file, `${label}.${d.id ?? '?'} 的 max 必须为正数`);
    } else {
      sum += d.max;
    }
  }
  if (sum !== 100) {
    addWarn(file, `${label} 各维度满分之和为 ${sum}（常规横评 100 分制建议合计为 100）`);
  }
}

function validateTopic(file, topic, publicIds) {
  if (!topic || typeof topic !== 'object' || Array.isArray(topic)) {
    addError(file, '课题 JSON 顶层必须是对象');
    return;
  }

  if (typeof topic.id !== 'string' || !ID_REGEX.test(topic.id)) {
    addError(file, 'id 必填且仅支持字母/数字/连字符/下划线（1–32 字符，如 L01）');
  } else if (publicIds.has(topic.id.toLowerCase()) && file.startsWith(LOCAL_TOPICS_DIR)) {
    addError(file, `课题 id「${topic.id}」与公开内容仓主课题冲突，请改用本地独立编号`);
  }

  if (typeof topic.title !== 'string' || !topic.title.trim()) {
    addError(file, 'title 必填且不能为空');
  }
  if (typeof topic.summary !== 'string' || !topic.summary.trim()) {
    addError(file, 'summary 必填且不能为空');
  }

  if (!Array.isArray(topic.tracks) || topic.tracks.length === 0) {
    addError(file, 'tracks 必须为非空数组（至少包含 1 个分档，如 S 档）');
  } else {
    // 展示型课题：所有分档都没有提示词（只陈述问题、呈现解决方案，不发提示词给受试）。
    // 判定口径与前端一致——有没有 prompt；要么全带，要么全不带，不能混着来。
    const lacksPrompt = (tr) =>
      !tr || typeof tr !== 'object' || typeof tr.prompt !== 'string' || !tr.prompt.trim();
    const presentation = topic.tracks.every(lacksPrompt);
    const trackIds = new Set();
    for (const tr of topic.tracks) {
      if (!tr || typeof tr !== 'object') {
        addError(file, 'tracks 包含非对象项');
        continue;
      }
      if (typeof tr.id !== 'string' || !tr.id.trim()) {
        addError(file, 'tracks[].id 不能为空');
      } else if (trackIds.has(tr.id)) {
        addError(file, `tracks 存在重复分档 id：${tr.id}`);
      } else {
        trackIds.add(tr.id);
      }
      if (typeof tr.label !== 'string' || !tr.label.trim()) {
        addError(file, `分档 ${tr.id ?? '?'} 缺少 label`);
      }
      if (!presentation && lacksPrompt(tr)) {
        addError(
          file,
          `分档 ${tr.id ?? '?'} 缺少 prompt（初始提示词）；展示型课题须所有分档都不带 prompt，不能混着来`
        );
      }
      if (Array.isArray(tr.dimensions)) {
        validateDimensionList(file, `tracks[${tr.id}].dimensions`, tr.dimensions);
      }
    }
    if (presentation) {
      const hasRubric =
        topic.tracks.some(
          (tr) =>
            (Array.isArray(tr?.dimensions) && tr.dimensions.length > 0) ||
            (Array.isArray(tr?.p0) && tr.p0.length > 0)
        ) ||
        (Array.isArray(topic.sharedDimensions) && topic.sharedDimensions.length > 0) ||
        (Array.isArray(topic.sharedP0) && topic.sharedP0.length > 0);
      if (hasRubric) {
        addWarn(file, '展示型课题（分档无 prompt）不发提示词、不做百分制评分，不应再带门槛或评分维度');
      }
      if (topic.tracks.length > 1) {
        addWarn(file, '展示型课题建议只保留 1 个分档');
      }
    }
  }

  if (Array.isArray(topic.sharedDimensions)) {
    validateDimensionList(file, 'sharedDimensions', topic.sharedDimensions);
  }

  // 校验可选蓝图封面 SVG（支持 topic.cover 路径、同目录 <id>.cover.svg 或内联 coverSvg）
  const topicDir = path.dirname(file);
  const coverRel =
    typeof topic.cover === 'string' && topic.cover.trim()
      ? topic.cover.trim()
      : typeof topic.id === 'string' && topic.id.trim()
        ? `${topic.id.trim()}.cover.svg`
        : '';
  if (typeof topic.cover === 'string' && topic.cover.trim()) {
    const resolved = path.resolve(topicDir, topic.cover.trim());
    if (!resolved.startsWith(path.resolve(topicDir))) {
      addError(file, `cover 路径越界（必须位于课题同目录或子目录）：${topic.cover}`);
    } else if (!fs.existsSync(resolved)) {
      addError(file, `cover 指定的封面文件不存在：${resolved}`);
    } else {
      const check = validateBlueprintSvg(fs.readFileSync(resolved, 'utf-8'));
      for (const e of check.errors) addError(resolved, e);
      for (const w of check.warnings) addWarn(resolved, w);
    }
  } else if (coverRel && fs.existsSync(path.join(topicDir, coverRel))) {
    const sidecar = path.join(topicDir, coverRel);
    const check = validateBlueprintSvg(fs.readFileSync(sidecar, 'utf-8'));
    for (const e of check.errors) addError(sidecar, e);
    for (const w of check.warnings) addWarn(sidecar, w);
  } else if (typeof topic.coverSvg === 'string' && topic.coverSvg.trim()) {
    const check = validateBlueprintSvg(topic.coverSvg);
    for (const e of check.errors) addError(file, `coverSvg: ${e}`);
    for (const w of check.warnings) addWarn(file, `coverSvg: ${w}`);
  }
}

function checkLocalArtifactExists(file, src, label) {
  if (typeof src !== 'string' || !src.trim()) {
    addError(file, `${label} 缺少 src`);
    return;
  }
  if (
    src.startsWith('http://') ||
    src.startsWith('https://') ||
    src.startsWith('/live-demo/') ||
    src.startsWith('/artifacts/')
  ) {
    return;
  }
  const rel = src
    .replace(/^\/local-artifacts\//, '')
    .replace(/^\/+/, '')
    .replace(/^artifacts\//, '');
  const full = path.resolve(LOCAL_ARTIFACTS_DIR, rel);
  if (!full.startsWith(path.resolve(LOCAL_ARTIFACTS_DIR))) {
    addError(file, `${label} 路径越界（不允许跳出 local-workspace/artifacts）：${src}`);
    return;
  }
  const existsAsFile = fs.existsSync(full) && fs.statSync(full).isFile();
  const existsAsIndex =
    fs.existsSync(full) &&
    fs.statSync(full).isDirectory() &&
    fs.existsSync(path.join(full, 'index.html'));
  if (!existsAsFile && !existsAsIndex) {
    addWarn(file, `${label} 指向的本地作品文件尚未落盘：${full}`);
  }
}

function checkNullableMetadata(file, runId, field, value) {
  if (value === null || value === undefined) return;
  if (typeof value === 'string' && GUESS_WORDS.has(value.trim().toLowerCase())) {
    addError(
      file,
      `run[${runId}].${field} 填写了占位词「${value}」——按 A08 规范缺失字段必须写 null，由前端统一展示「未记录」`
    );
  }
}

function validateRelease(file, rel, topicMap) {
  if (!rel || typeof rel !== 'object' || Array.isArray(rel)) {
    addError(file, '结果发布 JSON 顶层必须是对象');
    return;
  }

  if (typeof rel.topicId !== 'string' || !rel.topicId.trim()) {
    addError(file, 'topicId 必填');
  }
  if (typeof rel.trackId !== 'string' || !rel.trackId.trim()) {
    addError(file, 'trackId 必填');
  }
  if (rel.status !== 'draft' && rel.status !== 'published') {
    addError(file, `status 必须是 draft 或 published（收到：${String(rel.status)}）`);
  }

  const topic = topicMap.get(rel.topicId);
  if (rel.topicId && !topic) {
    addError(file, `topicId「${rel.topicId}」在公开题库与本地工作区中均未找到`);
  } else if (topic && Array.isArray(topic.tracks)) {
    if (!topic.tracks.some((tr) => tr.id === rel.trackId)) {
      addError(file, `trackId「${rel.trackId}」不存在于课题 ${rel.topicId} 的分档列表中`);
    }
  }

  const scoringSets = Array.isArray(rel.scoringSets) ? rel.scoringSets : [];
  const setIds = new Set();
  for (const s of scoringSets) {
    if (!s || typeof s !== 'object' || !s.id || !s.judge || !s.standard) {
      addError(file, 'scoringSets 每项都必须包含 id、judge、standard');
      continue;
    }
    if (setIds.has(s.id)) {
      addError(file, `scoringSets 存在重复 id：${s.id}`);
    }
    setIds.add(s.id);
  }

  if (rel.primarySetId !== null && rel.primarySetId !== undefined) {
    if (!setIds.has(rel.primarySetId)) {
      addError(file, `primarySetId「${rel.primarySetId}」不在 scoringSets 列表中`);
    }
  } else if (rel.status === 'published' && scoringSets.length > 0) {
    addWarn(file, '正式发布（status=published）且含评分集时，应由用户明确指定 primarySetId');
  }

  if (!Array.isArray(rel.runs) || rel.runs.length === 0) {
    addError(file, 'runs 必须为非空数组');
    return;
  }

  const runIds = new Set();
  for (const run of rel.runs) {
    if (!run || typeof run !== 'object') {
      addError(file, 'runs 包含非对象条目');
      continue;
    }
    const rid = String(run.id ?? '');
    if (!rid) {
      addError(file, 'runs[].id 必填');
      continue;
    }
    if (runIds.has(rid)) {
      addError(file, `runs 存在重复 id：${rid}`);
    }
    runIds.add(rid);

    if (typeof run.combo !== 'string' || !run.combo.trim()) {
      addError(file, `run[${rid}] 缺少 combo（组合或方案名称）`);
    }

    // A08: 缺失元数据写 null，不写占位词
    checkNullableMetadata(file, rid, 'model', run.model);
    checkNullableMetadata(file, rid, 'harness', run.harness);
    checkNullableMetadata(file, rid, 'reasoningTier', run.reasoningTier);
    checkNullableMetadata(file, rid, 'runEnvironment', run.runEnvironment);

    // A12: P0 FAIL 必须附原因
    const hasReason =
      (typeof run.statusReason === 'string' && run.statusReason.trim().length > 0) ||
      (Array.isArray(run.p0FailedItems) && run.p0FailedItems.length > 0);
    if (typeof run.p0 === 'string' && run.p0.toUpperCase() === 'FAIL' && !hasReason) {
      addError(file, `run[${rid}] 的 p0 为 FAIL，按 A12 必须提供 statusReason 或 p0FailedItems 原因`);
    }

    // 校验作品列表
    const artifacts = Array.isArray(run.artifacts) ? run.artifacts : [];
    for (let i = 0; i < artifacts.length; i += 1) {
      const art = artifacts[i];
      if (!art || typeof art !== 'object' || !VALID_ARTIFACT_TYPES.has(art.type)) {
        addError(file, `run[${rid}].artifacts[${i}] type 无效：${String(art?.type)}`);
        continue;
      }
      if (art.type === 'image' || art.type === 'video' || art.type === 'live-preview') {
        checkLocalArtifactExists(file, art.src, `run[${rid}].artifacts[${i}]`);
      } else if (art.type === 'image-sequence') {
        if (!Array.isArray(art.frames) || art.frames.length === 0) {
          addError(file, `run[${rid}].artifacts[${i}] image-sequence 缺少 frames`);
        } else {
          art.frames.forEach((f, fIdx) =>
            checkLocalArtifactExists(file, f?.src, `run[${rid}].artifacts[${i}].frames[${fIdx}]`)
          );
        }
      }
    }

    // 校验评分集与 A11/A12
    const scores = Array.isArray(run.scores) ? run.scores : [];
    for (const sc of scores) {
      if (!sc || typeof sc !== 'object') continue;
      if (!setIds.has(sc.setId)) {
        addError(file, `run[${rid}].scores 引用了未声明的 setId「${sc.setId}」`);
      }
      if (typeof sc.total !== 'number' || Number.isNaN(sc.total) || sc.total < 0 || sc.total > 100) {
        addError(file, `run[${rid}].scores[${sc.setId}].total 必须为 0–100 的数字（未出结果请省略该评分条目，勿用 0 顶替）`);
      } else if (sc.total === 0 && !hasReason && !sc.headline) {
        addError(file, `run[${rid}].scores[${sc.setId}].total 为 0，按 A12 必须附 statusReason 或 headline 说明原因`);
      }
      if (Array.isArray(sc.dimensions)) {
        for (const d of sc.dimensions) {
          if (d?.score === 0) {
            const cText =
              typeof d.comment === 'string'
                ? d.comment.trim()
                : typeof d.comment?.text === 'string'
                  ? d.comment.text.trim()
                  : '';
            if (!cText) {
              addWarn(file, `run[${rid}] 维度「${d.label ?? d.id}」为 0 分，建议补一句评语说明原因（A12）`);
            }
          }
        }
      }
    }
  }
}

function checkExportFile(exportPath) {
  const fullPath = path.resolve(process.cwd(), exportPath);
  if (!fs.existsSync(fullPath)) {
    addError(fullPath, '导出文件不存在');
    return;
  }
  const raw = fs.readFileSync(fullPath, 'utf-8');
  const parsed = readJsonSafe(fullPath);
  if (!parsed) return;

  if (parsed.preview !== false) {
    addError(fullPath, '公开导出包的 preview 必须为 false');
  }
  if (parsed.workbench !== undefined) {
    addError(fullPath, '公开导出包不得包含 workbench 字段');
  }
  for (const forbidden of ['"withheld"', '/live-demo/', '/local-artifacts/', 'local-workspace', '"isDemo"']) {
    if (raw.includes(forbidden)) {
      addError(fullPath, `公开导出包命中禁止泄露关键字：${forbidden}`);
    }
  }
  for (const hit of scanTextForPrivateLeaks(raw)) {
    addError(fullPath, hit);
  }
  if (Array.isArray(parsed.topics)) {
    for (const t of parsed.topics) {
      if (t.source !== undefined || t.isDemo !== undefined || t.inPublishWhitelist !== undefined) {
        addError(fullPath, `公开课题 ${t.id} 未剥离内部字段（source / isDemo / inPublishWhitelist）`);
      }
    }
  }
  console.log(
    `审计目标：${fullPath}（${Array.isArray(parsed.topics) ? parsed.topics.length : 0} 课题，${Array.isArray(parsed.releases) ? parsed.releases.length : 0} 发布）`
  );
}

function checkDistDir(distDir) {
  const fullDir = path.resolve(process.cwd(), distDir);
  if (!fs.existsSync(fullDir)) {
    addError(fullDir, '公开构建目录不存在');
    return;
  }
  const contentJson = path.join(fullDir, 'data', 'content.json');
  if (!fs.existsSync(contentJson)) {
    addError(fullDir, '缺少 data/content.json');
  } else {
    checkExportFile(contentJson);
  }
  const { filesScanned, hits } = auditDirectoryForLeaks(fullDir, {
    extraForbidden: ['/live-demo/', '/local-artifacts/', 'DEMO-C01', 'DEMO-S01'],
    forbidSourceMaps: true,
  });
  for (const hit of hits) {
    addError(fullDir, hit);
  }
  console.log(`产物逐文件审计：${fullDir}（共扫描 ${filesScanned} 个文件）`);
}

function main() {
  const checkDistArg = argValue('--check-dist');
  const checkExportArg = argValue('--check-export');
  if (checkDistArg) {
    checkDistDir(checkDistArg);
  } else if (checkExportArg) {
    checkExportFile(checkExportArg);
  } else {
    const publicTopics = loadPublicTopics();
    const publicIds = new Set(publicTopics.map((t) => String(t.id).toLowerCase()));
    const topicMap = new Map(publicTopics.map((t) => [String(t.id), t]));

    // 预加载本地课题以支持 release 引用检查
    if (fs.existsSync(LOCAL_TOPICS_DIR)) {
      for (const entry of fs.readdirSync(LOCAL_TOPICS_DIR, { withFileTypes: true })) {
        if (!entry.isFile() || !entry.name.endsWith('.json')) continue;
        const p = path.join(LOCAL_TOPICS_DIR, entry.name);
        const obj = readJsonSafe(p);
        if (obj && typeof obj.id === 'string') {
          topicMap.set(obj.id, obj);
        }
      }
    }

    const singleFile = argValue('--file');
    if (singleFile) {
      const target = path.resolve(process.cwd(), singleFile);
      if (!fs.existsSync(target)) {
        addError(target, '文件不存在');
      } else {
        const obj = readJsonSafe(target);
        if (obj) {
          if ('topicId' in obj && 'runs' in obj) {
            validateRelease(target, obj, topicMap);
          } else {
            validateTopic(target, obj, publicIds);
          }
        }
      }
    } else {
      let topicCount = 0;
      let releaseCount = 0;

      if (fs.existsSync(LOCAL_TOPICS_DIR)) {
        for (const entry of fs.readdirSync(LOCAL_TOPICS_DIR, { withFileTypes: true })) {
          if (!entry.isFile() || !entry.name.endsWith('.json')) continue;
          topicCount += 1;
          const p = path.join(LOCAL_TOPICS_DIR, entry.name);
          const obj = readJsonSafe(p);
          if (obj) validateTopic(p, obj, publicIds);
        }
      }

      if (fs.existsSync(LOCAL_RELEASES_DIR)) {
        for (const entry of fs.readdirSync(LOCAL_RELEASES_DIR, { withFileTypes: true })) {
          if (!entry.isFile() || !entry.name.endsWith('.json')) continue;
          releaseCount += 1;
          const p = path.join(LOCAL_RELEASES_DIR, entry.name);
          const obj = readJsonSafe(p);
          if (obj) validateRelease(p, obj, topicMap);
        }
      }

      console.log(
        `PersonalBench 校验扫描完成：内容仓 ${CONTENT_DIR} · 本地课题 ${topicCount} 个 · 本地结果 ${releaseCount} 份`
      );
    }
  }

  for (const w of warnings) console.warn(w);
  for (const e of errors) console.error(e);

  if (errors.length > 0) {
    console.error(`\n校验失败：发现 ${errors.length} 处错误，${warnings.length} 处提醒。请按上方提示修复后重跑。`);
    process.exit(1);
  }
  console.log(`\n校验通过：0 错误，${warnings.length} 处提醒。`);
}

main();
