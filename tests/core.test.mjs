import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { setTimeout as delay } from 'node:timers/promises'
import { catalog, normalizeTask, project, review, workKey } from '../core/catalog.mjs'
import { inject, exportSite } from '../core/export.mjs'
import { readFile, store, digest } from '../core/io.mjs'
import { Studio, active } from '../core/studio.mjs'
import { command, eventsFor } from '../core/runner.mjs'
import { verify, roadCases } from '../core/verify.mjs'

function temporary(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pb-test-'))
  t.after(() => fs.rmSync(root, { force: true, recursive: true, maxRetries: 4 }))
  return root
}
const plain = {
  id: 'X',
  title: 'Task',
  summary: 'Description',
  kind: 'data',
  file: 'delivery.json',
  prompt: 'Output a document',
  required: ['evidence'],
}
const extra = { topicId: 'X', id: 'solution', label: 'Solution', published: true, body: '{"evidence":1}' }
const options = (root, body) => store(path.join(root, 'publish.json'), body)
function external(t) {
  const root = temporary(t)
  store(path.join(root, 'data/topics.json'), [
    {
      ...plain,
      tags: ['PRIVATE_TAG'],
      rubric: ['quality', { withheld: true, text: 'PRIVATE_RULE' }],
      gates: ['public gate'],
      stages: [{ role: 'PRIVATE_ROLE' }],
    },
    { ...plain, id: 'PB01', title: 'PRIVATE_OVERRIDE' },
    { ...plain, id: 'PRIVATE_ID', title: 'PRIVATE_TITLE', prompt: 'PRIVATE_PROMPT' },
    { ...plain, id: 'new', status: 'draft', title: 'PRIVATE_DRAFT' },
  ])
  store(path.join(root, 'data/works.json'), [
    {
      ...extra,
      log: 'PRIVATE_LOG',
      args: ['PRIVATE_ARGS'],
      stages: [
        { role: 'A', actor: 'Y', handoff: { withheld: true, text: 'PRIVATE_HANDOFF' } },
        { withheld: true, role: 'PRIVATE_STAGE' },
      ],
      reviews: [
        { judge: 'r1', public: true, note: { withheld: true, text: 'PRIVATE_REVIEW' }, score: 42 },
        { judge: 'r2', public: true, note: { withheld: false, text: 'allowed' }, score: 67 },
        { judge: 'PRIVATE_JUDGE', public: false, note: 'judgement' },
        { judge: 'PRIVATE_NODE', public: true, withheld: true, score: 90 },
      ],
    },
    { ...extra, id: 'notListed', body: 'PRIVATE_UNLISTED' },
    { ...extra, id: 'draft', published: false, body: 'PRIVATE_WORK' },
    { ...extra, id: 'hidden', withheld: true, body: 'PRIVATE_BODY' },
  ])
  return root
}
async function waitFor(s, ids) {
  const until = Date.now() + 9000
  while (ids.some((id) => active.includes(s.get(id).phase))) {
    assert.ok(Date.now() < until, 'queue stalled')
    await delay(12)
  }
  return ids.map((id) => s.get(id))
}
const custom = (script, ...args) => ({
  adapter: 'custom',
  model: 'Local',
  bin: process.execPath,
  args: ['-e', script, ...args],
})

test('fresh catalog has 6 runnable tasks, 8 clearly identified samples and no fabricated result', () => {
  const out = project(catalog())
  assert.equal(out.tasks.length, 6)
  assert.equal(out.works.length, 8)
  assert.ok(out.tasks.every((t) => t.prompt && t.gates.length && t.rubric.length))
  assert.ok(
    out.works.every(
      (w) =>
        w.kind === 'reference' &&
        !w.model &&
        w.status === 'PASS' &&
        w.checks.length &&
        w.body &&
        !w.reviews.length,
    ),
  )
  assert.equal(roadCases().length, 55)
})
test('missing or empty external whitelist publishes no topics, releases or samples', (t) => {
  const root = external(t)
  for (const rule of [undefined, { topics: [] }]) {
    if (rule) options(root, rule)
    const data = catalog(root)
    assert.equal(data.tasks.find((t) => t.id === 'PB01').source, 'external')
    assert.equal(data.works.filter((w) => w.key === 'PB01/S').length, 0)
    assert.deepEqual(project(data), { schema: 1, tasks: [], works: [] })
  }
})
test('explicit projection drops nested withheld, unknown fields, unlisted data and draft works', (t) => {
  const root = external(t)
  options(root, { topics: ['X', 'new'], works: ['X/S/solution', 'X/S/draft', 'X/S/hidden'] })
  const data = catalog(root)
  const out = project(data)
  assert.doesNotMatch(JSON.stringify(out), /PRIVATE_|withheld|version|externalRoot|eligible/)
  assert.equal(out.tasks.length, 1)
  assert.equal(out.works.length, 1)
  assert.deepEqual(
    out.works[0].reviews.map((r) => r.score),
    [42, 67],
  )
  assert.deepEqual(
    out.works[0].reviews.map((r) => r.note),
    [null, 'allowed'],
  )
  assert.throws(() => project(data, { tasks: ['PRIVATE_ID/S'], works: [] }))
  assert.throws(() => project(data, { tasks: ['X/S'], works: ['X/S/draft'] }))
  assert.throws(() => project(data, { tasks: [], works: ['X/S/solution'] }))
  assert.throws(() => project(data, { tasks: ['X/S'], works: ['X/S/notListed'] }))
  options(root, { topics: ['Typo'] })
  assert.throws(() => catalog(root))
})
test('zero scores and failed gates require visible reasons, unknowns stay null', (t) => {
  for (const score of [0, 101, -1, NaN, Infinity, '9']) assert.throws(() => review({ judge: 'a', score }))
  assert.throws(() => review({ judge: 'a', score: 0, note: { withheld: true, text: 'why' } }))
  assert.equal(review({ judge: 'a', score: 0, note: 'incomplete' }).score, 0)
  assert.equal(review({ judge: 'a', note: 'qualitative' }).score, null)
  const root = external(t)
  store(path.join(root, 'data/works.json'), [{ ...extra, status: 'FAIL' }])
  assert.throws(() => catalog(root), /失败/)
})
test('markup cannot break out of the catalog data tag or trigger replacement tokens', () => {
  const raw = { str: '</script><img src=x> & $& $1' }
  const rendered = inject('<!--pb-data-->', raw)
  assert.equal(rendered.match(/<\/script>/g).length, 1)
  assert.deepEqual(JSON.parse(rendered.split('>')[1].split('<')[0]), raw)
})
test('static exports use fresh directories and copy only declared files', (t) => {
  const parent = temporary(t)
  const template = path.join(parent, 'template')
  fs.mkdirSync(path.join(template, 'assets'), { recursive: true })
  fs.writeFileSync(
    path.join(template, 'index.html'),
    '<script src="./assets/public.js"></script><!--pb-data-->',
  )
  for (const f of ['favicon.svg', 'assets/public.js', 'assets/debug.js', 'assets/hide.map', 'archive.json'])
    fs.writeFileSync(path.join(template, f), f)
  const data = catalog()
  const first = exportSite(template, parent, project(data))
  const second = exportSite(template, parent, project(data, { tasks: [], works: [] }))
  assert.notEqual(first, second)
  assert.deepEqual(fs.readdirSync(path.join(second, 'assets')), ['public.js'])
  assert.doesNotMatch(readFile(second, 'index.html'), /PB01/)
  assert.match(readFile(first, 'index.html'), /PB01/)
})
test('filenames, links, large bodies and path escapes are rejected', (t) => {
  for (const file of ['../bad.json', 'a/b.js', 'bad.exe', 'PROMPT.md', 'nul.txt'])
    assert.throws(() => normalizeTask({ ...plain, file }, 'local', true))
  const root = temporary(t)
  fs.writeFileSync(path.join(root, 'a'), 'test')
  assert.throws(() => readFile(root, '../b'))
  assert.throws(() => readFile(root, 'a', 2))
  fs.linkSync(path.join(root, 'a'), path.join(root, 'b'))
  assert.throws(() => readFile(root, 'b'))
})
test('real reference subprocess streams and persists in its own work directory', async (t) => {
  const events = []
  const home = temporary(t)
  const studio = new Studio({ home, notify: (e) => events.push(e.entry || e.run.phase) })
  const [record] = await waitFor(
    studio,
    studio.start({ key: 'PB05/S', profiles: [{ adapter: 'reference' }] }),
  )
  assert.equal(record.status, 'PASS')
  assert.equal(record.model, null)
  assert.ok(events.findIndex((e) => e.includes('stdout')) < events.indexOf('VERIFYING'))
  assert.ok(events.some((e) => e.includes('读取参考作品')))
  assert.deepEqual(fs.readdirSync(path.join(home, 'runs', record.id, 'work')).sort(), [
    'PROMPT.md',
    'report.json',
  ])
  assert.equal(record.sha, digest(record.body))
  assert.equal(new Studio({ home }).get(record.id).phase, 'PASS')
})
test('stream-json events span chunks, declared errors override zero exit, unreported models remain unknown', () => {
  const stream = eventsFor('claude')
  stream.push('{"type":"system","subtype":"init","mo')
  stream.push('del":"reported-id"}\n')
  assert.equal(stream.finish(), 'reported-id')
  for (const [name, data] of [
    ['codex', { type: 'turn.failed' }],
    ['cursor', { type: 'result', is_error: true }],
    ['agy', { status: 'ERROR' }],
  ]) {
    const decoder = eventsFor(name)
    decoder.push(JSON.stringify(data))
    assert.throws(() => decoder.finish())
  }
  assert.equal(eventsFor('codex').finish(), null)
})
test('command arguments are literal and only machine basics are inherited', (t) => {
  const marker = 'a & b | c ; d'
  const spec = command(
    { ...custom('process.exit(0)', '{model}', '{output}'), model: marker },
    plain,
    temporary(t),
  )
  assert.deepEqual(spec.args.slice(-2), [marker, 'delivery.json'])
  assert.equal(spec.env.CONTENT_DIR, undefined)
  assert.equal(spec.env.NODE_OPTIONS, undefined)
})
test('matrix isolates stdout, stderr, missing files, process errors and explicit cancellation', async (t) => {
  const home = temporary(t)
  const studio = new Studio({ home })
  const key = studio.addTask(plain)
  const ids = studio.start({
    key,
    profiles: [
      { ...custom('console.error("日志");console.log(JSON.stringify({evidence:true}))'), capture: true },
      custom('process.exit(3)'),
      custom('process.exit(0)'),
      custom('setInterval(()=>{},2000)'),
    ],
  })
  assert.equal(studio.running.size, 2)
  assert.equal(studio.previous(key).profiles.length, 4)
  studio.cancel(ids[3])
  const [a, b, c, d] = await waitFor(studio, ids)
  assert.equal(a.phase, 'REVIEW')
  assert.equal(a.status, null)
  assert.match(a.log, /日志/)
  assert.deepEqual(JSON.parse(a.body), { evidence: true })
  assert.equal(b.phase, 'ERROR')
  assert.equal(b.status, null)
  assert.match(b.error, /3/)
  assert.equal(c.status, 'FAIL')
  assert.match(c.reason, /delivery.json/)
  assert.equal(d.phase, 'CANCELLED')
})
test('relay consumes preceding artifact and records distinct handoff digests', async (t) => {
  const studio = new Studio({ home: temporary(t) })
  const key = studio.addTask(plain)
  const profiles = [
    custom("require('fs').writeFileSync('delivery.json','{}')"),
    custom(
      "const f=require('fs');const a=JSON.parse(f.readFileSync('delivery.json'));a.evidence=true;f.writeFileSync('delivery.json',JSON.stringify(a))",
    ),
  ]
  const [r] = await waitFor(studio, studio.start({ key, mode: 'relay', profiles }))
  assert.notEqual(r.stages[0].handoff, r.stages[1].handoff)
  assert.equal(r.phase, 'REVIEW')
  assert.equal(JSON.parse(r.body).evidence, true)
})
test('timeouts and active cancellations terminate children without a benchmark score', async (t) => {
  const studio = new Studio({ home: temporary(t) })
  const profile = custom('setInterval(()=>{},2000)')
  const ids = studio.start({ key: 'PB05/S', profiles: [profile, profile], timeout: 1 })
  await delay(120)
  studio.cancel(ids[0])
  const [a, b] = await waitFor(studio, ids)
  assert.equal(a.phase, 'CANCELLED')
  assert.equal(b.phase, 'ERROR')
  assert.match(b.error, /超时/)
  assert.equal(b.status, null)
  assert.deepEqual(a.reviews, [])
})
test('independent judges persist, update by name and stay private by default', async (t) => {
  const home = temporary(t)
  const s = new Studio({ home })
  const key = s.addTask(plain)
  const [w] = await waitFor(s, s.submit({ key, label: 'manual', body: '{}' }))
  assert.equal(w.status, 'FAIL')
  s.judge({ id: w.id, judge: 'PRIVATE_JUDGE', score: 42 })
  s.judge({ id: w.id, judge: 'public', score: 89, public: true })
  s.judge({ id: w.id, judge: 'public', score: 0, note: 'missing evidence', public: true })
  const reopened = new Studio({ home })
  assert.deepEqual(
    reopened.get(w.id).reviews.map((r) => r.score),
    [42, 0],
  )
  const exported = reopened.publish({ tasks: [key], works: [workKey(w)] })
  assert.deepEqual(
    exported.works[0].reviews.map((r) => r.score),
    [0],
  )
  assert.doesNotMatch(JSON.stringify(exported), /PRIVATE_|stdout|log"|profiles|at"|sha"/)
  assert.ok(!reopened.publish().tasks.some((t) => t.id === 'X'))
})
test('changing a task contract does not silently recycle old evidence', async (t) => {
  const home = temporary(t)
  const s = new Studio({ home })
  const key = s.addTask(plain)
  await waitFor(s, s.submit({ key, label: 'manual', body: '{}' }))
  store(path.join(home, 'topics', digest('X') + '.json'), { ...plain, prompt: 'changed' })
  const data = new Studio({ home }).read()
  assert.equal(data.history.length, 0)
  assert.equal(data.works.filter((w) => w.key === key).length, 0)
})
test('corrupt submissions cannot pass built-in data and plan gates', async () => {
  const { tasks, works } = catalog()
  for (const t of tasks.slice(-2)) {
    const { body } = works.find((w) => w.key === t.key)
    assert.ok((await verify(t, body)).every((c) => c.pass))
    assert.ok((await verify(t, '{}')).some((c) => !c.pass))
    assert.ok((await verify(t, '')).some((c) => !c.pass))
  }
})

test('different standards from one reviewer stay independent, with optional dimension scores', async (t) => {
  const home = temporary(t)
  const s = new Studio({ home })
  const key = s.addTask(plain)
  const ids = s.submit({ key, label: 'manual', body: extra.body })
  const [w] = await waitFor(s, ids)
  const fields = { id: w.id, judge: 'J', standard: 'v1', note: 'PRIVATE_PREVIOUS' }
  s.judge(fields)
  s.judge({ ...fields, standard: 'v2', note: 'PRIVATE_V2' })
  const d = { label: 'quality', max: 10 }
  for (const invalid of [
    { ...d, score: 0 },
    { ...d, score: 0, note: { withheld: true, text: 'PRIVATE' } },
    { ...d, score: 11 },
    { ...d, score: -1 },
    { ...d, max: 0 },
  ]) {
    assert.throws(() => s.judge({ ...fields, dimensions: [invalid] }))
  }
  const dimensions = [
    { ...d, score: 0, note: 'evidence absent' },
    { label: 'other', score: null, max: 5, note: null },
  ]
  s.judge({ ...fields, public: true, note: null, dimensions })
  const next = new Studio({ home })
  assert.equal(next.get(w.id).reviews.length, 2)
  assert.equal(next.read().history.find((x) => x.id === w.id).hasWork, true)
  const site = next.publish({ tasks: [key], works: [workKey(w)] })
  assert.equal(site.works[0].reviews.length, 1)
  assert.deepEqual(site.works[0].reviews[0].dimensions, dimensions)
  assert.equal(site.works[0].reviews[0].score, null)
  assert.doesNotMatch(JSON.stringify(site), /PRIVATE_|hasWork|publishedOn/)
})
test('publish date is explicit and nested privacy flags also apply to tracks, works and criteria', (t) => {
  const root = temporary(t)
  const tracks = [
    {
      id: 'S',
      dimensions: [
        { label: 'A', max: 5 },
        { label: 'PRIVATE_CRITERION', max: 5, private: true },
      ],
    },
    { id: 'OTHER', public: false, prompt: 'PRIVATE_TRACK' },
  ]
  store(path.join(root, 'data/topics.json'), [{ ...plain, tracks }])
  const wk = {
    ...extra,
    at: 'PRIVATE_TIME',
    publishedOn: '2026-03-07',
    reviews: [
      {
        judge: 'a',
        public: true,
        note: 'OK',
        dimensions: [
          { private: true, label: 'PRIVATE_MARK' },
          { label: 'A', score: 3, max: 5, note: { withheld: false, public: false, text: 'PRIVATE_NOTE' } },
        ],
      },
    ],
  }
  store(path.join(root, 'data/works.json'), [wk, { ...wk, id: 'b', private: true, body: 'PRIVATE_BODY' }])
  options(root, { topics: ['X'], works: ['X/S/solution', 'X/S/b'] })
  const data = catalog(root)
  const out = project(data)
  assert.equal(out.tasks.length, 1)
  assert.equal(out.works.length, 1)
  assert.equal(out.works[0].publishedOn, wk.publishedOn)
  assert.equal(out.works[0].reviews[0].dimensions[0].score, 3)
  assert.doesNotMatch(JSON.stringify(out), /PRIVATE_/)
  assert.throws(() => project(data, { tasks: ['X/OTHER'], works: [] }))
  store(path.join(root, 'data/works.json'), [{ ...wk, publishedOn: '2026-02-29' }])
  assert.throws(() => catalog(root), /公开日期/)
})
