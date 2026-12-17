#!/usr/bin/env node
/**
 * PersonalBench 一体化本地评测流水线 CLI：
 *   pnpm pb doctor
 *   pnpm pb kit    <topicId> [trackId]
 *   pnpm pb run    <topicId> [trackId] [--matrix <file>] [--combos a,b] [--relay] [--concurrency 2] [--timeout 300] [--dry-run] [--inherit-env]
 *                  （受试子进程默认用这台机器的系统默认环境；--inherit-env 才继承当前终端的环境，来源记入 meta.json；--relay 将选定组合串行接力）
 *   pnpm pb ingest <topicId> [trackId] [--skip-screenshots] [--replace]
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { detectAdapterBinaries, runComboWithAdapter } from './lib/adapters.mjs';
import { baselineEnv } from './lib/env.mjs';
import { writeJsonAtomic } from './lib/io.mjs';
import { cleanPngFile } from './lib/png-clean.mjs';
import { runRelayStages } from './lib/relay.mjs';
import { findBrowserExecutable, probeAndScreenshotHtml } from './lib/screenshot.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE_ROOT = path.resolve(__dirname, '..');

const argv = process.argv.slice(2);
const subcmd = argv[0];

function hasFlag(flag) {
  return argv.includes(flag);
}

function getFlagValue(flag) {
  const idx = argv.indexOf(flag);
  return idx >= 0 && argv[idx + 1] && !argv[idx + 1].startsWith('--') ? argv[idx + 1] : null;
}

function getPositionalArgs() {
  const out = [];
  for (let i = 1; i < argv.length; i += 1) {
    const token = argv[i];
    if (token.startsWith('--')) {
      if (['--content-dir', '--matrix', '--combos', '--concurrency', '--timeout'].includes(token)) {
        i += 1;
      }
      continue;
    }
    out.push(token);
  }
  return out;
}

function resolveContentDir() {
  const fromArg = getFlagValue('--content-dir') ?? process.env.CONTENT_DIR;
  return fromArg
    ? path.resolve(SITE_ROOT, fromArg)
    : path.resolve(SITE_ROOT, '..', 'personal-bench-content');
}

function getWorkspacePaths(contentDir) {
  const ws = path.join(contentDir, 'local-workspace');
  return {
    contentDir,
    ws,
    topicsDir: path.join(ws, 'topics'),
    materialsDir: path.join(ws, 'materials'),
    kitsDir: path.join(ws, 'kits'),
    runsDir: path.join(ws, 'runs'),
    releasesDir: path.join(ws, 'releases'),
    artifactsDir: path.join(ws, 'artifacts'),
    matrixFile: path.join(ws, 'matrix.json'),
  };
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf-8'));
}

function loadTopic(paths, topicId) {
  const localFile = path.join(paths.topicsDir, `${topicId}.json`);
  if (fs.existsSync(localFile)) {
    return { topic: readJson(localFile), file: localFile, source: 'local' };
  }
  const publicFile = path.join(paths.contentDir, 'data', 'topics.json');
  if (fs.existsSync(publicFile)) {
    const list = readJson(publicFile);
    if (Array.isArray(list)) {
      const found = list.find((t) => String(t.id).toLowerCase() === topicId.toLowerCase());
      if (found) return { topic: found, file: publicFile, source: 'public' };
    }
  }
  throw new Error(`未找到课题「${topicId}」（已检查 ${localFile} 与 ${publicFile}）。`);
}

function resolveTrack(topic, requestedTrackId) {
  const tracks = Array.isArray(topic.tracks) ? topic.tracks : [];
  if (tracks.length === 0) throw new Error(`课题 ${topic.id} 缺少 tracks 定义`);
  if (!requestedTrackId) return tracks[0];
  const matched = tracks.find(
    (tr) => String(tr.id).toLowerCase() === String(requestedTrackId).toLowerCase()
  );
  if (!matched) {
    throw new Error(`课题 ${topic.id} 不存在分档「${requestedTrackId}」（可用：${tracks.map((t) => t.id).join(', ')}）`);
  }
  return matched;
}

function defaultMatrixConfig() {
  return {
    version: 1,
    note: '默认组合矩阵：优先使用 agy CLI 与 Cursor CLI。可根据需要增删或设置 enabled: false。',
    combos: [
      {
        id: 'agy-gemini-flash',
        combo: 'Gemini 3.8 Flash · agy',
        adapter: 'agy',
        harness: 'Antigravity CLI (agy)',
        model: 'gemini-3.8-flash-medium',
        reasoningTier: 'medium',
        enabled: true,
      },
      {
        id: 'agy-claude-sonnet',
        combo: 'Claude Sonnet 5.5 · agy',
        adapter: 'agy',
        harness: 'Antigravity CLI (agy)',
        model: 'claude-sonnet-5-5-medium',
        reasoningTier: 'medium',
        enabled: true,
      },
      {
        id: 'agy-gemini-neon',
        combo: 'Gemini 4 Neon · agy',
        adapter: 'agy',
        harness: 'Antigravity CLI (agy)',
        model: 'gemini-4-neon-medium',
        reasoningTier: 'medium',
        enabled: true,
      },
      {
        // 模型名用 `cursor-agent --list-models` 里的完整 ID；`grok` 这种简写解析到哪个版本不确定，不能进评测记录
        id: 'cursor-grok',
        combo: 'Grok 4.7 Medium · Cursor CLI',
        adapter: 'cursor',
        harness: 'Cursor CLI',
        model: 'grok-4.7-medium',
        reasoningTier: 'medium',
        enabled: true,
      },
    ],
  };
}

function cmdDoctor(paths) {
  const bins = detectAdapterBinaries();
  const browserBin = findBrowserExecutable();

  console.log('PersonalBench 本地流水线自检 (doctor)\n');
  console.log(`- 内容仓路径 : ${paths.contentDir} ${fs.existsSync(paths.contentDir) ? '[OK]' : '[MISSING]'}`);
  console.log(`- agy CLI    : ${bins.agy ?? '未找到'}`);
  console.log(
    `- Cursor CLI : ${
      bins.cursor ?? "未安装独立终端 CLI（可执行 irm 'https://cursor.com/install?win32=true' | iex 安装）"
    }`
  );
  console.log(`- Claude CLI : ${bins.claude ?? '未找到'}`);
  console.log(`- Codex CLI  : ${bins.codex ?? '未找到'}`);
  console.log(`- Ollama CLI : ${bins.ollama ?? '未找到'}`);
  console.log(`- 无头浏览器 : ${browserBin ?? '未找到 Chromium / Edge'}`);
  try {
    const { env, source } = baselineEnv();
    const pathCount = String(env.PATH ?? env.Path ?? '').split(';').filter(Boolean).length;
    console.log(`- 受试环境   : ${source}（PATH ${pathCount} 项，取自系统默认环境）[OK]`);
  } catch (err) {
    console.log(`- 受试环境   : 读取失败 [MISSING] ${err instanceof Error ? err.message : String(err)}`);
  }
}

function cmdKit(paths, topicId, trackIdArg) {
  const { topic } = loadTopic(paths, topicId);
  const track = resolveTrack(topic, trackIdArg);
  if (!String(track.prompt || '').trim()) {
    throw new Error(
      `${topic.id}-${track.id} 是展示型课题（分档没有提示词），不生成运行包——这类课题不发提示词给受试。`
    );
  }
  const kitDir = path.join(paths.kitsDir, `${topic.id}-${track.id}`);
  ensureDir(kitDir);

  const promptMd = [
    `# ${topic.id}-${track.id} · ${topic.title}`,
    '',
    String(track.prompt || '').trim(),
    '',
  ].join('\n');

  fs.writeFileSync(path.join(kitDir, 'PROMPT.md'), promptMd, 'utf-8');

  // 仅复制题面自备材料，绝不把评分细则或 P0 隐藏项放进运行包
  const matSrc = path.join(paths.materialsDir, topic.id);
  const matDst = path.join(kitDir, 'materials');
  if (fs.existsSync(matDst)) {
    fs.rmSync(matDst, { recursive: true, force: true });
  }
  if (fs.existsSync(matSrc)) {
    fs.cpSync(matSrc, matDst, { recursive: true });
  }

  const promptHash = crypto.createHash('sha256').update(promptMd).digest('hex').slice(0, 12);
  fs.writeFileSync(
    path.join(kitDir, 'kit.json'),
    JSON.stringify(
      {
        topicId: topic.id,
        trackId: track.id,
        title: topic.title,
        promptHash,
        createdAt: new Date().toISOString(),
      },
      null,
      2
    ),
    'utf-8'
  );

  console.log(`✓ 已生成干净运行包（不含评分标准）：${kitDir}`);
  return { topic, track, kitDir };
}

function copyKitToWorkDir(kitDir, workDir) {
  fs.rmSync(workDir, { recursive: true, force: true });
  ensureDir(workDir);
  fs.copyFileSync(path.join(kitDir, 'PROMPT.md'), path.join(workDir, 'PROMPT.md'));
  const matDir = path.join(kitDir, 'materials');
  if (fs.existsSync(matDir)) {
    fs.cpSync(matDir, path.join(workDir, 'materials'), { recursive: true });
  }
}

async function cmdRun(paths, topicId, trackIdArg) {
  const { topic, track, kitDir } = cmdKit(paths, topicId, trackIdArg);
  const matrixPath = getFlagValue('--matrix')
    ? path.resolve(process.cwd(), getFlagValue('--matrix'))
    : paths.matrixFile;

  if (!fs.existsSync(matrixPath)) {
    ensureDir(path.dirname(matrixPath));
    fs.writeFileSync(matrixPath, JSON.stringify(defaultMatrixConfig(), null, 2), 'utf-8');
    console.log(`ℹ 未找到 matrix.json，已生成默认配置（agy + Cursor）：${matrixPath}`);
  }

  const matrix = readJson(matrixPath);
  let combos = Array.isArray(matrix.combos) ? matrix.combos.filter((c) => c.enabled !== false) : [];

  const filterCombos = getFlagValue('--combos');
  if (filterCombos) {
    const wanted = new Set(filterCombos.split(',').map((s) => s.trim()).filter(Boolean));
    combos = combos.filter((c) => wanted.has(c.id));
  }

  if (combos.length === 0) {
    throw new Error(`matrix.json 中没有可运行的组合（检查 ${matrixPath} 或 --combos 参数）。`);
  }

  const concurrency = Math.max(1, Number(getFlagValue('--concurrency')) || 1);
  const timeoutSec = Math.max(30, Number(getFlagValue('--timeout')) || 420);
  const dryRun = hasFlag('--dry-run');
  const inheritEnv = hasFlag('--inherit-env');
  const relayFlag = hasFlag('--relay');

  if (relayFlag) {
    if (combos.length < 2) {
      throw new Error('--relay 串行接力模式至少需要选择 2 个组合（如 --combos a,b --relay）。');
    }
    const relayId = `relay-${combos.map((c) => c.id).join('--')}`.slice(0, 48);
    combos = [
      {
        id: relayId,
        combo: combos.map((c) => c.combo || c.id).join(' → '),
        adapter: 'relay',
        stages: combos.map((c, i) => ({
          ...c,
          role: i === 0 ? '初稿' : `复核 ${i}`,
        })),
      },
    ];
  }

  console.log(`\n开始代跑 ${topic.id}-${track.id}（共 ${combos.length} 组 · 并发 ${concurrency} · 超时 ${timeoutSec}s）`);
  console.log(
    inheritEnv
      ? '⚠ 受试环境：继承当前终端环境（--inherit-env），受试可能看到本终端注入的工具'
      : 'ℹ 受试环境：系统默认环境（baseline）'
  );

  const runRoot = path.join(paths.runsDir, topic.id, track.id);
  ensureDir(runRoot);

  // agy CLI 共享本机对话服务锁，多个 agy 子进程并行容易互相卡住，强制串行队列；其他 CLI 可并发
  let agyChain = Promise.resolve();
  const runWithAdapterLock = (combo, workDir, extra) => {
    if (String(combo.adapter || 'agy').toLowerCase() === 'agy') {
      const next = agyChain.then(() =>
        runComboWithAdapter({ combo, workDir, timeoutSec, inheritEnv, ...extra })
      );
      agyChain = next.catch(() => {});
      return next;
    }
    return runComboWithAdapter({ combo, workDir, timeoutSec, inheritEnv, ...extra });
  };

  const results = [];
  let cursor = 0;

  async function worker() {
    while (cursor < combos.length) {
      const idx = cursor;
      cursor += 1;
      const combo = combos[idx];
      const runDir = path.join(runRoot, combo.id);
      const workDir = path.join(runDir, 'work');
      const relayStages = Array.isArray(combo.stages) ? combo.stages : null;

      if (dryRun) {
        if (relayStages) {
          console.log(
            `  [DRY-RUN] ${combo.id} (relay ${relayStages.length} 阶段：${relayStages.map((s) => `${s.adapter}/${s.model ?? 'default'}`).join(' → ')}) -> ${workDir}`
          );
        } else {
          console.log(`  [DRY-RUN] ${combo.id} (${combo.adapter} / ${combo.model ?? 'default'}) -> ${workDir}`);
        }
        results[idx] = { id: combo.id, status: 'dry-run', durationSeconds: 0 };
        continue;
      }

      copyKitToWorkDir(kitDir, workDir);
      const stdoutPath = path.join(runDir, 'stdout.log');
      const stderrPath = path.join(runDir, 'stderr.log');
      fs.writeFileSync(stdoutPath, '', 'utf-8');
      fs.writeFileSync(stderrPath, '', 'utf-8');
      console.log(`  ▶ 启动 [${combo.id}] (${combo.combo}) ...`);

      const out = relayStages
        ? await runRelayStages({
            combo,
            stages: relayStages,
            runDir,
            workDir,
            runStageFn: (stageCombo, stageWorkDir, extra) =>
              runWithAdapterLock(stageCombo, stageWorkDir, extra),
            onStdout: (chunk) => fs.appendFileSync(stdoutPath, chunk, 'utf-8'),
            onStderr: (chunk) => fs.appendFileSync(stderrPath, chunk, 'utf-8'),
          })
        : await runWithAdapterLock(combo, workDir, {
            onStdout: (chunk) => fs.appendFileSync(stdoutPath, chunk, 'utf-8'),
            onStderr: (chunk) => fs.appendFileSync(stderrPath, chunk, 'utf-8'),
          });
      const { stdout = '', stderr = '', ...meta } = out;
      fs.writeFileSync(stdoutPath, stdout, 'utf-8');
      fs.writeFileSync(stderrPath, stderr, 'utf-8');
      writeJsonAtomic(path.join(runDir, 'meta.json'), meta);

      const tag =
        meta.status === 'success'
          ? 'OK'
          : meta.status === 'unavailable'
            ? 'SKIP'
            : meta.status.toUpperCase();
      console.log(
        `  ■ 完成 [${combo.id}] -> ${tag} (${meta.durationSeconds}s)${meta.error ? ` · ${meta.error}` : ''}`
      );
      results[idx] = meta;
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, combos.length) }, () => worker()));
  console.log(`\n代跑结束：${results.filter((r) => r.status === 'success').length}/${results.length} 成功。`);
  if (!dryRun) {
    console.log(`下一步执行收录与自动截图：\n  node scripts/pb.mjs ingest ${topic.id} ${track.id}`);
  }
}

function findDeliverable(workDir) {
  if (!fs.existsSync(workDir)) return { kind: 'missing' };

  const candidates = [
    { root: path.join(workDir, 'dist'), entry: 'index.html' },
    { root: path.join(workDir, 'build'), entry: 'index.html' },
    { root: workDir, entry: 'index.html' },
  ];
  for (const c of candidates) {
    if (fs.existsSync(path.join(c.root, c.entry))) {
      return { kind: 'web', rootDir: c.root, entryRelPath: c.entry };
    }
  }

  // 回退查找根目录任意 .html
  const htmlFiles = fs
    .readdirSync(workDir, { withFileTypes: true })
    .filter((d) => d.isFile() && /\.html?$/i.test(d.name))
    .map((d) => d.name);
  if (htmlFiles.length > 0) {
    return { kind: 'web', rootDir: workDir, entryRelPath: htmlFiles[0] };
  }

  // 回退查找图片交付物
  const imgFiles = fs
    .readdirSync(workDir, { withFileTypes: true })
    .filter((d) => d.isFile() && /\.(png|jpe?g|webp|gif)$/i.test(d.name))
    .map((d) => d.name);
  if (imgFiles.length > 0) {
    return { kind: 'images', rootDir: workDir, files: imgFiles };
  }

  return { kind: 'none' };
}

function sanitizePngsInDir(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      sanitizePngsInDir(full);
    } else if (entry.isFile() && /\.png$/i.test(entry.name)) {
      try {
        cleanPngFile(full);
      } catch (err) {
        console.warn(`  ⚠ PNG 元数据清洗跳过（${entry.name}）：${err instanceof Error ? err.message : String(err)}`);
      }
    }
  }
}

function copyDeliverableClean(srcDir, destDir) {
  fs.rmSync(destDir, { recursive: true, force: true });
  ensureDir(destDir);
  const skipNames = new Set(['node_modules', '.git', 'PROMPT.md', 'materials']);
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    if (skipNames.has(entry.name)) continue;
    fs.cpSync(path.join(srcDir, entry.name), path.join(destDir, entry.name), { recursive: true });
  }
  sanitizePngsInDir(destDir);
}

async function cmdIngest(paths, topicId, trackIdArg) {
  const { topic } = loadTopic(paths, topicId);
  const track = resolveTrack(topic, trackIdArg);
  const skipScreenshots = hasFlag('--skip-screenshots');
  const replace = hasFlag('--replace');

  const runRoot = path.join(paths.runsDir, topic.id, track.id);
  if (!fs.existsSync(runRoot)) {
    throw new Error(`未找到代跑目录：${runRoot}（请先执行 pb run 或手动放入 runs/<topic>/<track>/<runId>/work/）`);
  }

  const runEntries = fs
    .readdirSync(runRoot, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  if (runEntries.length === 0) {
    throw new Error(`目录下没有任何交付子目录：${runRoot}`);
  }

  ensureDir(paths.releasesDir);
  const releaseFile = path.join(paths.releasesDir, `${topic.id}-${track.id}.json`);
  const existingRelease =
    !replace && fs.existsSync(releaseFile) ? readJson(releaseFile) : null;
  const existingRunMap = new Map(
    (existingRelease?.runs ?? []).map((r) => [String(r.id), r])
  );

  const ingestedRuns = [];

  for (const runId of runEntries) {
    const runDir = path.join(runRoot, runId);
    const metaPath = path.join(runDir, 'meta.json');
    const meta = fs.existsSync(metaPath) ? readJson(metaPath) : { id: runId, combo: runId };

    if (meta.status === 'unavailable') {
      console.log(`  - 跳过 [${runId}]：${meta.error || 'CLI 未安装'}`);
      continue;
    }

    const workDir = fs.existsSync(path.join(runDir, 'work'))
      ? path.join(runDir, 'work')
      : runDir;
    const deliverable = findDeliverable(workDir);
    const destArtDir = path.join(paths.artifactsDir, topic.id, runId);

    const artifacts = [];
    let p0 = null;
    let statusReason = null;
    const p0FailedItems = [];

    if (meta.status === 'error' || meta.status === 'timeout') {
      p0 = 'FAIL';
      statusReason = meta.error || `运行状态异常（${meta.status}）`;
      // 失败原因要能解释「卡在哪」：有过程记录时把工具调用次数一并写上
      if (typeof meta.toolCalls === 'number') {
        statusReason +=
          meta.status === 'timeout'
            ? `；超时前共 ${meta.toolCalls} 次工具调用`
            : `；共 ${meta.toolCalls} 次工具调用`;
      }
      p0FailedItems.push(statusReason);
    }

    if (deliverable.kind === 'web') {
      copyDeliverableClean(deliverable.rootDir, destArtDir);
      const desktopShotName = 'desktop-1440.png';
      const mobileShotName = 'mobile-390.png';
      const desktopShotPath = path.join(destArtDir, desktopShotName);
      const mobileShotPath = path.join(destArtDir, mobileShotName);

      let probe = null;
      if (!skipScreenshots) {
        try {
          console.log(`  📷 自动截图与探测 [${runId}] ...`);
          probe = await probeAndScreenshotHtml({
            artifactDir: destArtDir,
            entryRelPath: deliverable.entryRelPath,
            outDesktopPath: desktopShotPath,
            outMobilePath: mobileShotPath,
          });
          fs.writeFileSync(path.join(runDir, 'probe.json'), JSON.stringify(probe, null, 2), 'utf-8');
        } catch (err) {
          console.warn(`  ⚠ [${runId}] 自动截图失败：${err instanceof Error ? err.message : String(err)}`);
        }
      }

      if (probe) {
        const errCount = probe.consoleErrors.length + probe.pageErrors.length;
        if (!p0) {
          if (errCount > 0) {
            p0 = 'FAIL';
            statusReason = `运行期报错 ${errCount} 条（首条：${(probe.pageErrors[0] || probe.consoleErrors[0]).slice(0, 80)}）`;
            p0FailedItems.push(statusReason);
          } else if (probe.mobileOverflowPx > 2) {
            p0 = 'FAIL';
            statusReason = `390px 手机视口存在横向溢出（+${probe.mobileOverflowPx}px）`;
            p0FailedItems.push(statusReason);
          } else if (probe.desktopOverflowPx > 2) {
            p0 = 'FAIL';
            statusReason = `1440px 桌面视口存在横向溢出（+${probe.desktopOverflowPx}px）`;
            p0FailedItems.push(statusReason);
          } else {
            p0 = 'PASS';
          }
        }
        artifacts.push({
          type: 'image',
          label: '1440px 桌面成品截图',
          src: `/local-artifacts/${topic.id}/${runId}/${desktopShotName}`,
        });
        artifacts.push({
          type: 'image',
          label: '390px 手机视口截图',
          src: `/local-artifacts/${topic.id}/${runId}/${mobileShotName}`,
        });
      }

      artifacts.push({
        type: 'live-preview',
        label: '交互成品预览',
        src: `/local-artifacts/${topic.id}/${runId}/${deliverable.entryRelPath}`,
        ...(probe ? { poster: `/local-artifacts/${topic.id}/${runId}/${desktopShotName}` } : {}),
        viewports: ['desktop', 'mobile'],
        caption: probe
          ? `自动探测：Console 报错 ${probe.consoleErrors.length + probe.pageErrors.length} 条 · 390px 溢出 ${probe.mobileOverflowPx}px`
          : undefined,
      });
    } else if (deliverable.kind === 'images') {
      copyDeliverableClean(deliverable.rootDir, destArtDir);
      for (const img of deliverable.files) {
        artifacts.push({
          type: 'image',
          label: img,
          src: `/local-artifacts/${topic.id}/${runId}/${img}`,
        });
      }
    } else {
      if (!p0) {
        p0 = 'FAIL';
        statusReason = '工作目录内未找到可打开的 index.html 或作品文件';
        p0FailedItems.push(statusReason);
      }
      const excerpt = String(meta.response || meta.error || '').trim().slice(0, 1200);
      if (excerpt) {
        artifacts.push({
          type: 'code-log',
          label: '执行输出摘录',
          output: excerpt,
        });
      }
    }

    const prev = existingRunMap.get(runId);
    const timeImpl =
      typeof meta.durationSeconds === 'number' && meta.durationSeconds > 0
        ? `${meta.durationSeconds}s`
        : prev?.displayOnly?.timeImpl ?? null;

    // 流水线只发一条触发消息，「用户轮次」恒为 1。CLI 返回的 num_turns 是 agent 内部工具循环数，
    // 按各题定义不计入轮次，只作观测另记，别再写进 userRounds。（Cursor 的结果里没有这个数，为 null。）
    const pipelineDriven = Boolean(meta.adapter) || typeof meta.numTurns === 'number';
    const agentTurns = typeof meta.numTurns === 'number' ? meta.numTurns : (prev?.displayOnly?.agentTurns ?? null);

    ingestedRuns.push({
      id: runId,
      combo: meta.combo || prev?.combo || runId,
      harness: meta.harness ?? prev?.harness ?? null,
      model: meta.model ?? prev?.model ?? null,
      reasoningTier: meta.reasoningTier ?? prev?.reasoningTier ?? null,
      runEnvironment: meta.runEnvironment ?? prev?.runEnvironment ?? null,
      p0,
      statusReason,
      p0FailedItems,
      failureTags: prev?.failureTags ?? [],
      displayOnly: {
        costUsd:
          typeof meta.costUsd === 'number'
            ? meta.costUsd
            : (prev?.displayOnly?.costUsd ?? null),
        timeImpl,
        userRounds: pipelineDriven ? 1 : (prev?.displayOnly?.userRounds ?? null),
        ...(agentTurns !== null ? { agentTurns } : {}),
        askedUser: prev?.displayOnly?.askedUser ?? false,
      },
      rawProcessPublic: false,
      artifacts,
      scores: prev?.scores ?? [],
      ...(prev?.approach ? { approach: prev.approach } : {}),
      ...(prev?.approachSummary ? { approachSummary: prev.approachSummary } : {}),
      ...(prev?.tradeoffs ? { tradeoffs: prev.tradeoffs } : {}),
      ...(Array.isArray(meta.pipeline) && meta.pipeline.length > 0
        ? { pipeline: meta.pipeline }
        : prev?.pipeline
          ? { pipeline: prev.pipeline }
          : {}),
    });
  }

  if (ingestedRuns.length === 0) {
    throw new Error('没有可收录的有效交付条目（所有组合可能均被跳过或尚未执行）。');
  }

  const passCount = ingestedRuns.filter((r) => r.p0 === 'PASS').length;
  const releaseObj = {
    id: existingRelease?.id ?? `${topic.id.toLowerCase()}-${track.id.toLowerCase()}-local`,
    topicId: topic.id,
    trackId: track.id,
    status: existingRelease?.status ?? 'draft',
    date: new Date().toISOString().slice(0, 10),
    title: existingRelease?.title ?? `${topic.id}-${track.id} 本地多组合交付`,
    shortConclusion:
      // 自己生成的摘要跟着数据重算；人工改过的（不以「已自动收录」开头）原样保留
      existingRelease?.shortConclusion && !existingRelease.shortConclusion.startsWith('已自动收录')
        ? existingRelease.shortConclusion
        : `已自动收录 ${ingestedRuns.length} 份作品（${passCount} 份通过基础运行与 390px 无横溢检查${
            ingestedRuns.length - passCount > 0
              ? `，${ingestedRuns.length - passCount} 份未通过`
              : ''
          }），当前待人工或 AI 评委补充评分。`,
    primarySetId: existingRelease?.primarySetId ?? null,
    rawProcessPublic: existingRelease?.rawProcessPublic ?? false,
    scoringSets: existingRelease?.scoringSets ?? [],
    runs: ingestedRuns,
  };

  writeJsonAtomic(releaseFile, releaseObj);
  console.log(`\n✓ 已写入结果文件：${releaseFile}（共 ${ingestedRuns.length} 组）`);

  const val = spawnSync(
    process.execPath,
    [path.join(SITE_ROOT, 'scripts', 'pb-validate.mjs'), '--file', releaseFile],
    { cwd: SITE_ROOT, encoding: 'utf-8' }
  );
  if (val.stdout) process.stdout.write(val.stdout);
  if (val.stderr) process.stderr.write(val.stderr);
  if (val.status !== 0) {
    process.exit(val.status ?? 1);
  }
}

async function main() {
  const paths = getWorkspacePaths(resolveContentDir());
  const pos = getPositionalArgs();

  if (!subcmd || subcmd === 'help' || subcmd === '--help' || subcmd === '-h') {
    console.log(
      [
        'PersonalBench CLI (scripts/pb.mjs)',
        '',
        '用法：',
        '  node scripts/pb.mjs doctor',
        '  node scripts/pb.mjs kit    <topicId> [trackId]',
        '  node scripts/pb.mjs run    <topicId> [trackId] [--combos a,b] [--relay] [--concurrency 2] [--timeout 300] [--dry-run] [--inherit-env]',
        '                              受试子进程默认用系统默认环境；--inherit-env 才继承当前终端环境；--relay 将选中组合串行接力',
        '  node scripts/pb.mjs ingest <topicId> [trackId] [--skip-screenshots] [--replace]',
      ].join('\n')
    );
    return;
  }

  if (subcmd === 'doctor') {
    cmdDoctor(paths);
    return;
  }

  const topicId = pos[0];
  const trackId = pos[1];
  if (!topicId) {
    throw new Error(`子命令 ${subcmd} 缺少 <topicId> 参数。`);
  }

  if (subcmd === 'kit') {
    cmdKit(paths, topicId, trackId);
  } else if (subcmd === 'run') {
    await cmdRun(paths, topicId, trackId);
  } else if (subcmd === 'ingest') {
    await cmdIngest(paths, topicId, trackId);
  } else {
    throw new Error(`未知子命令：${subcmd}`);
  }
}

main().catch((err) => {
  console.error(`\n✗ ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
