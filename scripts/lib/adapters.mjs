/**
 * PersonalBench 多组合代跑适配器：原生支持 agy CLI 与 Cursor Agent CLI，以及通用命令行模板。
 *
 * 受试子进程一律用这台机器的默认环境（见 env.mjs），不继承启动本脚本的终端或 harness 的环境。
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { StringDecoder } from 'node:string_decoder';
import { baselineEnv } from './env.mjs';

function whichSync(bin) {
  const cmd = process.platform === 'win32' ? 'where' : 'which';
  const res = spawnSync(cmd, [bin], { encoding: 'utf-8' });
  if (res.status !== 0 || !res.stdout) return null;
  const first = res.stdout.split(/\r?\n/).map((s) => s.trim()).find(Boolean);
  return first && fs.existsSync(first) ? first : null;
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

function spawnWithTimeout({ bin, args, cwd, timeoutSec, shell = false, env, onStdout, onStderr }) {
  return new Promise((resolve) => {
    const startedAt = Date.now();
    const child = spawn(bin, args, {
      cwd,
      shell,
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });

    let stdout = '';
    let stderr = '';
    let timedOut = false;

    // 按块直接 toString 会把跨块的多字节字符切碎（一个汉字被拆成两半就是两个乱码），
    // 轻则日志花屏，重则弄坏 stream-json 里的一行事件。用解码器攒够字节再出字。
    // onStdout / onStderr 让调用方边跑边落盘，运行中就能看进展，超时或被杀时已有的记录也不丢。
    const outDecoder = new StringDecoder('utf8');
    const errDecoder = new StringDecoder('utf8');
    const takeOut = (text) => {
      stdout += text;
      if (onStdout) onStdout(text);
    };
    const takeErr = (text) => {
      stderr += text;
      if (onStderr) onStderr(text);
    };

    const timer = setTimeout(() => {
      timedOut = true;
      if (process.platform === 'win32' && child.pid) {
        spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
      } else {
        child.kill('SIGKILL');
      }
    }, timeoutSec * 1000);

    child.stdout.on('data', (d) => takeOut(outDecoder.write(d)));
    child.stderr.on('data', (d) => takeErr(errDecoder.write(d)));
    child.on('error', (err) => {
      clearTimeout(timer);
      takeOut(outDecoder.end());
      takeErr(errDecoder.end());
      resolve({
        code: -1,
        timedOut,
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
        durationMs: Date.now() - startedAt,
        stdout,
        stderr,
      });
    });
  });
}

function buildTriggerPrompt(workDir) {
  return (
    '请先读取当前工作目录下的 PROMPT.md（以及 materials/ 目录，如果存在），并严格完成其中的全部任务要求。' +
    `所有代码、数据与最终交付文件必须放在当前工作目录内（${workDir}），不要读取或修改该工作目录之外的文件。` +
    '自检完成后若有自行启动的后台服务进程，请在最终汇报前停止以免阻塞命令退出，并在 README 与回复中写明启动方式、访问地址与自检结果。'
  );
}

export async function runComboWithAdapter({
  combo,
  workDir,
  timeoutSec = 420,
  inheritEnv = false,
  onStdout,
  onStderr,
}) {
  const adapter = String(combo.adapter || 'agy').toLowerCase();
  const trigger = buildTriggerPrompt(workDir);
  const startedIso = new Date().toISOString();

  // 受试一律用这台机器的默认环境；--inherit-env 是给读不到注册表的环境留的显式出口，来源记进 meta.json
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
        model: combo.model ?? null,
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
    if (combo.model) args.push('--model', String(combo.model));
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
      model: combo.model ?? null,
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
        model: combo.model ?? null,
        reasoningTier: combo.reasoningTier ?? null,
        runEnvironment: 'Cursor Agent CLI',
        startedAt: startedIso,
        finishedAt: new Date().toISOString(),
        durationSeconds: 0,
        error:
          "未检测到 Cursor 终端 Agent CLI（cursor-agent / agent）。请在 PowerShell 运行官方安装命令 `irm 'https://cursor.com/install?win32=true' | iex` 并登录 `agent login` 后重试。",
      };
    }

    // 用 stream-json：每次工具调用的参数与结果都会逐行输出，stdout.log 因此成为一份可回看的私有过程记录；
    // 初始化事件里有 CLI 实际解析到的模型名，结果事件里有 token 用量。
    const args = ['-p', '--force', '--output-format', 'stream-json'];
    if (combo.model) args.push('--model', String(combo.model));
    args.push(trigger);

    // cursor-agent.cmd 只是转去 PowerShell 跑同目录的 cursor-agent.ps1（由它挑最新版本目录）。
    // 这里直接调那个 .ps1 并传参数数组，不经 cmd.exe 拼命令行——否则含空格的中文触发提示词会被拆散。
    const isCmd = /\.(cmd|bat)$/i.test(bin);
    const ps1 = bin.replace(/\.(cmd|bat)$/i, '.ps1');
    let launch = { bin, args, shell: isCmd };
    if (isCmd && fs.existsSync(ps1)) {
      const systemRoot = childEnv.SystemRoot ?? childEnv.SYSTEMROOT ?? process.env.SystemRoot;
      const winPs = systemRoot && path.join(systemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
      launch = {
        bin: winPs && fs.existsSync(winPs) ? winPs : 'powershell.exe',
        args: ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ps1, ...args],
        shell: false,
      };
    }
    // .cmd 入口会先设 CURSOR_INVOKED_AS=<自身文件名>；照它的行为带上，保证走的是同一条启动路径
    const env = { ...childEnv, CURSOR_INVOKED_AS: path.basename(bin) };

    const res = await spawnWithTimeout({ ...launch, cwd: workDir, timeoutSec, env, onStdout, onStderr });

    const events = [];
    for (const line of res.stdout.replace(/^\uFEFF/, '').split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('{')) continue;
      try {
        events.push(JSON.parse(trimmed));
      } catch {
        // 超时截断等情况下最后一行可能不完整，跳过即可
      }
    }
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

    // 结果事件：{ type:'result', subtype, is_error, duration_ms, result, session_id, usage }。
    // 退出码为 0 不代表成功，还要看 is_error。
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
      model: combo.model ?? null,
      reasoningTier: combo.reasoningTier ?? null,
      runEnvironment: cursorEnvDesc,
      ...(loadedPlugins.length > 0 ? { loadedPlugins } : {}),
      environmentSource,
      startedAt: startedIso,
      finishedAt: new Date().toISOString(),
      // 进程墙钟，含 CLI 启动；CLI 自报的模型侧耗时另记在 apiDurationSeconds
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

  if (adapter === 'command') {
    if (!combo.command) {
      return {
        id: combo.id,
        combo: combo.combo || combo.id,
        adapter,
        status: 'error',
        harness: combo.harness ?? null,
        model: combo.model ?? null,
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
      .replaceAll('{model}', String(combo.model ?? ''));

    const res = await spawnWithTimeout({
      bin: cmdLine,
      args: [],
      cwd: workDir,
      timeoutSec,
      shell: true,
      env: childEnv,
    });
    const ok = !res.timedOut && res.code === 0;
    return {
      id: combo.id,
      combo: combo.combo || combo.id,
      adapter,
      status: res.timedOut ? 'timeout' : ok ? 'success' : 'error',
      harness: combo.harness ?? null,
      model: combo.model ?? null,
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
    model: combo.model ?? null,
    reasoningTier: combo.reasoningTier ?? null,
    runEnvironment: null,
    startedAt: startedIso,
    finishedAt: new Date().toISOString(),
    durationSeconds: 0,
    error: `未知适配器类型：${adapter}`,
  };
}
