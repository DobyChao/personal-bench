import fs from 'node:fs'
import path from 'node:path'
import { spawn, spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { requireThat } from './io.mjs'

const win = process.platform === 'win32'
const names = {
  codex: ['codex'],
  claude: ['claude'],
  cursor: ['cursor-agent', 'agent'],
  agy: ['agy'],
  ollama: ['ollama'],
}
function executable(bins) {
  for (const bin of bins) {
    for (const folder of (process.env.PATH ?? '').split(path.delimiter)) {
      if (!path.isAbsolute(folder)) continue
      const file = path.join(folder, bin + (win ? '.exe' : ''))
      try {
        fs.accessSync(file, fs.constants.X_OK)
        if (fs.statSync(file).isFile()) return file
      } catch {}
    }
  }
  return null
}

export const detect = () => Object.fromEntries(Object.entries(names).map(([k, v]) => [k, executable(v)]))

function environment() {
  // Don't pass through tokens, terminal integration or inherited Node options.
  // CLIs can still access their own on-disk login and configuration.
  const allow =
    /^(path|pathext|home|homedrive|homepath|userprofile|appdata|localappdata|programdata|programfiles(?:\(x86\))?|systemroot|windir|comspec|tmp|temp|tmpdir|lang|lc_all|username|user|xdg_config_home)$/i
  return Object.fromEntries(Object.entries(process.env).filter(([key]) => allow.test(key)))
}

export function command(profile, task, dir, following = false) {
  const { adapter, model = '' } = profile
  const env = environment()
  requireThat(
    typeof model === 'string' && model.length <= 160 && !model.startsWith('-') && !/[\r\n\0]/.test(model),
    '模型参数无效',
  )
  const trigger =
    '读取当前目录的 PROMPT.md，' +
    (following ? '复核并改进之前交付的 ' + task.file + '，' : '') +
    '只在当前目录工作，将最终交付物写到 ' +
    task.file +
    '。不要读取其他目录或启动后台进程。'
  const shared = model ? ['--model', model] : []
  if (adapter === 'reference') {
    requireThat(task.source === 'builtin' && !following, '只能单独运行内置题的参考实现')
    const script = fileURLToPath(new URL('../bench/reference.mjs', import.meta.url))
    if (process.versions.electron) env.ELECTRON_RUN_AS_NODE = '1'
    return { bin: process.execPath, args: [script, task.id, String(profile.variant ?? 0)], env }
  }
  if (adapter === 'custom') {
    const { bin, args } = profile
    requireThat(
      typeof bin === 'string' &&
        path.isAbsolute(bin) &&
        fs.statSync(bin).isFile() &&
        (!win || /\.exe$/i.test(bin)),
      '请选择可执行文件的绝对路径',
    )
    requireThat(
      Array.isArray(args) && args.length <= 64 && args.every((s) => typeof s === 'string' && s.length < 8192),
      '参数应为 JSON 字符串数组',
    )
    const replacements = { model, workDir: dir, promptFile: path.join(dir, 'PROMPT.md'), output: task.file }
    if (bin === process.execPath && process.versions.electron) env.ELECTRON_RUN_AS_NODE = '1'
    return {
      bin,
      env,
      capture: profile.capture === true,
      args: args.map((s) => s.replace(/\{(model|workDir|promptFile|output)\}/g, (_, k) => replacements[k])),
    }
  }
  const bin = detect()[adapter]
  requireThat(typeof bin === 'string', '未安装或 PATH 中没有找到此 CLI 的可执行文件')
  if (adapter === 'ollama') {
    requireThat(model.trim(), '请填写本地 Ollama 模型名')
    const prompt = task.prompt + '\n只输出 ' + task.file + ' 的文件正文，不要 Markdown 代码围栏或说明。'
    return { bin, args: ['run', model], env, stdin: prompt, capture: true }
  }
  const args = {
    codex: ['exec', '--skip-git-repo-check', '--sandbox', 'workspace-write', '--json', ...shared, trigger],
    claude: [
      '-p',
      trigger,
      '--verbose',
      '--output-format',
      'stream-json',
      '--permission-mode',
      'acceptEdits',
      ...shared,
    ],
    cursor: ['-p', '--output-format', 'stream-json', ...shared, trigger],
    agy: ['-p', trigger, '--output-format', 'json', ...shared],
  }
  return { bin, env, args: args[adapter], protocol: adapter }
}

// Interpret structured events only for the adapters that requested them.
// A successful process exit cannot turn a reported tool error into an accepted run.
export function eventsFor(protocol) {
  let pending = '',
    reportedModel = null,
    failed = false
  function consume(line) {
    let event
    try {
      event = JSON.parse(line)
    } catch {
      return
    }
    if (!event || typeof event !== 'object') return
    if (protocol === 'agy' && event.status && event.status !== 'SUCCESS') failed = true
    if (protocol === 'codex' && event.type === 'turn.failed') failed = true
    if (event.type === 'result' && event.is_error === true) failed = true
    if (event.type === 'system' && event.subtype === 'init' && typeof event.model === 'string')
      reportedModel = event.model.trim() || null
  }
  return {
    push(chunk) {
      if (!protocol) return
      pending += chunk
      if (protocol !== 'agy') {
        const lines = pending.split('\n')
        pending = lines.pop()
        lines.forEach(consume)
      }
      if (pending.length > 1048576) pending = ''
    },
    finish() {
      if (pending) consume(pending)
      if (failed) throw Error('CLI 报告执行失败，请查看本地日志')
      return reportedModel
    },
  }
}

function terminate(child) {
  if (!child.pid) return
  try {
    if (win) {
      const taskkill = path.join(process.env.SystemRoot, 'System32/taskkill.exe')
      spawnSync(taskkill, ['/pid', String(child.pid), '/T', '/F'], {
        windowsHide: true,
        stdio: 'ignore',
        timeout: 4000,
      })
    } else process.kill(-child.pid, 'SIGKILL')
  } catch {}
  if (child.exitCode === null) child.kill('SIGKILL')
}

export function invoke(spec, dir, timeout, signal, onChunk) {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted()
    const child = spawn(spec.bin, spec.args, {
      cwd: dir,
      env: spec.env,
      shell: false,
      windowsHide: true,
      detached: !win,
      stdio: ['pipe', 'pipe', 'pipe'],
    })
    let failure,
      output = ''
    const events = eventsFor(spec.protocol)
    const abort = (reason) => {
      if (failure) return
      failure = reason
      terminate(child)
    }
    const onCancel = () => abort('已取消运行')
    const timer = setTimeout(() => abort('运行超时（' + timeout + ' 秒）'), timeout * 1000)
    signal.addEventListener('abort', onCancel, { once: true })
    for (const name of ['stdout', 'stderr']) {
      child[name].setEncoding('utf8')
      child[name].on('data', (chunk) => {
        try {
          if (failure) return
          if (name === 'stdout') events.push(chunk)
          onChunk(name, chunk)
          if (name === 'stdout' && spec.capture) {
            output += chunk
            if (output.length > 524288) abort('模型输出超过限制')
          }
        } catch {
          abort('无法写入日志')
        }
      })
    }
    child.stdin.on('error', () => {})
    child.stdin.end(spec.stdin)
    child.once('error', (e) => {
      failure = 'CLI 无法启动 · ' + e.message
    })
    child.once('close', (code, reason) => {
      clearTimeout(timer)
      signal.removeEventListener('abort', onCancel)
      if (failure || code !== 0) reject(Error(failure ?? 'CLI 退出 · ' + (code ?? reason)))
      else {
        try {
          resolve({ output, model: events.finish() })
        } catch (e) {
          reject(e)
        }
      }
    })
  })
}
