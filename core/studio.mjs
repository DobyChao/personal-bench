import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { command, detect, invoke } from './runner.mjs'
import { catalog, normalizeTask, review, project } from './catalog.mjs'
import { store, files, requireThat, digest, readFile, limit } from './io.mjs'
import { normalizeMedia, mediaLabel, verifyMedia } from './media.mjs'
import { verify } from './verify.mjs'

export const active = ['QUEUED', 'RUNNING', 'VERIFYING']
const time = () => new Date().toISOString()
const clipped = (text) => String(text).slice(-24000)
const compact = (run) => {
  const { body, media, log, profiles, ...summary } = run
  return { ...summary, hasWork: !!body && ['PASS', 'FAIL', 'REVIEW'].includes(run.phase) }
}

export class Studio {
  constructor({ home, contentDir, probe, notify = () => {} }) {
    this.home = home
    this.contentDir = contentDir
    this.probe = probe
    this.notify = notify
    this.queue = []
    this.running = new Map()
    this.local = files(home, 'topics')
    this.runs = files(home, 'records').sort((a, b) => b.at.localeCompare(a.at))
    for (const r of this.runs.filter((r) => active.includes(r.phase))) {
      r.phase = 'ERROR'
      r.error = '上次运行被中断，请重新发起'
      this.save(r)
    }
    this.read()
  }
  read() {
    const data = catalog(this.contentDir, this.local, this.runs)
    // A task from another revision must never acquire this revision's runs.
    const matching = this.runs.filter((r) =>
      data.tasks.some((t) => r.key === t.key && t.version === r.version),
    )
    return {
      ...data,
      works: data.works.map(({ log, profiles, ...w }) => w),
      history: matching.map(compact),
      tools: detect(),
      home: this.home,
      contentDir: this.contentDir || null,
    }
  }
  previous(key) {
    const task = this.resolve(key)
    const last = this.runs.filter((r) => r.key === key && r.version === task.version && r.profiles)
    if (!last.length) return null
    const profiles = last
      .filter((r) => r.batch === last[0].batch)
      .reverse()
      .flatMap((r) => r.profiles)
    return { profiles, timeout: last[0].timeout, mode: last[0].profiles.length > 1 ? 'relay' : 'matrix' }
  }
  addTask(raw) {
    const t = normalizeTask(raw, 'local', true)
    requireThat(t.prompt && t.title.length <= 100 && t.prompt.length <= 64000, '需提供可执行的题目与提示词')
    requireThat(!this.read().tasks.some((x) => x.id.toLowerCase() === t.id.toLowerCase()), '编号已使用')
    store(path.join(this.home, 'topics', digest(t.id) + '.json'), t)
    this.local.push(t)
    return t.key
  }
  get(id) {
    const run = this.runs.find((r) => r.id === id)
    requireThat(run, '未找到这条运行')
    return run
  }
  inspect(id) {
    const { profiles, media, ...detail } = this.get(id)
    return detail
  }
  save(run) {
    store(path.join(this.home, 'records', digest(run.id) + '.json'), run)
    this.notify({ run: compact(run) })
  }
  log(run, channel, chunk) {
    const entry = '[' + channel + '] ' + chunk
    run.log = clipped(run.log + entry)
    this.notify({ id: run.id, entry: clipped(entry) })
  }
  resolve(key) {
    const task = this.read().tasks.find((t) => t.key === key)
    requireThat(task, '找不到课题')
    return task
  }
  start({ key, profiles, mode = 'matrix', timeout = 420 }) {
    const task = this.resolve(key)
    requireThat(task.prompt, '展示型课题没有提示词')
    requireThat(Number.isInteger(timeout) && timeout >= 1 && timeout <= 7200, '单步限时为 1 至 7200 秒')
    requireThat(Array.isArray(profiles) && profiles.length >= 1 && profiles.length <= 8, '选择 1 至 8 个组合')
    requireThat(['matrix', 'relay'].includes(mode), '无效的编排方式')
    const relay = mode === 'relay'
    requireThat(
      !relay ||
        (profiles.length > 1 &&
          profiles.every((p) => !['reference', 'ollama'].includes(p.adapter) && !p.capture)),
      '接力需要至少两个文件型 CLI',
    )
    for (const p of profiles) {
      requireThat(
        ['codex', 'cursor', 'agy', 'claude', 'custom', 'reference', 'ollama'].includes(p?.adapter),
        '运行器无效',
      )
      if (p.adapter === 'reference')
        requireThat(
          task.source === 'builtin' &&
            this.read().works.some((w) => w.key === key && w.id === 'sample-' + (p.variant ?? 0)),
          '参考实现不可用',
        )
    }
    const batch = randomUUID()
    const created = (relay ? [profiles] : profiles.map((p) => [p])).map((chain) => {
      const sample = chain[0].adapter === 'reference'
      const stages = chain.map((p, i) => ({
        role: relay ? (i === 0 ? '初稿' : '复核 ' + i) : '交付',
        actor:
          p.adapter === 'reference'
            ? '参考实现 ' + (Number(p.variant ?? 0) + 1)
            : (p.adapter === 'custom' ? path.basename(String(p.bin)) : p.adapter) +
              (p.model ? ' · ' + p.model : ''),
      }))
      const run = this.create(task, {
        kind: sample ? 'reference' : 'run',
        batch,
        stages,
        profiles: chain,
        timeout,
        harness: stages
          .map((s, i) =>
            chain[i].adapter === 'custom' ? path.basename(String(chain[i].bin)) : chain[i].adapter,
          )
          .join(' → '),
        requested:
          chain
            .map((p) => p.model)
            .filter(Boolean)
            .join(' → ') || null,
        label: stages.map((s) => s.actor).join(' → '),
      })
      this.queue.push({ task, run })
      return run.id
    })
    this.pump()
    return created
  }
  create(task, fields) {
    const run = {
      id: randomUUID(),
      key: task.key,
      version: task.version,
      at: time(),
      phase: 'QUEUED',
      status: null,
      reason: null,
      model: null,
      log: '',
      reviews: [],
      checks: [],
      stages: [],
      ...fields,
    }
    this.runs.unshift(run)
    this.save(run)
    return run
  }
  pump() {
    while (this.queue.length && this.running.size < 2) {
      const index = this.queue.findIndex(
        ({ run }) =>
          !run.profiles?.some((p) => p.adapter === 'agy') ||
          ![...this.running.keys()].some((id) => this.get(id).profiles?.some((p) => p.adapter === 'agy')),
      )
      if (index < 0) return
      const { task, run } = this.queue.splice(index, 1)[0]
      const controller = new AbortController()
      this.running.set(run.id, controller)
      this.execute(task, run, controller.signal).finally(() => {
        this.running.delete(run.id)
        this.pump()
      })
    }
  }
  cancel(id) {
    const run = this.get(id)
    if (run.phase === 'QUEUED') {
      this.queue = this.queue.filter((item) => item.run !== run)
      run.phase = 'CANCELLED'
      run.error = '在队列中取消'
      this.save(run)
    } else this.running.get(id)?.abort()
  }
  shutdown() {
    for (const { run } of [...this.queue]) this.cancel(run.id)
    for (const controller of this.running.values()) controller.abort()
  }
  async execute(task, run, signal) {
    const start = Date.now()
    const setPhase = (phase) => {
      run.phase = phase
      this.save(run)
    }
    const log = (type, s) => this.log(run, type, s)
    try {
      const dir = path.join(this.home, 'runs', run.id)
      const work = path.join(dir, 'work')
      fs.mkdirSync(work, { recursive: true })
      if (run.profiles) {
        setPhase('RUNNING')
        fs.writeFileSync(path.join(work, 'PROMPT.md'), task.prompt, { flag: 'wx' })
        let bytes = 0
        for (const [i, p] of run.profiles.entries()) {
          signal.throwIfAborted()
          const stage = run.stages[i]
          log('studio', stage.role + ' · ' + stage.actor + '\n')
          const spec = command(p, task, work, i > 0)
          stage.started = time()
          const { output: stdout, model } = await invoke(
            spec,
            work,
            run.timeout,
            signal,
            (channel, chunk) => {
              bytes += Buffer.byteLength(chunk)
              if (bytes <= 4194304)
                fs.appendFileSync(path.join(dir, channel + '.log'), chunk, { mode: 0o600 })
              log(channel, chunk)
            },
          )
          if (model) {
            stage.actor = p.adapter + ' · ' + model
            if (run.profiles.length === 1) run.model = model
          }
          if (spec.capture) fs.writeFileSync(path.join(work, task.file), stdout, { flag: 'wx' })
          if (!fs.existsSync(path.join(work, task.file))) {
            run.body = null
            break
          }
          run.body = readFile(dir, path.join('work', task.file))
          stage.handoff = task.file + ' · SHA-256 ' + digest(run.body).slice(0, 12)
          fs.writeFileSync(path.join(dir, 'stage-' + i + '.txt'), run.body, { flag: 'wx' })
          if (i + 1 < run.profiles.length) {
            requireThat(run.body.trim(), '前一阶段没有可交接的文件')
            requireThat(readFile(dir, 'work/PROMPT.md') === task.prompt, '任务提示词被修改，停止接力')
          }
        }
      }
      signal.throwIfAborted()
      setPhase('VERIFYING')
      log('studio', '验收 ' + (run.media ? run.body : task.file) + '\n')
      const checks = run.media ? verifyMedia(run.media) : await verify(task, run.body, this.probe)
      signal.throwIfAborted()
      run.checks = checks
      for (const c of checks) log('check', (c.pass ? '✓ ' : '× ') + c.label + '\n')
      const failed = checks.filter((c) => !c.pass)
      run.reason = failed.map((c) => c.label).join(' · ') || null
      run.status = failed.length ? 'FAIL' : task.source === 'builtin' && !run.media ? 'PASS' : null
      run.phase = run.status ?? 'REVIEW'
      if (run.body) run.sha = digest(run.media ? JSON.stringify(run.media) : run.body)
    } catch (e) {
      run.phase = signal.aborted ? 'CANCELLED' : 'ERROR'
      run.error = signal.aborted ? '运行已取消' : String(e.message).slice(0, 360)
      log('studio', run.error + '\n')
    } finally {
      run.ms = Date.now() - start
      run.finished = time()
      this.save(run)
    }
  }
  submit({ key, body, label, model, harness, approach, tradeoff, media: input }) {
    const task = this.resolve(key)
    const media = normalizeMedia(input)
    if (media) body = mediaLabel(media)
    requireThat(
      typeof body === 'string' && body.trim() && Buffer.byteLength(body) <= limit,
      '请输入非空交付物，最多 512 KiB',
    )
    requireThat(typeof label === 'string' && label.trim(), '请填写作品名称')
    const run = this.create(task, {
      kind: 'submission',
      ...(media ? { media } : {}),
      label: label.trim(),
      body,
      model: model?.trim() || null,
      harness: harness?.trim() || null,
      approach,
      tradeoff,
    })
    this.queue.push({ task, run })
    this.pump()
    return [run.id]
  }
  judge({ id, ...fields }) {
    const run = this.get(id)
    requireThat(run.body && ['PASS', 'FAIL', 'REVIEW'].includes(run.phase), '还没有可评审的作品')
    const record = review(fields, true)
    run.reviews = run.reviews.filter(
      (r) => r.judge !== record.judge || (r.standard ?? null) !== record.standard,
    )
    run.reviews.push({ ...record, at: time() })
    this.save(run)
  }
  publish(selection) {
    return project(this.read(), selection)
  }
}
