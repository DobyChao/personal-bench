import fs from 'node:fs'
import path from 'node:path'
import { guideFor, publicGuide } from './guide.mjs'
import { normalizeMedia, mediaLabel } from './media.mjs'
import { suite } from '../bench/suite.mjs'
import { digest, idPattern, requireThat, json, files, limit } from './io.mjs'

// Only typed, explicitly projected fields reach the renderer or export. In particular,
// a comment object must opt in. Marked parent nodes discard the entire subtree.
const visible = (obj) =>
  obj && typeof obj === 'object' && !Array.isArray(obj) && (!('withheld' in obj) || obj.withheld === false)
const publishable = (obj) =>
  visible(obj) &&
  obj.private !== true &&
  obj.public !== false &&
  obj.draft !== true &&
  obj.status !== 'draft' &&
  obj.published !== false
const text = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null)
const comment = (v) => text(v) ?? (publishable(v) && v.withheld === false ? text(v.text) : null)
const list = (v) => (Array.isArray(v) ? v.filter(visible) : [])
const lines = (v) => (Array.isArray(v) ? v.map(text).filter(Boolean) : [])
function publishedOn(value) {
  if (value == null) return {}
  requireThat(
    typeof value === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      Number.isFinite(Date.parse(value)) &&
      new Date(value).toISOString().startsWith(value + 'T'),
    '公开日期须为有效的 YYYY-MM-DD',
  )
  return { publishedOn: value }
}
const evidenceFile = new URL('../bench/evidence.json', import.meta.url)
const evidence = fs.existsSync(evidenceFile) ? JSON.parse(fs.readFileSync(evidenceFile, 'utf8')) : {}
const codeHash = digest(
  ['./verify.mjs', '../desktop/probe.mjs']
    .map((name) => fs.readFileSync(new URL(name, import.meta.url), 'utf8').replaceAll('\r\n', '\n'))
    .join('\n'),
)
export const fingerprint = (task, body) => digest(codeHash + task.version + body.replaceAll('\r\n', '\n'))
const kinds = ['web', 'code', 'service', 'data', 'plan']
const art = suite.map((t) => t.art)
const filePattern = /^[\w-]{1,64}\.(?:html|js|json|md|txt|py|ts|rs|go|css|csv)$/
export const workKey = (w) => w.key + '/' + w.id
const legalId = (id) => typeof id === 'string' && idPattern.test(id)
function distinct(arr, label) {
  requireThat(new Set(arr).size === arr.length, label + ' 有重复项')
  return arr
}

export function normalizeTask(raw, source, eligible, track = {}) {
  const id = raw.id,
    tier = track.id ?? 'S'
  requireThat(legalId(id) && legalId(tier), '课题或分档编号无效')
  const title = text(raw.title),
    summary = text(raw.summary) ?? text(raw.brief)
  const kind = raw.kind ?? 'plan',
    file = raw.file ?? 'answer.md'
  const prompt = text(track.prompt ?? raw.prompt)
  requireThat(
    title &&
      summary &&
      kinds.includes(kind) &&
      typeof file === 'string' &&
      filePattern.test(file) &&
      !/^(prompt\.md|con\.|prn\.|aux\.|nul\.|com\d\.|lpt\d\.)/i.test(file),
    id + ' 题目、类型或文件名不符合规范',
  )
  requireThat(kind !== 'web' || file.endsWith('.html'), '网页题需交付单文件 HTML')
  const task = {
    id,
    track: tier,
    key: id + '/' + tier,
    title,
    summary,
    kind,
    file,
    prompt,
    art: art.includes(raw.art) ? raw.art : 'custom',
    gates: lines(track.p0 ?? raw.gates ?? raw.sharedP0),
    rubric: raw.rubric
      ? lines(raw.rubric)
      : list(track.dimensions ?? raw.sharedDimensions)
          .filter(publishable)
          .map((d) => [text(d.label), text(d.rule)].filter(Boolean).join(' · '))
          .filter(Boolean),
    trackLabel: text(track.label),
    source,
    eligible,
    required: lines(raw.required),
  }
  const { eligible: _, ...version } = task
  return { ...task, version: digest(JSON.stringify(version)), guide: guideFor(raw, track, source) }
}

export function review(raw, local = false) {
  const judge = text(raw.judge),
    score = raw.score ?? null
  const note = local ? text(raw.note) : comment(raw.note)
  requireThat(
    judge && (score === null || (Number.isFinite(score) && score >= 0 && score <= 100)),
    '请填写评委，分数须在 0 到 100 之间',
  )
  requireThat(score !== 0 || note, '零分必须附上可见的真实原因')
  const dimensions = list(raw.dimensions)
    .filter(publishable)
    .map((d) => {
      const label = text(d.label),
        value = d.score ?? null,
        max = d.max,
        reason = local ? text(d.note) : comment(d.note)
      requireThat(
        label &&
          Number.isFinite(max) &&
          max > 0 &&
          (value === null || (Number.isFinite(value) && value >= 0 && value <= max)),
        '请检查维度名称、得分与满分',
      )
      requireThat(value !== 0 || reason, '维度零分必须附上该项原因')
      return { label, score: value, max, note: reason }
    })
  distinct(
    dimensions.map((d) => d.label),
    '评审维度',
  )
  requireThat(
    score !== null || note || dimensions.some((d) => d.score !== null || d.note),
    '请填写评语或分数',
  )
  return {
    judge,
    score,
    note,
    ...(dimensions.length ? { dimensions } : {}),
    standard: text(raw.standard),
    public: raw.public === true,
  }
}

function fromExternal(raw, task, allowed, draft) {
  const id = raw.id
  requireThat(legalId(id) && (text(raw.label) || text(raw.combo)), '作品编号或名称无效')
  const status = raw.status ?? raw.p0 ?? null
  const reason = comment(raw.reason ?? raw.statusReason)
  requireThat(
    [null, 'PASS', 'FAIL'].includes(status) && (status !== 'FAIL' || reason),
    '验收失败必须提供可公开的原因',
  )
  const media = normalizeMedia(raw.media)
  const body = media ? mediaLabel(media) : typeof raw.body === 'string' ? raw.body : null
  requireThat(body?.trim() && Buffer.byteLength(body) <= limit, '作品须提供不超过 512 KiB 的 body 字符串')
  return {
    key: task.key,
    id,
    label: text(raw.label) ?? text(raw.combo),
    ...publishedOn(raw.publishedOn),
    ...(media ? { media } : {}),
    body,
    kind: raw.reference === true ? 'reference' : 'submission',
    model: text(raw.model),
    harness: text(raw.harness),
    status,
    reason,
    approach: text(raw.approach),
    tradeoff: text(raw.tradeoff),
    checks: [],
    stages: list(raw.stages ?? raw.pipeline)
      .filter(publishable)
      .map((s) => ({
        role: text(s.role),
        actor: text(s.actor),
        handoff: comment(s.handoff),
      })),
    reviews: list(raw.reviews).map((r) => review(publishable(r) ? r : { ...r, public: false })),
    eligible: task.eligible && allowed && !draft,
  }
}

export function catalog(contentDir, local = [], runs = []) {
  const tasks = suite.map((t) => normalizeTask(t, 'builtin', true))
  let external = [],
    imported = [],
    publish = { topics: [], works: [] }
  if (contentDir) {
    external = [...json(contentDir, 'data/topics.json'), ...files(contentDir, 'local-workspace/topics')]
    const file = 'data/works.json'
    if (fs.existsSync(path.join(contentDir, file))) imported = json(contentDir, file)
    if (fs.existsSync(path.join(contentDir, 'publish.json'))) publish = json(contentDir, 'publish.json')
    requireThat(
      Array.isArray(imported) && Array.isArray(publish.topics) && Array.isArray(publish.works ?? []),
      '内容仓清单必须使用数组',
    )
    distinct(
      external.filter(visible).map((t) => t.id),
      '内容仓题目',
    )
    const ids = external.filter(visible).map((t) => t.id)
    requireThat(
      publish.topics.every((id) => ids.includes(id)),
      '发布清单含未知或不可见题目',
    )
  }
  for (const t of list(external)) {
    const existing = tasks.findIndex((x) => x.id === t.id)
    if (existing >= 0) tasks.splice(existing, 1)
    const tracks = t.tracks ? list(t.tracks) : [{}]
    requireThat(tracks.length, '课题没有可用分档')
    for (const tr of tracks)
      tasks.push(
        normalizeTask(t, 'external', publish.topics.includes(t.id) && publishable(t) && publishable(tr), tr),
      )
  }
  for (const t of list(local)) tasks.push(normalizeTask(t, 'local', true))
  distinct(
    tasks.map((t) => t.key.toLowerCase()),
    '题目与分档',
  )
  const works = []
  for (const task of tasks.filter((t) => t.source === 'builtin')) {
    suite
      .find((t) => t.id === task.id)
      .samples.forEach(([file, label, approach, tradeoff], index) => {
        const body = fs.readFileSync(new URL('../bench/reference/' + file, import.meta.url), 'utf8')
        const verified = evidence[fingerprint(task, body)]
        works.push({
          id: 'sample-' + index,
          trustedSample: true,
          key: task.key,
          label,
          kind: 'reference',
          eligible: true,
          body,
          model: null,
          harness: null,
          approach,
          tradeoff,
          stages: [],
          reviews: [],
          checks: verified?.checks ?? [],
          status: verified?.checks?.length && verified.checks.every((c) => c.pass === true) ? 'PASS' : null,
          reason: null,
        })
      })
  }
  for (const raw of list(imported)) {
    const key = raw.topicId + '/' + (raw.track ?? 'S')
    const task = tasks.find((t) => t.source === 'external' && t.key === key)
    requireThat(task, '外部作品没有对应的外部题目')
    works.push(
      fromExternal(
        raw,
        task,
        publish.works?.includes(key + '/' + raw.id),
        !publishable(raw) || raw.published !== true,
      ),
    )
  }
  for (const run of runs.toReversed()) {
    const task = tasks.find((t) => t.key === run.key && t.version === run.version)
    if (task && run.body && ['PASS', 'FAIL', 'REVIEW'].includes(run.phase)) {
      works.unshift({ ...run, eligible: task.eligible && run.eligible !== false })
    }
  }
  distinct(works.map(workKey), '作品')
  return { tasks, works, externalRoot: !!contentDir }
}

export function project(catalog, selection) {
  const keys =
    selection?.tasks ??
    catalog.tasks
      .filter((t) => t.eligible && t.source !== 'local' && (!catalog.externalRoot || t.source === 'external'))
      .map((t) => t.key)
  const ids =
    selection?.works ??
    catalog.works.filter((w) => w.eligible && !w.phase && keys.includes(w.key)).map(workKey)
  requireThat(Array.isArray(keys) && Array.isArray(ids), '白名单格式不正确')
  const tasks = distinct(keys, '课题').map((key) => {
    const t = catalog.tasks.find((task) => task.key === key)
    requireThat(t?.eligible && publishable(t), '未授权导出的课题')
    return {
      key,
      id: t.id,
      track: t.track,
      trackLabel: text(t.trackLabel),
      title: text(t.title),
      summary: text(t.summary),
      kind: t.kind,
      file: t.file,
      art: t.art,
      prompt: text(t.prompt),
      gates: lines(t.gates),
      rubric: lines(t.rubric),
      guide: publicGuide(t.guide),
    }
  })
  const works = distinct(ids, '作品').map((id) => {
    const w = catalog.works.find((work) => workKey(work) === id)
    requireThat(w?.eligible && keys.includes(w.key) && publishable(w), '未授权导出的作品')
    requireThat(w.status !== 'FAIL' || comment(w.reason), '失败原因不可为空')
    const media = normalizeMedia(w.media)
    const out = {
      id: w.id,
      key: w.key,
      trustedSample: w.trustedSample === true && !w.phase,
      label: text(w.label),
      ...publishedOn(w.publishedOn),
      kind: w.kind,
      ...(media ? { media } : {}),
      body: media ? mediaLabel(media) : typeof w.body === 'string' ? w.body : null,
      model: text(w.model),
      requested: text(w.requested),
      harness: text(w.harness),
      status: w.status,
      reason: comment(w.reason),
      approach: text(w.approach),
      tradeoff: text(w.tradeoff),
      stages: list(w.stages)
        .filter(publishable)
        .map((s) => ({
          role: text(s.role),
          actor: text(s.actor),
          handoff: comment(s.handoff),
        })),
      checks: list(w.checks)
        .filter(publishable)
        .map((c) => ({ label: text(c.label), pass: c.pass === true })),
      reviews: list(w.reviews)
        .filter((r) => publishable(r) && r.public === true)
        .map((r) => {
          const { public: _, ...clean } = review(r)
          return clean
        }),
    }
    requireThat(out.body && out.label, '作品不完整')
    return out
  })
  const bundle = { schema: 1, tasks, works }
  // Free-form fields are intentionally selected by the curator. Reject embedded
  // private envelopes even inside serialized text instead of trying to edit code.
  const serialized = JSON.stringify(bundle)
  requireThat(
    !/withheld\\?["']?\s*:\s*true|local-workspace[\\/]|[a-z]:\\\\Users\\\\|\/(?:Users|home)\/[^/]+\/|-----BEGIN [^"]*PRIVATE KEY-----/i.test(
      serialized,
    ),
    '检测到私有标记或本机路径，已停止导出',
  )
  return bundle
}
