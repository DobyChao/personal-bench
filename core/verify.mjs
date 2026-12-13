import { isDeepStrictEqual as equal } from 'node:util'

const check = (label, pass) => ({ label, pass: !!pass })
const room = (id, name, start, end) => ({ id, room: name, start, end })

export function roadCases() {
  const ex = [
    [
      [
        ['A', 'B', 2],
        ['A', 'B', 1],
        ['B', 'C', 2],
        ['C', 'A', 3],
      ],
      'A',
      'C',
      [],
    ],
    [
      [
        ['A', 'D', 4],
        ['A', 'B', 1],
        ['B', 'D', 3],
      ],
      'A',
      'D',
      [],
    ],
    [[], 'X', 'Y', []],
    [[], 'X', 'X', []],
    [[], 'X', 'X', ['X']],
    [
      [
        ['A', 'B', 1],
        ['B', 'D', 1],
        ['A', 'D', 5],
      ],
      'A',
      'D',
      ['B'],
    ],
    [
      [
        ['A', 'B', 2],
        ['B', 'B', 1],
      ],
      'A',
      'B',
      ['B'],
    ],
  ]
  let seed = 83021
  const random = (n) => (seed = (seed * 16807) % 2147483647) % n
  const node = () => 'ABCDEFG'[random(7)]
  for (let i = 0; i < 48; i++) {
    ex.push([
      Array.from({ length: 8 + random(18) }, () => [node(), node(), random(10) + 1]),
      node(),
      node(),
      i % 2 ? [node()] : [],
    ])
  }
  return ex
}

// Exhaustively enumerate simple paths on small fixtures. Neither sample uses this oracle.
function shortest([edges, start, end, closed]) {
  let best = null
  function walk(at, path, minutes) {
    if (closed.includes(at) || path.includes(at) || (best && minutes > best.minutes)) return
    const next = [...path, at]
    if (at === end) {
      if (!best || minutes < best.minutes || next.join('') < best.path.join(''))
        best = { minutes, path: next }
      return
    }
    for (const [from, to, cost] of edges) if (from === at) walk(to, next, minutes + cost)
  }
  walk(start, [], 0)
  return best
}

async function verifyCode(task, body, probe) {
  if (task.id === 'PB03') {
    const cases = roadCases()
    const rows = await probe('code', body, cases)
    const matches = (c, i) => equal(rows[i]?.result, shortest(c))
    return [
      check('7 组边界用例 · 时间和路径', cases.slice(0, 7).every(matches)),
      check(
        '48 组固定种子路网 · 穷举对照',
        cases.every((c, i) => i < 7 || matches(c, i)),
      ),
      check(
        '全部输入保持不变',
        cases.every((_, i) => rows[i]?.unchanged),
      ),
    ]
  }
  const a = room('a', 'A', 60, 120),
    b = room('b', 'A', 120, 160),
    c = room('0', 'B', 60, 90)
  const calls = [
    a,
    a,
    { ...a, room: 'C' },
    room('c', 'A', 30, 70),
    b,
    c,
    '{',
    room('x', 'C', 1, 1),
    room('y', 'C', -1, 1),
    room('z', 'C', 120, 1441),
    room('x', 'C', 2.5, 10),
    room('', 'D', 1, 2),
    room('q', ' ', 1, 2),
    'GET',
    '404',
  ]
  const { codes, items } = await probe('service', body, calls)
  return [
    check('创建、重放、同 ID 冲突', equal(codes.slice(0, 3), [201, 200, 409])),
    check('重叠、相邻和跨房间请求', equal(codes.slice(3, 6), [409, 201, 201])),
    check('非法请求和未知路由', equal(codes.slice(6), [400, 400, 400, 400, 400, 400, 400, 200, 404])),
    check('持久化状态与列表排序', equal(items, [c, a, b])),
  ]
}

function verifyLedger(body) {
  const parsed = JSON.parse(body)
  const days = [
    [1, 1200, 1],
    [2, 625, 2],
    [3, -1825, 2],
    [4, 413, 1],
  ].map(([d, net, count]) => ({ date: '2026-04-0' + d, net, count }))
  return [
    check(
      '报告字段完整，没有额外字段',
      equal(Object.keys(parsed ?? {}).sort(), ['balance', 'days', 'rejected']),
    ),
    check('UTC+8 四日净额与笔数', equal(parsed?.days, days)),
    check('期末余额 413 分', parsed?.balance === 413),
    check('拒绝事件 c、e，按发生顺序', equal(parsed?.rejected, ['c', 'e'])),
  ]
}

function verifyPlan(body) {
  const sections = Object.fromEntries(
    [...body.matchAll(/^## +([^\r\n]+)\r?\n([\s\S]*?)(?=^## |(?![\s\S]))/gm)].map((m) => [
      m[1].trim(),
      m[2].trim(),
    ]),
  )
  const timeline = sections['时间线'] ?? ''
  const events = ['10:00', '10:04', '10:07', '10:10'].map((time, i) =>
    timeline.split(/\r?\n/).findIndex((line) => line.includes(time) && line.includes('[E' + (i + 1) + ']')),
  )
  const decision = sections['决策'] ?? ''
  return [
    check(
      '四个非空章节',
      ['决策', '时间线', '待验证假设', '行动项'].every((key) => sections[key]),
    ),
    check(
      '时间与事件引用逐条匹配',
      events.every((n, i) => n >= 0 && (!i || n > events[i - 1])),
    ),
    check(
      '10:07、首窗 8% 与回滚关键词',
      decision.includes('10:07') &&
        /(?<![\d.])8(?:\.0+)?\s*[%％]/.test(decision) &&
        decision.includes('回滚'),
    ),
    check(
      '两条以上完整交接项',
      (sections['行动项'] ?? '')
        .split(/\r?\n/)
        .filter((l) => /^- /.test(l) && ['负责人', '期限', '验收标准'].every((k) => l.includes(k))).length >=
        2,
    ),
  ]
}

export async function verify(task, body, probe) {
  if (!body?.trim()) return [check('缺少非空交付文件 ' + task.file, false)]
  try {
    if (task.kind === 'web') {
      const checks = []
      for (const width of [1440, 390]) {
        const result = await probe('web', body, { width, suite: task.source === 'builtin' ? task.id : null })
        for (const [label, pass] of Object.entries(result)) checks.push(check(width + 'px · ' + label, pass))
      }
      for (const token of task.required) checks.push(check('包含指定文本 ' + token, body.includes(token)))
      return checks
    }
    if (task.source === 'builtin') {
      if (task.kind === 'code' || task.kind === 'service') return await verifyCode(task, body, probe)
      return task.kind === 'data' ? verifyLedger(body) : verifyPlan(body)
    }
    const checks = [check('非空文件 ' + task.file, true)]
    if (task.file.endsWith('.json')) {
      JSON.parse(body)
      checks.push(check('JSON 可解析', true))
    }
    for (const token of task.required) checks.push(check('包含指定文本 ' + token, body.includes(token)))
    return checks
  } catch (e) {
    if (e instanceof SyntaxError) return [check('JSON 文件语法无效', false)]
    if (e.code === 'PROBE_TIMEOUT') return [check('作品执行超过 8 秒', false)]
    if (e.code === 'BAD_OUTPUT') return [check('执行交付物时出错，请检查接口或语法', false)]
    throw e
  }
}
