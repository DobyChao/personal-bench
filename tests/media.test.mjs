import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { crc32 } from 'node:zlib'
import { catalog, project } from '../core/catalog.mjs'
import { Studio } from '../core/studio.mjs'
import { digest, store } from '../core/io.mjs'
import { mediaLabel, normalizeMedia, verifyMedia } from '../core/media.mjs'

const prefix = 'data:image/png;base64,'
const pixel = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
const png = prefix + pixel
const image = { type: 'image', items: [png] }
const sequence = { type: 'sequence', items: [png, png] }
function temporary(t) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'pb-media-'))
  t.after(() => fs.rmSync(home, { recursive: true, force: true, maxRetries: 4 }))
  return home
}

function withTextChunk() {
  const bytes = Buffer.from(pixel, 'base64')
  const body = Buffer.from('tEXtComment\0PRIVATE_LOCATION')
  const chunk = Buffer.alloc(body.length + 8)
  chunk.writeUInt32BE(body.length - 4)
  body.copy(chunk, 4)
  chunk.writeUInt32BE(crc32(body), chunk.length - 4)
  return prefix + Buffer.concat([bytes.subarray(0, 33), chunk, bytes.subarray(33)]).toString('base64')
}

test('media only preserves the declared pixels and sequence order, without names or text chunks', () => {
  const raw = { type: 'image', items: [withTextChunk()], name: 'PRIVATE_NAME', note: { withheld: true } }
  assert.equal(normalizeMedia(null), null)
  assert.deepEqual(normalizeMedia(raw), image)
  assert.deepEqual(normalizeMedia({ ...sequence, withheld: false }), sequence)
  assert.equal(mediaLabel(sequence), '图序 · 2 张')
  assert.equal(verifyMedia(sequence)[0].pass, true)
  assert.match(verifyMedia(sequence)[0].label, /待人工评审/)
})

test('malformed or protected media fails closed with a reason that does not echo the input', () => {
  const bad = [
    ...[
      { withheld: true },
      { withheld: 'false' },
      { public: false },
      { private: true },
      { published: false },
      { draft: true },
      { status: 'draft' },
    ].map((flags) => ({ ...image, ...flags })),
    { type: 'image', items: [{ withheld: true, src: png }] },
    { type: 'image', items: [] },
    { ...image, type: 'sequence' },
    { ...sequence, type: 'image' },
    { ...sequence, items: Array(25).fill(png) },
    { ...image, type: 'video' },
    { ...image, type: 'link' },
    ...[
      '../PRIVATE.png',
      'file:///PRIVATE.png',
      'https://example.org/PRIVATE',
      'data:image/svg+xml;base64,PHN2Zy8+',
      prefix + 'PHN2Zy8+',
      png + '\n',
      png.slice(0, -4),
      png.replace('Nk+A', 'Nk+B'),
      prefix + Buffer.alloc(8 * 1024 ** 2 + 1).toString('base64'),
    ].map((src) => ({ ...image, items: [src] })),
    ...['mp4', 'webm'].map((mime) => ({ type: 'video', items: ['data:video/' + mime + ';base64,' + pixel] })),
  ]
  for (const raw of bad) {
    assert.throws(() => normalizeMedia(raw))
    const [{ label, pass }] = verifyMedia(raw)
    assert.equal(pass, false)
    assert.ok(label)
    assert.doesNotMatch(label, /PRIVATE|base64/)
  }
  assert.equal(verifyMedia(undefined)[0].pass, false)
})

test('manual media remains pending even on built-in tasks; only explicit publishing includes it', async (t) => {
  const home = temporary(t)
  const studio = new Studio({ home })
  const key = studio.read().tasks[0].key
  const [id] = studio.submit({ key, media: sequence, label: '图序', body: 'PRIVATE_BODY' })
  await new Promise((resolve) => setImmediate(resolve))
  const run = studio.get(id)
  assert.equal(run.phase, 'REVIEW')
  assert.equal(run.status, null)
  assert.equal(run.model, null)
  assert.equal(run.kind, 'submission')
  assert.equal(run.sha, digest(JSON.stringify(sequence)))
  assert.deepEqual(run.checks, verifyMedia(sequence))
  assert.ok(!studio.read().history[0].media)
  assert.equal(
    studio.publish().works.some((w) => w.id === id),
    false,
  )
  assert.equal(studio.publish({ tasks: [key], works: [] }).works.length, 0)
  const restored = new Studio({ home })
  const listed = { tasks: [key], works: [key + '/' + id] }
  const visible = restored.publish(listed).works[0]
  assert.deepEqual(visible.media, sequence)
  assert.equal(visible.body, mediaLabel(sequence))
  assert.doesNotMatch(JSON.stringify(visible), /PRIVATE|log|profiles/)
  restored.get(id).media = { ...sequence, withheld: true }
  assert.throws(() => restored.publish(listed))
})

test('external media is projected only from a published work on an allowed task', (t) => {
  const home = temporary(t)
  const work = {
    topicId: 'M',
    id: 'A',
    published: true,
    label: '照片',
    media: { ...image, items: [withTextChunk()], path: 'PRIVATE_NAME' },
  }
  store(path.join(home, 'data/topics.json'), [{ id: 'M', title: '照片', summary: '展示' }])
  store(path.join(home, 'data/works.json'), [
    work,
    { ...work, id: 'B', media: sequence, published: false },
    { ...work, id: 'C', media: sequence, withheld: true },
  ])
  assert.deepEqual(project(catalog(home)).works, [])
  store(path.join(home, 'publish.json'), { topics: ['M'], works: ['M/S/A', 'M/S/B', 'M/S/C'] })
  const out = project(catalog(home))
  assert.equal(out.works.length, 1)
  assert.deepEqual(out.works[0].media, image)
  assert.doesNotMatch(JSON.stringify(out), /PRIVATE|withheld/)
})
