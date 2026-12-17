/**
 * PersonalBench 串行接力（Relay）编排模块：
 * - 让多组 CLI 在同一隔离工作区 workDir 内依次接力（如初稿 -> 复核/重构）
 * - 每阶段结束后校验 PROMPT.md 未被篡改，记录阶段产物指纹与 stage-N-meta.json
 * - 汇总生成标准 pipeline: [{ role, actor, handoff }]，供 pb ingest 自动收录
 */
import fs from 'node:fs';
import path from 'node:path';
import { sha256, writeJsonAtomic } from './io.mjs';

/** 收集当前工作目录的交付快照指纹（跳过 PROMPT.md / materials / node_modules / .git）。 */
export function snapshotDeliverableFingerprint(workDir) {
  if (!fs.existsSync(workDir)) return { fileCount: 0, primaryFile: null, handoff: '无交付文件' };
  const skip = new Set(['node_modules', '.git', 'PROMPT.md', 'materials']);
  const preferred = [
    path.join('dist', 'index.html'),
    path.join('build', 'index.html'),
    'index.html',
  ];
  for (const rel of preferred) {
    const full = path.join(workDir, rel);
    if (fs.existsSync(full) && fs.statSync(full).isFile()) {
      const hash = sha256(fs.readFileSync(full)).slice(0, 12);
      return {
        fileCount: 1,
        primaryFile: rel.replaceAll('\\', '/'),
        handoff: `${rel.replaceAll('\\', '/')} · SHA-256 ${hash}`,
      };
    }
  }
  const files = fs
    .readdirSync(workDir, { withFileTypes: true })
    .filter((d) => d.isFile() && !skip.has(d.name))
    .map((d) => d.name)
    .sort();
  if (files.length === 0) {
    return { fileCount: 0, primaryFile: null, handoff: '无交付文件' };
  }
  const first = files[0];
  const hash = sha256(fs.readFileSync(path.join(workDir, first))).slice(0, 12);
  return {
    fileCount: files.length,
    primaryFile: first,
    handoff:
      files.length === 1
        ? `${first} · SHA-256 ${hash}`
        : `${first} 等 ${files.length} 个文件 · SHA-256 ${hash}`,
  };
}

/**
 * 执行一组串行接力阶段。
 * runStageFn: (stageCombo, workDir, extra) => Promise<metaWithStdoutStderr>
 */
export async function runRelayStages({
  combo,
  stages,
  runDir,
  workDir,
  runStageFn,
  onStdout,
  onStderr,
}) {
  if (!Array.isArray(stages) || stages.length < 2) {
    throw new Error('串行接力（relay）至少需要 2 个阶段');
  }
  const promptPath = path.join(workDir, 'PROMPT.md');
  if (!fs.existsSync(promptPath)) {
    throw new Error(`接力工作区缺少 PROMPT.md：${promptPath}`);
  }
  const originalPromptHash = sha256(fs.readFileSync(promptPath));
  const startedAt = new Date().toISOString();
  const pipeline = [];
  const stageMetas = [];
  let combinedStdout = '';
  let combinedStderr = '';
  let totalDuration = 0;
  let totalTurns = 0;
  let hasTurns = false;
  let totalToolCalls = 0;
  let hasToolCalls = false;
  let totalCostUsd = 0;
  let hasCost = false;
  let finalStatus = 'success';
  let finalError = null;
  let environmentSource = null;

  for (let i = 0; i < stages.length; i += 1) {
    const rawStage = stages[i];
    const role = rawStage.role || (i === 0 ? '初稿' : `复核 ${i}`);
    const stageCombo = {
      ...rawStage,
      id: `${combo.id}-stage-${i}`,
      combo: rawStage.combo || rawStage.harness || rawStage.adapter || `stage-${i}`,
    };
    const header = `\n=== [Relay Stage ${i + 1}/${stages.length}] ${role} (${stageCombo.adapter}${stageCombo.model ? ` · ${stageCombo.model}` : ''}) ===\n`;
    combinedStdout += header;
    if (onStdout) onStdout(header);

    const out = await runStageFn(stageCombo, workDir, {
      relayStageIndex: i,
      relayRole: role,
      onStdout: (chunk) => {
        combinedStdout += chunk;
        if (onStdout) onStdout(chunk);
      },
      onStderr: (chunk) => {
        combinedStderr += chunk;
        if (onStderr) onStderr(chunk);
      },
    });

    const { stdout = '', stderr = '', ...stageMeta } = out;
    if (!environmentSource && stageMeta.environmentSource) {
      environmentSource = stageMeta.environmentSource;
    }
    totalDuration += Number(stageMeta.durationSeconds) || 0;
    if (typeof stageMeta.numTurns === 'number') {
      totalTurns += stageMeta.numTurns;
      hasTurns = true;
    }
    if (typeof stageMeta.toolCalls === 'number') {
      totalToolCalls += stageMeta.toolCalls;
      hasToolCalls = true;
    }
    if (typeof stageMeta.costUsd === 'number') {
      totalCostUsd += stageMeta.costUsd;
      hasCost = true;
    }

    const snap = snapshotDeliverableFingerprint(workDir);
    const actor =
      stageMeta.combo && stageMeta.combo !== stageCombo.id
        ? stageMeta.combo
        : `${stageMeta.harness || stageCombo.adapter}${stageMeta.model ? ` · ${stageMeta.model}` : ''}`;

    const stageRecord = {
      index: i,
      role,
      actor,
      handoff: snap.handoff,
      ...stageMeta,
    };
    stageMetas.push(stageRecord);
    writeJsonAtomic(path.join(runDir, `stage-${i}-meta.json`), stageRecord);
    pipeline.push({ role, actor, handoff: snap.handoff });

    if (stageMeta.status !== 'success') {
      finalStatus = stageMeta.status === 'unavailable' ? 'unavailable' : stageMeta.status || 'error';
      finalError = `接力第 ${i + 1} 阶段（${role}）未完成：${stageMeta.error || stageMeta.status}`;
      break;
    }

    // 防篡改护栏：受试不得修改原始 PROMPT.md
    const currentPromptHash = fs.existsSync(promptPath) ? sha256(fs.readFileSync(promptPath)) : null;
    if (currentPromptHash !== originalPromptHash) {
      finalStatus = 'error';
      finalError = `接力第 ${i + 1} 阶段（${role}）修改或删除了 PROMPT.md，已中止后续接力`;
      break;
    }

    // 非终段必须留下可交接交付文件
    if (i + 1 < stages.length && snap.fileCount === 0) {
      finalStatus = 'error';
      finalError = `接力第 ${i + 1} 阶段（${role}）未产出任何可交接文件，已中止后续接力`;
      break;
    }
  }

  const harnesses = stageMetas.map((s) => s.harness || s.adapter).filter(Boolean);
  const models = stageMetas.map((s) => s.model).filter(Boolean);

  return {
    id: combo.id,
    combo: combo.combo || pipeline.map((p) => p.actor).join(' → '),
    adapter: 'relay',
    status: finalStatus,
    harness: combo.harness || (harnesses.length > 0 ? harnesses.join(' → ') : null),
    model: combo.model ?? (models.length > 0 ? models.join(' → ') : null),
    reasoningTier: combo.reasoningTier ?? null,
    runEnvironment: `串行接力（${stages.length} 阶段隔离目录）`,
    environmentSource: environmentSource ?? 'baseline',
    startedAt,
    finishedAt: new Date().toISOString(),
    durationSeconds: Math.round(totalDuration * 10) / 10,
    ...(hasTurns ? { numTurns: totalTurns } : {}),
    ...(hasToolCalls ? { toolCalls: totalToolCalls } : {}),
    ...(hasCost ? { costUsd: Math.round(totalCostUsd * 10000) / 10000 } : {}),
    pipeline,
    stages: stageMetas.map(({ role, actor, status, durationSeconds, handoff, error }) => ({
      role,
      actor,
      status,
      durationSeconds,
      handoff,
      ...(error ? { error } : {}),
    })),
    response: stageMetas.at(-1)?.response ?? null,
    stdout: combinedStdout,
    stderr: combinedStderr,
    error: finalError,
  };
}
