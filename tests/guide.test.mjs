import test from 'node:test'
import assert from 'node:assert/strict'
import { guideFor, publicGuide } from '../core/guide.mjs'
import { suite } from '../bench/suite.mjs'
import { normalizeTask, project } from '../core/catalog.mjs'

test('built-in reproduction notes and observation prompts stay separate from the runner input', () => {
  for (const raw of suite) {
    const task = normalizeTask(raw, 'builtin', true)
    const { guide } = task
    assert.equal(task.prompt, raw.prompt)
    assert.equal(guide.automated, true)
    assert.ok(
      guide.materials.length &&
        guide.protocol.length &&
        guide.selfEvalSteps.length >= 3 &&
        guide.doNot.length,
    )
    assert.deepEqual(
      guide.dimensions.map((d) => d.label),
      raw.rubric,
    )
    assert.ok(guide.dimensions.every((d) => d.rule && d.max === null && !('score' in d)))
    assert.deepEqual(publicGuide(guide), guide)
    assert.deepEqual(guideFor(raw, {}, 'external'), publicGuide())
  }
})

test('old content tracks inherit shared criteria, respect empty overrides and scope supplements', () => {
  const raw = {
    id: 'SAMPLE',
    title: '共享题面',
    summary: '题目摘要',
    sharedP0: ['必须完成'],
    sharedP1: ['加分项'],
    materials: [{ name: '输入', usage: '留作复核' }],
    protocol: ['独立作答'],
    selfEvalSteps: [{ title: '第一步', detail: '打开输入' }],
    sharedDimensions: [
      {
        label: '可用性',
        max: 30,
        rule: '流程可走通',
        subItems: [{ label: '键盘', max: 10, rule: '可以返回' }],
      },
    ],
    briefBlocks: [
      { type: 'callout', body: '通用' },
      { type: 'timeline-beats', tracks: ['A'], beats: [{ at: '10s', label: '开始' }] },
      { type: 'callout', tracks: ['B'], body: '限定 B' },
    ],
  }
  const first = normalizeTask(raw, 'external', true, {
    id: 'A',
    description: '常规',
    budget: '30 分钟',
    promptNote: '请独立完成',
  })
  const second = normalizeTask(raw, 'external', true, { id: 'B', p0: [], p1: [], dimensions: [] })
  assert.deepEqual(first.gates, raw.sharedP0)
  assert.deepEqual(first.guide.p1, raw.sharedP1)
  assert.deepEqual(first.guide.dimensions, raw.sharedDimensions)
  assert.equal(first.guide.budget, '30 分钟')
  assert.deepEqual(
    first.guide.briefBlocks.map((b) => b.type),
    ['callout', 'timeline-beats'],
  )
  assert.deepEqual(second.gates, [])
  assert.deepEqual(second.guide.p1, [])
  assert.deepEqual(second.guide.dimensions, [])
  assert.deepEqual(
    second.guide.briefBlocks.map((b) => b.body),
    ['通用', '限定 B'],
  )
  assert.deepEqual(project({ tasks: [first], works: [] }).tasks[0].guide, first.guide)
})

test('guide projection removes private parents, cross-track blocks, raw media, comments and unknown metadata', () => {
  const hidden = {
    withheld: true,
    name: 'SECRET',
    usage: 'SECRET',
    label: 'SECRET',
    title: 'SECRET',
    detail: 'SECRET',
    text: 'SECRET',
  }
  const raw = {
    id: 'A',
    title: '题目',
    summary: '无提示词',
    materials: [
      hidden,
      { name: '输入', usage: '比对', note: hidden, src: 'SECRET' },
      { ...hidden, withheld: false, public: false },
    ],
    selfEvalSteps: [hidden],
    protocol: [hidden, '公开协议'],
    sharedDimensions: [
      hidden,
      { label: 'SECRET', private: true },
      { label: '并发', max: '25', score: 99, subItems: [hidden, { label: 'SECRET', draft: true }] },
    ],
    briefBlocks: [
      { type: 'callout', tracks: ['B'], body: 'SECRET' },
      { type: 'callout', tracks: 'B', body: 'SECRET' },
      { type: 'media-pair', items: [hidden, { label: '样本', caption: '仅作参考', src: 'SECRET' }] },
      { type: 'timeline-beats', beats: [{ ...hidden, at: '3s' }] },
      { type: 'callout', body: 'SECRET', published: false },
    ],
  }
  const task = normalizeTask(raw, 'external', true, { id: 'A', promptNote: hidden })
  assert.equal(task.guide.dimensions[0].max, null)
  assert.deepEqual(task.guide.materials, [{ name: '输入', usage: '比对', note: null }])
  assert.equal(task.guide.briefBlocks[0].items[0].caption, '仅作参考')
  task.guide.materials.push(hidden)
  task.guide.dimensions[0].subItems.push(hidden)
  task.guide.localPath = 'SECRET'
  const json = JSON.stringify(project({ tasks: [task], works: [] }))
  assert.doesNotMatch(json, /SECRET|withheld|"score"/)
  assert.match(json, /公开协议/)
  assert.deepEqual(publicGuide({ ...task.guide, withheld: true }), publicGuide())
  assert.deepEqual(guideFor(raw, { withheld: true }, 'external'), publicGuide())
  assert.deepEqual(guideFor({ ...raw, withheld: true }, {}, 'external'), publicGuide())
})
