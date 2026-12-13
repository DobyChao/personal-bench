// Inspect every byte of a real Vite build using a temporary, deliberately noisy content repo.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { render } from '../scripts/build.mjs'
import { project, catalog } from '../core/catalog.mjs'
import assert from 'node:assert/strict'
import { store } from '../core/io.mjs'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pb-privacy-'))
const dest = path.join(root, 'site')
try {
  const topic = {
    id: 'PUBLIC',
    title: 'visible topic',
    summary: 'normal',
    tracks: [{ id: 'A', prompt: 'prompt', label: 'standard' }],
  }
  store(path.join(root, 'data/topics.json'), [
    { ...topic, notes: ['SECRET_TOPIC_NOTE'], cover: 'SECRET_COVER' },
    { ...topic, id: 'SECRET_ID', title: 'SECRET_TITLE' },
    { ...topic, id: 'masked', withheld: true, title: 'SECRET_MASKED' },
  ])
  store(path.join(root, 'publish.json'), { topics: ['PUBLIC'], works: ['PUBLIC/A/w'] })
  const work = {
    id: 'w',
    topicId: 'PUBLIC',
    track: 'A',
    published: true,
    label: 'visible work',
    body: 'one',
    log: 'SECRET_LOG',
    reviews: [
      { judge: 'left', public: true, score: 91, note: { withheld: true, text: 'SECRET_JUDGE' } },
      { judge: 'right', score: 42, public: false, note: 'SECRET_OTHER' },
    ],
  }
  store(path.join(root, 'data/works.json'), [work, { ...work, id: 'w2', body: 'SECRET_UNLISTED' }])
  store(path.join(root, 'data/draft/hidden.json'), { label: 'SECRET_DRAFT' })
  await render('public', dest, project(catalog(root)))
  const out = JSON.parse(fs.readFileSync(path.join(dest, 'data/content.json'), 'utf8'))
  assert.deepEqual(
    out.tasks.map((t) => t.key),
    ['PUBLIC/A'],
  )
  assert.deepEqual(
    out.works.map((w) => w.id),
    ['w'],
  )
  assert.deepEqual(
    out.works[0].reviews.map((r) => r.score),
    [91],
  )
  for (const file of fs.readdirSync(dest, { recursive: true, withFileTypes: true })) {
    if (!file.isFile()) continue
    const raw = fs.readFileSync(path.join(file.parentPath, file.name), 'utf8')
    assert.ok(
      !/SECRET_|withheld|pb\.request|pb:event|local-workspace|PB01|高山徒步指南|新建课题|工作区管理|运行中心|收录作品|媒体文件|写评审|运行评测|本地工作台|导出站点/.test(
        raw,
      ),
      'unexpected data in ' + file.name,
    )
    assert.ok(!raw.includes(root) && !file.name.endsWith('.map'))
  }
  console.log('Private overlay · all build files clean')
} finally {
  fs.rmSync(root, { force: true, recursive: true })
}
