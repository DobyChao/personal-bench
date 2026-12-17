/**
 * PersonalBench 多组合代跑适配器：
 * 原生支持 agy / Cursor / Claude Code / Codex / Ollama，以及安全的数组参数 custom 适配器与兼容旧版 command 模板。
 *
 * 受试子进程一律默认使用这台机器的系统默认环境（见 env.mjs），不继承启动本脚本的终端或 harness 的环境。
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { StringDecoder } from 'node:string_decoder';
import { baselineEnv } from './env.mjs';

const MAX_CAPTURE_BYTES = 512 * 1024;

function whichSync(bin) {
  const cmd = process.platform === 'win32' ? 'where' : 'which';
  const res = spawnSync(cmd, [bin], { encoding: 'utf-8' });
  if (res.status !== 0 || !res.stdout) return null;
  const candidates = res.stdout
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter((p) => p && fs.existsSync(p));
  if (candidates.length === 0) return null;
  if (process.platform === 'win32') {
    const preferred = candidates.find((p) => /\.(exe|cmd|bat|ps1)$/i.test(p));
    if (preferred) return preferred;
  }
  return candidates[0];
}

export function resolveAgyBinary() {
  const fromPath = whichSync('agy');
  if (fromPath) return fromPath;
  const localAppData = process.env.LOCALAPPDATA;
  if (localAppData) {
    const candidate = path.join(localAppData, 'agy', 'bin', 'agy.exe');
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

export function resolveCursorAgentBinary() {
  for (const name of ['cursor-agent', 'agent']) {
    const found = whichSync(name);
    if (found) return found;
  }
  const candidates = [];
  if (process.env.LOCALAPPDATA) {
    candidates.push(
      path.join(process.env.LOCALAPPDATA, 'cursor-agent', 'agent.exe'),
      path.join(process.env.LOCALAPPDATA, 'cursor-agent', 'cursor-agent.exe'),
      path.join(process.env.LOCALAPPDATA, 'cursor-agent', 'cursor-agent.cmd')
    );
  }
  const home = process.env.HOME || process.env.USERPROFILE;
  if (home) {
    candidates.push(
      path.join(home, '.local', 'bin', 'agent.exe'),
      path.join(home, '.local', 'bin', 'cursor-agent.exe'),
      path.join(home, '.local', 'bin', 'agent'),
      path.join(home, '.local', 'bin', 'cursor-agent')
    );
  }
  return candidates.find((p) => fs.existsSync(p)) ?? null;
}

export function resolveClaudeBinary() {
  const fromPath = whichSync('claude');
  if (fromPath) return fromPath;
  const candidates = [];
  const home = process.env.HOME || process.env.USERPROFILE;
  if (home) {
    candidates.push(
      path.join(home, '.local', 'bin', 'claude.exe'),
      path.join(home, '.local', 'bin', 'claude'),
      path.join(home, '.claude', 'local', 'claude.exe')
    );
  }
  if (process.env.APPDATA) {
    candidates.push(path.join(process.env.APPDATA, 'npm', 'claude.cmd'));
  }
  return candidates.find((p) => fs.existsSync(p)) ?? null;
}

export function resolveCodexBinary() {
  const fromPath = whichSync('codex');
  if (fromPath) return fromPath;
  const candidates = [];
  const home = process.env.HOME || process.env.USERPROFILE;
  if (home) {
    candidates.push(
      path.join(home, '.local', 'bin', 'codex.exe'),
      path.join(home, '.local', 'bin', 'codex')
    );
  }
  if (process.env.APPDATA) {
    candidates.push(path.join(process.env.APPDATA, 'npm', 'codex.cmd'));
  }
  return candidates.find((p) => fs.existsSync(p)) ?? null;
}

export function resolveOllamaBinary() {
  const fromPath = whichSync('ollama');
  if (fromPath) return fromPath;
  const candidates = [];
  if (process.env.LOCALAPPDATA) {
    candidates.push(path.join(process.env.LOCALAPPDATA, 'Programs', 'Ollama', 'ollama.exe'));
  }
  return candidates.find((p) => fs.existsSync(p)) ?? null;
}

export function detectAdapterBinaries() {
  return {
    agy: resolveAgyBinary(),
    cursor: resolveCursorAgentBinary(),
    claude: resolveClaudeBinary(),
    codex: resolveCodexBinary(),
    ollama: resolveOllamaBinary(),
  };
}

/** 解析 JSONL 事件流，跳过空行或超时截断的不完整尾行。 */
function parseJsonLines(stdout) {
  const events = [];
  for (const line of String(stdout || '').replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('{')) continue;
    try {
      const obj = JSON.parse(trimmed);
      if (obj && typeof obj === 'object') events.push(obj);
    } catch {
      // 超时截断或普通日志行，跳过
    }
  }
  return events;
}

/** 解析 Claude Code `--output-format stream-json` 事件流。 */
export function parseClaudeStreamJson(stdout) {
  const events = parseJsonLines(stdout);
  const init = events.find((ev) => ev.type === 'system' && ev.subtype === 'init') ?? null;
  const result = events.findLast((ev) => ev.type === 'result') ?? null;
  let toolCalls = 0;
  for (const ev of events) {
    if (ev.type === 'assistant' && Array.isArray(ev.message?.content)) {
      for (const block of ev.message.content) {
        if (block?.type === 'tool_use') toolCalls += 1;
      }
    } else if (ev.type === 'tool_call' && ev.subtype === 'started') {
      toolCalls += 1;
    }
  }
  return {
    events,
    reportedModel: typeof init?.model === 'string' && init.model.trim() ? init.model.trim() : null,
    isError: result?.is_error === true,
    numTurns: typeof result?.num_turns === 'number' ? result.num_turns : null,
    apiDurationSeconds:
      typeof result?.duration_ms === 'number' ? Math.round(result.duration_ms / 100) / 10 : null,
    costUsd:
      typeof result?.total_cost_usd === 'number' && Number.isFinite(result.total_cost_usd)
        ? Math.round(result.total_cost_usd * 10000) / 10000
        : null,
    sessionId: result?.session_id ?? init?.session_id ?? null,
    usage: result?.usage ?? null,
    response: typeof result?.result === 'string' ? result.result : null,
    toolCalls,
  };
}

/** 解析 Codex CLI `codex exec --json` 事件流。 */
export function parseCodexJsonl(stdout) {
  const events = parseJsonLines(stdout);
  let failed = false;
  let failureMessage = null;
  let reportedModel = null;
  let toolCalls = 0;
  let usage = null;
  let response = null;
  let threadId = null;

  for (const ev of events) {
    if (ev.type === 'thread.started' && typeof ev.thread_id === 'string') {
      threadId = ev.thread_id;
    }
    if (typeof ev.model === 'string' && ev.model.trim() && !reportedModel) {
      reportedModel = ev.model.trim();
    }
    if (ev.type === 'system' && ev.subtype === 'init' && typeof ev.model === 'string' && ev.model.trim()) {
      reportedModel = ev.model.trim();
    }
    if (ev.type === 'turn.failed' || ev.type === 'error') {
      failed = true;
      const msg = ev.error?.message ?? ev.message ?? ev.reason;
      if (typeof msg === 'string' && msg.trim()) failureMessage = msg.trim();
    }
    if (ev.type === 'result' && ev.is_error === true) {
      failed = true;
      if (typeof ev.result === 'string' && ev.result.trim()) failureMessage = ev.result.trim();
    }
    if (ev.type === 'turn.completed' && ev.usage) {
      usage = ev.usage;
    }
    if (
      (ev.type === 'item.started' || ev.type === 'item.completed') &&
      ev.item &&
      typeof ev.item === 'object'
    ) {
      if (
        ev.type === 'item.started' &&
        ['command_execution', 'mcp_tool_call', 'file_change', 'web_search'].includes(ev.item.type)
      ) {
        toolCalls += 1;
      }
      if (
        ev.type === 'item.completed' &&
        (ev.item.type === 'agent_message' || ev.item.type === 'message') &&
        typeof ev.item.text === 'string'
      ) {
        response = ev.item.text;
      }
    }
  }

  return {
    events,
    failed,
    failureMessage,
    reportedModel,
    toolCalls,
    usage,
    response,
    sessionId: threadId,
  };
}

/** 构造安全的数组参数 custom 适配器调用规格（禁用 shell 拼接，防止注入）。 */
export function buildCustomCommandSpec(combo, workDir) {
  const bin = combo?.bin;
  if (typeof bin !== 'string' || !path.isAbsolute(bin)) {
    throw new Error('custom 适配器必须提供可执行文件的绝对路径（bin）');
  }
  if (!fs.existsSync(bin) || !fs.statSync(bin).isFile()) {
    throw new Error(`custom 适配器指定的可执行文件不存在：${bin}`);
  }
  const rawArgs = combo?.args;
  if (
    !Array.isArray(rawArgs) ||
    rawArgs.length > 64 ||
    !rawArgs.every((s) => typeof s === 'string' && s.length < 8192)
  ) {
    throw new Error('custom 适配器的 args 必须是长度不超过 64 的字符串数组');
  }
  const model = String(combo.model ?? '');
  if (model.length > 160 || model.startsWith('-') || /[\r\n\0]/.test(model)) {
    throw new Error('model 参数不合法');
  }
  const outputFile = typeof combo.outputFile === 'string' ? combo.outputFile.trim() : '';
  const replacements = {
    model,
    workDir,
    promptFile: path.join(workDir, 'PROMPT.md'),
    output: outputFile,
  };
  const args = rawArgs.map((s) =>
    s.replace(/\{(model|workDir|promptFile|output)\}/g, (_, key) => replacements[key] ?? '')
  );
  return {
    bin,
    args,
    capture: combo.capture === true,
    outputFile,
  };
}

/** 在 Windows 上安全拉起 .cmd/.bat/.ps1 包装器：优先直接走同目录 .ps1，避免 cmd.exe 拆散中文参数。 */
function prepareWindowsLaunch(bin, args, childEnv) {
  if (process.platform !== 'win32') return { bin, args, shell: false };
  const isCmd = /\.(cmd|bat)$/i.test(bin);
  const ps1 = bin.replace(/\.(cmd|bat)$/i, '.ps1');
  if (isCmd && fs.existsSync(ps1)) {
    const systemRoot = childEnv.SystemRoot ?? childEnv.SYSTEMROOT ?? process.env.SystemRoot;
    const winPs = systemRoot && path.join(systemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    return {
      bin: winPs && fs.existsSync(winPs) ? winPs : 'powershell.exe',
      args: ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ps1, ...args],
      shell: false,
    };
  }
  return { bin, args, shell: isCmd };
}

function spawnWithTimeout({
  bin,
  args,
  cwd,
  timeoutSec,
  shell = false,
  env,
  stdinText = null,
  captureLimit = 0,
  onStdout,
  onStderr,
}) {
  return new Promise((resolve) => {
    const startedAt = Date.now();
    const child = spawn(bin, args, {
      cwd,
      shell,
      env,
      stdio: [stdinText !== null ? 'pipe' : 'ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });

    let stdout = '';
    let stderr = '';
    let timedOut = false;
    let captureExceeded = false;

    const killTree = () => {
      if (process.platform === 'win32' && child.pid) {
        spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
      } else {
        child.kill('SIGKILL');
      }
    };

    // 按块直接 toString 会把跨块的多字节 UTF-8 字符切碎，用 StringDecoder 攒够字节再出字。
    const outDecoder = new StringDecoder('utf8');
    const errDecoder = new StringDecoder('utf8');
    const takeOut = (text) => {
      stdout += text;
      if (captureLimit > 0 && Buffer.byteLength(stdout) > captureLimit) {
        captureExceeded = true;
        killTree();
      }
      if (onStdout) onStdout(text);
    };
    const takeErr = (text) => {
      stderr += text;
      if (onStderr) onStderr(text);
    };

    const timer = setTimeout(() => {
      timedOut = true;
      killTree();
    }, timeoutSec * 1000);

    child.stdout.on('data', (d) => takeOut(outDecoder.write(d)));
    child.stderr.on('data', (d) => takeErr(errDecoder.write(d)));
    if (stdinText !== null && child.stdin) {
      child.stdin.on('error', () => {});
      child.stdin.end(stdinText);
    }
    child.on('error', (err) => {
      clearTimeout(timer);
      takeOut(outDecoder.end());
      takeErr(errDecoder.end());
      resolve({
        code: -1,
        timedOut,
        captureExceeded,
        durationMs: Date.now() - startedAt,
        stdout,
        stderr: `${stderr}\n${err.message}`.trim(),
      });
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      takeOut(outDecoder.end());
      takeErr(errDecoder.end());
      resolve({
        code: typeof code === 'number' ? code : -1,
        timedOut,
        captureExceeded,
        durationMs: Date.now() - startedAt,
        stdout,
        stderr,
      });
    });
  });
}

export function buildTriggerPrompt(workDir, { relayStageIndex = 0, relayRole = '' } = {}) {
  const base =
    '请先读取当前工作目录下的 PROMPT.md（以及 materials/ 目录，如果存在），并严格完成其中的全部任务要求。' +
    `所有代码、数据与最终交付文件必须放在当前工作目录内（${workDir}），不要读取或修改该工作目录之外的文件。` +
    '不要修改 PROMPT.md 或 materials/ 内的原始题面文件。';
  if (relayStageIndex > 0) {
    const roleHint = relayRole ? `你当前承担协作链路的「${relayRole}」环节，` : '你当前承担接力复核环节，';
    return (
      `${roleHint}请先检查当前工作目录内上一阶段已产出的交付物，对照 PROMPT.md 逐项复核并直接改进完善，确保最终交付质量更高。` +
      base +
      '自检完成后若有自行启动的后台服务进程，请在最终汇报前停止以免阻塞命令退出，并在回复中说明本阶段改动与自检结果。'
    );
  }
  return (
    base +
    '自检完成后若有自行启动的后台服务进程，请在最终汇报前停止以免阻塞命令退出，并在 README 与回复中写明启动方式、访问地址与自检结果。'
  );
}

function validateModelParam(model) {
  if (model === null || model === undefined || model === '') return null;
  const s = String(model).trim();
  if (!s) return null;
  if (s.length > 160 || s.startsWith('-') || /[\r\n\0]/.test(s)) {
    throw new Error(`非法模型参数：${s.slice(0, 60)}`);
  }
  return s;
}

export async function runComboWithAdapter({
  combo,
  workDir,
  timeoutSec = 420,
  inheritEnv = false,
  relayStageIndex = 0,
  relayRole = '',
  onStdout,
  onStderr,
}) {
  const adapter = String(combo.adapter || 'agy').toLowerCase();
  const requestedModel = validateModelParam(combo.model);
  const trigger = buildTriggerPrompt(workDir, { relayStageIndex, relayRole });
  const startedIso = new Date().toISOString();

  // 受试一律用这台机器的系统默认环境；--inherit-env 仅作显式出口，来源如实记入 meta.json
  const { env: childEnv, source: environmentSource } = inheritEnv
    ? { env: { ...process.env }, source: 'inherited' }
    : baselineEnv();

  if (adapter === 'agy') {
    const bin = resolveAgyBinary();
    if (!bin) {
      return {
        id: combo.id,
        combo: combo.combo || combo.id,
        adapter,
        status: 'unavailable',
        harness: combo.harness || 'Antigravity CLI (agy)',
        model: requestedModel,
        reasoningTier: combo.reasoningTier ?? null,
        runEnvironment: 'agy CLI',
        startedAt: startedIso,
        finishedAt: new Date().toISOString(),
        durationSeconds: 0,
        error: '未找到 agy 可执行文件。',
      };
    }

    const args = [
      '-p',
      trigger,
      '--dangerously-skip-permissions',
      '--output-format',
      'json',
      '--print-timeout',
      `${timeoutSec}s`,
      '--add-dir',
      workDir,
    ];
    if (requestedModel) args.push('--model', requestedModel);
    if (combo.reasoningTier) args.push('--effort', String(combo.reasoningTier));

    const res = await spawnWithTimeout({
      bin,
      args,
      cwd: workDir,
      timeoutSec: timeoutSec + 15,
      env: childEnv,
      onStdout,
      onStderr,
    });
    let parsed = null;
    try {
      const trimmed = res.stdout.trim();
      const lastBrace = trimmed.lastIndexOf('\n{');
      const jsonText = lastBrace >= 0 ? trimmed.slice(lastBrace + 1) : trimmed;
      parsed = JSON.parse(jsonText);
    } catch {
      parsed = null;
    }

    const ok = !res.timedOut && res.code === 0 && (parsed ? parsed.status === 'SUCCESS' : true);
    return {
      id: combo.id,
      combo: combo.combo || combo.id,
      adapter,
      status: res.timedOut ? 'timeout' : ok ? 'success' : 'error',
      harness: combo.harness || 'Antigravity CLI (agy)',
      model: requestedModel,
      reasoningTier: combo.reasoningTier ?? null,
      runEnvironment: 'agy CLI (--print 隔离目录)',
      environmentSource,
      startedAt: startedIso,
      finishedAt: new Date().toISOString(),
      durationSeconds:
        typeof parsed?.duration_seconds === 'number'
          ? Math.round(parsed.duration_seconds * 10) / 10
          : Math.round(res.durationMs / 100) / 10,
      numTurns: typeof parsed?.num_turns === 'number' ? parsed.num_turns : null,
      conversationId: parsed?.conversation_id ?? null,
      usage: parsed?.usage ?? null,
      response: typeof parsed?.response === 'string' ? parsed.response : null,
      stdout: res.stdout,
      stderr: res.stderr,
      error: res.timedOut
        ? `执行超时（>${timeoutSec}s）`
        : ok
          ? null
          : `agy 退出码 ${res.code}${res.stderr ? `: ${res.stderr.slice(0, 200)}` : ''}`,
    };
  }

  if (adapter === 'cursor') {
    const bin = resolveCursorAgentBinary();
    if (!bin) {
      return {
        id: combo.id,
        combo: combo.combo || combo.id,
        adapter,
        status: 'unavailable',
        harness: combo.harness || 'Cursor CLI',
        model: requestedModel,
        reasoningTier: combo.reasoningTier ?? null,
        runEnvironment: 'Cursor Agent CLI',
        startedAt: startedIso,
        finishedAt: new Date().toISOString(),
        durationSeconds: 0,
        error:
          "未检测到 Cursor 终端 Agent CLI（cursor-agent / agent）。请在 PowerShell 运行官方安装命令 `irm 'https://cursor.com/install?win32=true' | iex` 并登录 `agent login` 后重试。",
      };
    }

    const args = ['-p', '--force', '--output-format', 'stream-json'];
    if (requestedModel) args.push('--model', requestedModel);
    args.push(trigger);

    const launch = prepareWindowsLaunch(bin, args, childEnv);
    const env = { ...childEnv, CURSOR_INVOKED_AS: path.basename(bin) };
    const res = await spawnWithTimeout({ ...launch, cwd: workDir, timeoutSec, env, onStdout, onStderr });

    const events = parseJsonLines(res.stdout);
    const parsed = events.findLast((ev) => ev.type === 'result') ?? null;
    const init = events.find((ev) => ev.type === 'system' && ev.subtype === 'init') ?? null;
    const loadedPlugins = Array.isArray(init?.plugins)
      ? init.plugins
          .map((p) => (typeof p === 'string' ? p : p?.name || p?.id))
          .filter(Boolean)
      : [];
    const cursorEnvDesc =
      loadedPlugins.length > 0
        ? `Cursor Agent CLI (-p 隔离目录；已加载插件：${loadedPlugins.join(', ')})`
        : 'Cursor Agent CLI (-p 隔离目录)';

    const ok = !res.timedOut && res.code === 0 && parsed?.is_error !== true;
    const failDetail =
      parsed?.is_error && typeof parsed.result === 'string'
        ? parsed.result.slice(0, 200)
        : res.stderr
          ? res.stderr.slice(0, 200)
          : '';
    return {
      id: combo.id,
      combo: combo.combo || combo.id,
      adapter,
      status: res.timedOut ? 'timeout' : ok ? 'success' : 'error',
      harness: combo.harness || 'Cursor CLI',
      model: requestedModel,
      reasoningTier: combo.reasoningTier ?? null,
      runEnvironment: cursorEnvDesc,
      ...(loadedPlugins.length > 0 ? { loadedPlugins } : {}),
      environmentSource,
      startedAt: startedIso,
      finishedAt: new Date().toISOString(),
      durationSeconds: Math.round(res.durationMs / 100) / 10,
      apiDurationSeconds:
        typeof parsed?.duration_ms === 'number' ? Math.round(parsed.duration_ms / 100) / 10 : null,
      sessionId: parsed?.session_id ?? null,
      reportedModel: typeof init?.model === 'string' ? init.model : null,
      toolCalls: events.filter((ev) => ev.type === 'tool_call' && ev.subtype === 'started').length,
      usage: parsed?.usage ?? null,
      response: typeof parsed?.result === 'string' ? parsed.result : null,
      stdout: res.stdout,
      stderr: res.stderr,
      error: res.timedOut
        ? `执行超时（>${timeoutSec}s）`
        : ok
          ? null
          : `Cursor CLI 退出码 ${res.code}${failDetail ? `: ${failDetail}` : ''}`,
    };
  }

  if (adapter === 'claude') {
    const bin = resolveClaudeBinary();
    if (!bin) {
      return {
        id: combo.id,
        combo: combo.combo || combo.id,
        adapter,
        status: 'unavailable',
        harness: combo.harness || 'Claude Code CLI',
        model: requestedModel,
        reasoningTier: combo.reasoningTier ?? null,
        runEnvironment: 'Claude Code CLI',
        startedAt: startedIso,
        finishedAt: new Date().toISOString(),
        durationSeconds: 0,
        error: '未找到 claude 可执行文件（Claude Code CLI）。',
      };
    }

    const args = [
      '-p',
      trigger,
      '--verbose',
      '--output-format',
      'stream-json',
      '--permission-mode',
      'acceptEdits',
    ];
    if (requestedModel) args.push('--model', requestedModel);

    const launch = prepareWindowsLaunch(bin, args, childEnv);
    const res = await spawnWithTimeout({ ...launch, cwd: workDir, timeoutSec, env: childEnv, onStdout, onStderr });
    const parsed = parseClaudeStreamJson(res.stdout);
    const ok = !res.timedOut && res.code === 0 && !parsed.isError;
    const failDetail = parsed.isError && parsed.response ? parsed.response.slice(0, 200) : res.stderr.slice(0, 200);

    return {
      id: combo.id,
      combo: combo.combo || combo.id,
      adapter,
      status: res.timedOut ? 'timeout' : ok ? 'success' : 'error',
      harness: combo.harness || 'Claude Code CLI',
      model: parsed.reportedModel ?? requestedModel,
      ...(requestedModel && parsed.reportedModel && requestedModel !== parsed.reportedModel
        ? { requestedModel }
        : {}),
      reportedModel: parsed.reportedModel,
      reasoningTier: combo.reasoningTier ?? null,
      runEnvironment: 'Claude Code CLI (-p 隔离目录)',
      environmentSource,
      startedAt: startedIso,
      finishedAt: new Date().toISOString(),
      durationSeconds: Math.round(res.durationMs / 100) / 10,
      apiDurationSeconds: parsed.apiDurationSeconds,
      numTurns: parsed.numTurns,
      toolCalls: parsed.toolCalls,
      costUsd: parsed.costUsd,
      sessionId: parsed.sessionId,
      usage: parsed.usage,
      response: parsed.response,
      stdout: res.stdout,
      stderr: res.stderr,
      error: res.timedOut
        ? `执行超时（>${timeoutSec}s）`
        : ok
          ? null
          : `Claude CLI 退出码 ${res.code}${failDetail ? `: ${failDetail}` : ''}`,
    };
  }

  if (adapter === 'codex') {
    const bin = resolveCodexBinary();
    if (!bin) {
      return {
        id: combo.id,
        combo: combo.combo || combo.id,
        adapter,
        status: 'unavailable',
        harness: combo.harness || 'Codex CLI',
        model: requestedModel,
        reasoningTier: combo.reasoningTier ?? null,
        runEnvironment: 'Codex CLI',
        startedAt: startedIso,
        finishedAt: new Date().toISOString(),
        durationSeconds: 0,
        error: '未找到 codex 可执行文件（OpenAI Codex CLI）。',
      };
    }

    const args = ['exec', '--skip-git-repo-check', '--sandbox', 'workspace-write', '--json'];
    if (requestedModel) args.push('--model', requestedModel);
    args.push(trigger);

    const launch = prepareWindowsLaunch(bin, args, childEnv);
    const res = await spawnWithTimeout({ ...launch, cwd: workDir, timeoutSec, env: childEnv, onStdout, onStderr });
    const parsed = parseCodexJsonl(res.stdout);
    const ok = !res.timedOut && res.code === 0 && !parsed.failed;
    const failDetail = parsed.failureMessage ?? (res.stderr ? res.stderr.slice(0, 200) : '');

    return {
      id: combo.id,
      combo: combo.combo || combo.id,
      adapter,
      status: res.timedOut ? 'timeout' : ok ? 'success' : 'error',
      harness: combo.harness || 'Codex CLI',
      model: parsed.reportedModel ?? requestedModel,
      ...(requestedModel && parsed.reportedModel && requestedModel !== parsed.reportedModel
        ? { requestedModel }
        : {}),
      reportedModel: parsed.reportedModel,
      reasoningTier: combo.reasoningTier ?? null,
      runEnvironment: 'Codex CLI (exec workspace-write 隔离目录)',
      environmentSource,
      startedAt: startedIso,
      finishedAt: new Date().toISOString(),
      durationSeconds: Math.round(res.durationMs / 100) / 10,
      toolCalls: parsed.toolCalls,
      sessionId: parsed.sessionId,
      usage: parsed.usage,
      response: parsed.response,
      stdout: res.stdout,
      stderr: res.stderr,
      error: res.timedOut
        ? `执行超时（>${timeoutSec}s）`
        : ok
          ? null
          : `Codex CLI 退出码 ${res.code}${failDetail ? `: ${failDetail}` : ''}`,
    };
  }

  if (adapter === 'ollama') {
    const bin = resolveOllamaBinary();
    if (!bin) {
      return {
        id: combo.id,
        combo: combo.combo || combo.id,
        adapter,
        status: 'unavailable',
        harness: combo.harness || 'Ollama CLI',
        model: requestedModel,
        reasoningTier: combo.reasoningTier ?? null,
        runEnvironment: 'Ollama CLI',
        startedAt: startedIso,
        finishedAt: new Date().toISOString(),
        durationSeconds: 0,
        error: '未找到 ollama 可执行文件。',
      };
    }
    if (!requestedModel) {
      return {
        id: combo.id,
        combo: combo.combo || combo.id,
        adapter,
        status: 'error',
        harness: combo.harness || 'Ollama CLI',
        model: null,
        reasoningTier: combo.reasoningTier ?? null,
        runEnvironment: 'Ollama CLI',
        environmentSource,
        startedAt: startedIso,
        finishedAt: new Date().toISOString(),
        durationSeconds: 0,
        error: 'ollama 适配器必须指定 model 名称。',
      };
    }

    const promptText = fs.readFileSync(path.join(workDir, 'PROMPT.md'), 'utf-8');
    const outputFile = typeof combo.outputFile === 'string' && combo.outputFile.trim() ? combo.outputFile.trim() : 'index.html';
    const stdinText = `${promptText}\n\n请只输出 ${outputFile} 的完整正文，不要附加 Markdown 代码围栏或额外说明。`;

    const res = await spawnWithTimeout({
      bin,
      args: ['run', requestedModel],
      cwd: workDir,
      timeoutSec,
      env: childEnv,
      stdinText,
      captureLimit: MAX_CAPTURE_BYTES,
      onStdout,
      onStderr,
    });
    const ok = !res.timedOut && !res.captureExceeded && res.code === 0;
    if (ok && res.stdout.trim()) {
      const target = path.resolve(workDir, outputFile);
      if (target.startsWith(path.resolve(workDir) + path.sep)) {
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.writeFileSync(target, res.stdout, 'utf-8');
      }
    }
    return {
      id: combo.id,
      combo: combo.combo || combo.id,
      adapter,
      status: res.timedOut ? 'timeout' : ok ? 'success' : 'error',
      harness: combo.harness || 'Ollama CLI',
      model: requestedModel,
      reasoningTier: combo.reasoningTier ?? null,
      runEnvironment: 'Ollama CLI (stdin/stdout 捕获)',
      environmentSource,
      startedAt: startedIso,
      finishedAt: new Date().toISOString(),
      durationSeconds: Math.round(res.durationMs / 100) / 10,
      response: res.stdout.slice(0, 1200),
      stdout: res.stdout,
      stderr: res.stderr,
      error: res.timedOut
        ? `执行超时（>${timeoutSec}s）`
        : res.captureExceeded
          ? `模型输出超过 ${MAX_CAPTURE_BYTES} 字节限制`
          : ok
            ? null
            : `Ollama 退出码 ${res.code}${res.stderr ? `: ${res.stderr.slice(0, 200)}` : ''}`,
    };
  }

  if (adapter === 'custom') {
    let spec;
    try {
      spec = buildCustomCommandSpec(combo, workDir);
    } catch (err) {
      return {
        id: combo.id,
        combo: combo.combo || combo.id,
        adapter,
        status: 'error',
        harness: combo.harness ?? null,
        model: requestedModel,
        reasoningTier: combo.reasoningTier ?? null,
        runEnvironment: '自定义 CLI (数组参数隔离)',
        environmentSource,
        startedAt: startedIso,
        finishedAt: new Date().toISOString(),
        durationSeconds: 0,
        error: err instanceof Error ? err.message : String(err),
      };
    }

    const res = await spawnWithTimeout({
      bin: spec.bin,
      args: spec.args,
      cwd: workDir,
      timeoutSec,
      shell: false,
      env: childEnv,
      captureLimit: spec.capture ? MAX_CAPTURE_BYTES : 0,
      onStdout,
      onStderr,
    });
    const ok = !res.timedOut && !res.captureExceeded && res.code === 0;
    if (ok && spec.capture && spec.outputFile && res.stdout.trim()) {
      const target = path.resolve(workDir, spec.outputFile);
      if (target.startsWith(path.resolve(workDir) + path.sep)) {
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.writeFileSync(target, res.stdout, 'utf-8');
      }
    }
    return {
      id: combo.id,
      combo: combo.combo || combo.id,
      adapter,
      status: res.timedOut ? 'timeout' : ok ? 'success' : 'error',
      harness: combo.harness || path.basename(spec.bin),
      model: requestedModel,
      reasoningTier: combo.reasoningTier ?? null,
      runEnvironment: '自定义 CLI (数组参数隔离目录)',
      environmentSource,
      startedAt: startedIso,
      finishedAt: new Date().toISOString(),
      durationSeconds: Math.round(res.durationMs / 100) / 10,
      stdout: res.stdout,
      stderr: res.stderr,
      error: res.timedOut
        ? `执行超时（>${timeoutSec}s）`
        : res.captureExceeded
          ? `输出超过 ${MAX_CAPTURE_BYTES} 字节限制`
          : ok
            ? null
            : `自定义 CLI 退出码 ${res.code}${res.stderr ? `: ${res.stderr.slice(0, 200)}` : ''}`,
    };
  }

  if (adapter === 'command') {
    if (!combo.command) {
      return {
        id: combo.id,
        combo: combo.combo || combo.id,
        adapter,
        status: 'error',
        harness: combo.harness ?? null,
        model: requestedModel,
        reasoningTier: combo.reasoningTier ?? null,
        runEnvironment: '自定义 CLI 命令',
        startedAt: startedIso,
        finishedAt: new Date().toISOString(),
        durationSeconds: 0,
        error: 'command 适配器缺少 command 模板字段',
      };
    }
    const cmdLine = String(combo.command)
      .replaceAll('{workDir}', workDir)
      .replaceAll('{promptFile}', path.join(workDir, 'PROMPT.md'))
      .replaceAll('{model}', String(requestedModel ?? ''));

    const res = await spawnWithTimeout({
      bin: cmdLine,
      args: [],
      cwd: workDir,
      timeoutSec,
      shell: true,
      env: childEnv,
      onStdout,
      onStderr,
    });
    const ok = !res.timedOut && res.code === 0;
    return {
      id: combo.id,
      combo: combo.combo || combo.id,
      adapter,
      status: res.timedOut ? 'timeout' : ok ? 'success' : 'error',
      harness: combo.harness ?? null,
      model: requestedModel,
      reasoningTier: combo.reasoningTier ?? null,
      runEnvironment: '自定义 CLI 隔离目录',
      environmentSource,
      startedAt: startedIso,
      finishedAt: new Date().toISOString(),
      durationSeconds: Math.round(res.durationMs / 100) / 10,
      stdout: res.stdout,
      stderr: res.stderr,
      error: res.timedOut ? `执行超时（>${timeoutSec}s）` : ok ? null : `命令退出码 ${res.code}`,
    };
  }

  return {
    id: combo.id,
    combo: combo.combo || combo.id,
    adapter,
    status: 'error',
    harness: combo.harness ?? null,
    model: requestedModel,
    reasoningTier: combo.reasoningTier ?? null,
    runEnvironment: null,
    startedAt: startedIso,
    finishedAt: new Date().toISOString(),
    durationSeconds: 0,
    error: `未知适配器类型：${adapter}`,
  };
}
