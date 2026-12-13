// Editorial notes are kept apart from the exact task prompt that goes to a runner.
// They are only attached to the bundled suite, never inferred from an external topic ID.
const guides = {
  PB01: {
    materials: [
      {
        name: '公园路线表',
        usage: '题面给出了三条路线的名称、里程和累计爬升。以这三组数据核对每次切换后的详情。',
      },
      {
        name: '路线选择器',
        usage: '用 data-route 定位按钮，用 #detail 读取当前路线。选中状态由 aria-pressed 表示。',
      },
    ],
    protocol: ['在 1440 × 850 和 390 × 850 两种视口中分别从初始状态开始。'],
    selfEvalSteps: [
      { title: '检查起点', detail: '离线打开页面，不做任何操作。确认松谷已选中，详情显示 4.2 km 和 180 m。' },
      {
        title: '走完三条路线',
        detail: '依次切到雪峰、云脊，再回到松谷。每次对照路线表，确认只有一个按钮处于选中状态。',
      },
      {
        title: '改用键盘',
        detail: '按 Tab 逐个聚焦按钮，再用空格或回车切换。缩到窄屏后重试，查看详情和插画是否挡住控件。',
      },
    ],
    doNot: ['页面应能独立运行，字体、图片与脚本均不能依赖在线资源。'],
    observations: [
      '只看图和路线详情，能判断哪条路爬升最大吗？地图上的标注与当前选择是否一致？',
      '连切两次后，能否一眼找到路线名和对应的里程？选中反馈是否及时？',
      '焦点是否清晰可见？单手浏览窄屏时，能否同时找到选择器和当前路线？',
    ],
  },
  PB02: {
    materials: [
      { name: '三张专辑', usage: '题面列出唱片名、艺人与年份。两张作品同属 Mori，可用来检查搜索后的排序。' },
      {
        name: '目录控件',
        usage: '通过 #search、#order 和 #reset 操作目录。以可见卡片上的 data-album 核对结果顺序。',
      },
    ],
    protocol: ['在 1440 × 850 和 390 × 850 下分别重复完整操作。每轮从新页面开始，轮内保留搜索与排序状态。'],
    selfEvalSteps: [
      { title: '按年份浏览', detail: '确认初始顺序为 Tide、Drift、Ember，逐张比对年份、艺人和封面。' },
      {
        title: '在结果中重排',
        detail:
          '输入两端带空格的「 mORi 」，再改为升序。应只留下 Drift、Tide。改搜「mbE」，确认可以通过标题片段找到 Ember。',
      },
      {
        title: '从空目录恢复',
        detail: '搜索「unlisted」。确认卡片全部消失并出现提示，点击重置后核对输入框、排序方向与三张唱片。',
      },
    ],
    doNot: ['封面须为原创，页面离线可用，所有资源随单文件交付。'],
    observations: [
      '遮住标题后，能否根据构图、文字和颜色区分三张唱片？',
      '从搜索转到排序时，结果和控件是否始终同步？缩到窄屏后操作顺序是否自然？',
      '无结果时能否看出原因并找到重置入口？恢复后是否还残留无结果提示？',
    ],
  },
  PB03: {
    materials: [
      {
        name: '有向路网',
        usage: '每条边依次记录起点、终点和耗时。封闭节点单独传入，边的方向只按题面给出的顺序解释。',
      },
      {
        name: '等时示例',
        usage: 'A → D 用时 4 分钟，A → B 用时 1 分钟，B → D 用时 3 分钟。用这三条边检查同价路径的选择。',
      },
    ],
    protocol: [
      '在标准浏览器 JavaScript 环境中调用 route。内置验收会将 7 组边界用例和 48 组固定种子路网与独立穷举结果比对。',
    ],
    selfEvalSteps: [
      {
        title: '先看同价路径',
        detail: '用上面的等时示例从 A 前往 D。确认用时为 4 分钟，按完整路径的字典序选出 A → B → D。',
      },
      {
        title: '改变封路条件',
        detail: '封闭 B 后应改走直达边。再封闭终点，应返回 null。对同一起终点分别测试开放和封闭两种情况。',
      },
      {
        title: '排查副作用',
        detail: '在调用前保存边列表与封路列表的副本。复用同一批输入再次调用，对照两次结果和输入内容。',
      },
    ],
    doNot: ['不得修改输入或依赖外部模块。交付脚本直接定义函数，无需导入、导出。'],
    observations: [
      '相同起终点与封路同时出现时先处理哪个条件？平行边和自环是否改变答案？',
      '查看优先队列、遍历和路径复制的开销。路网变密后，耗时与内存主要花在哪里？',
      '更新最优路径的规则是否明确？从代码能否核实它比较的是完整路径？',
    ],
  },
  PB04: {
    materials: [
      {
        name: '预订样例',
        usage:
          '给 A 室提交一条 id 为 a、start 为 60、end 为 120 的记录。时间单位为分钟，结束时刻可供下一人使用。',
      },
      {
        name: '请求与响应',
        usage: '构造标准 Request 调用 handle，检查返回值是否为 Response。通过 GET /book 核实实际写入的记录。',
      },
    ],
    protocol: ['一轮测试在同一实例内按顺序发出请求。每次重新测试都从空的预订簿开始。'],
    selfEvalSteps: [
      {
        title: '核对重复提交',
        detail: '首次提交样例应返回 201，原样重放应返回 200。保留 id 并更改房间，应返回 409。',
      },
      {
        title: '检查时间边界',
        detail:
          '换用新 id。A 室从第 120 分钟开始可以预订，从第 119 分钟开始则与样例冲突。B 室同一时段应仍可预订。',
      },
      {
        title: '回读预订簿',
        detail:
          '提交损坏的 JSON 和起止相同的时段。两次都应返回 400。读取列表，核对合法记录的数量、字段与同刻排序。',
      },
    ],
    doNot: ['服务保持在单进程内存中，使用标准 Fetch API，无需监听端口。'],
    observations: [
      '状态码能否区分重放、冲突和无效输入？列表响应是否只保留规定的四个字段？',
      '自动验收按顺序调用。另行审阅并发提交时，检查冲突与写入之间是否可能插入第二次操作。',
      '坏请求是否会改动已有状态？如果替换存储实现，时间校验和路由逻辑能否复用？',
    ],
  },
  PB05: {
    materials: [
      {
        name: '原始事件流',
        usage:
          '提示词末尾有九笔流水，每笔包含事件 ID、UTC 时间、订单与整数分金额。保留原顺序，重复项也要保留。',
      },
      {
        name: '日结报告',
        usage: '对照 days、balance 和 rejected 三个字段。每天分别核实日期、净额及有效笔数。',
      },
    ],
    protocol: ['用独立的逐笔台账复核结果。处理退款时按订单追踪余额，按 UTC+8 归集有效事件。'],
    selfEvalSteps: [
      {
        title: '识别重复与退款',
        detail: '按输入顺序标记第一次出现的 ID，重复项跳过。检查每笔退款前对应订单的余额，记下拒绝原因。',
      },
      {
        title: '核对跨日边界',
        detail: '把 UTC 时间换算为 UTC+8。重点核实 15:59Z 与 16:00Z 两笔事件是否被分到相邻两天。',
      },
      {
        title: '交叉核算期末数',
        detail: '分别求和每日净额与各订单的期末余额，两者都应等于 balance。再核对拒绝清单的先后顺序。',
      },
    ],
    doNot: ['金额始终以整数分表示。交付文件只含题面规定的 JSON 字段，复核笔记另存。'],
    observations: [
      '能否将每天的笔数和净额逐项对应到有效事件？仅凭汇总报告无法确认计算过程，需另行复算。',
      '午夜两侧的事件是否落在正确日期？金额是否保持整数分，负净额是否保留符号？',
      '逐笔判断重复项、余额不足与恰好退尽的区别。拒绝清单中是否混入重复事件？',
    ],
  },
  PB06: {
    materials: [
      {
        name: '值班记录 [E1]–[E4]',
        usage: '四个时刻依次记录灰度比例、首窗请求与失败数、第二窗错误率、回滚后的全量指标。',
      },
      { name: '发布规则', usage: '连续两个窗口错误率都超过 5% 时回滚。区分满足条件的时刻与回滚后观测时刻。' },
    ],
    protocol: ['先通过章节和关键字段检查，再由评委逐条查证决策依据、因果表述与交接行动。'],
    selfEvalSteps: [
      {
        title: '复算触发条件',
        detail: '用首窗失败数除以新版请求量，再与第二窗一起逐个对照阈值。确认决策写明触发时间和处置动作。',
      },
      {
        title: '核对事件引用',
        detail: '按原顺序逐行对照事件编号、时刻和事实。确认新版、旧版和回滚后全量的统计口径没有混淆。',
      },
      {
        title: '模拟换班',
        detail: '请下一班同事只读行动项，检查能否逐条说清谁负责、何时完成、如何判定完成。',
      },
    ],
    doNot: ['未经证实的原因只能作为待验证假设。回滚后指标下降本身无法证明某个具体根因。'],
    observations: [
      '把决策中的每个数字和判断对应到原始证据。有没有把时间上的先后写成已经证明的因果？',
      '哪条观测结果能推翻假设？是否说明了要查的时间范围和指标？',
      '负责人、期限与验收标准是否足以让下一班独立执行？检查标准是否可测量。',
    ],
  },
}

const visible = (item) =>
  item &&
  typeof item === 'object' &&
  !Array.isArray(item) &&
  (!('withheld' in item) || item.withheld === false) &&
  item.private !== true &&
  item.public !== false &&
  item.published !== false &&
  item.draft !== true &&
  item.status !== 'draft'
const text = (value) => (typeof value === 'string' && value.trim() ? value.trim() : null)
const lines = (entries) => (Array.isArray(entries) ? entries.map(text).filter(Boolean) : [])
const objects = (entries) => (Array.isArray(entries) ? entries.filter(visible) : [])

function criterion(item) {
  const max = item.max
  return {
    label: text(item.label),
    max: Number.isFinite(max) && max >= 0 ? max : null,
    rule: text(item.rule),
  }
}

// Legacy media blocks can contain unpublished local paths. Only their text captions travel.
function projectBlock(block) {
  const title = text(block.title)
  if (block.type === 'callout' && text(block.body)) return { type: 'callout', title, body: text(block.body) }
  if (block.type === 'timeline-beats') {
    const beats = objects(block.beats)
      .map((b) => ({ at: text(b.at), label: text(b.label), note: text(b.note) }))
      .filter((b) => b.at && b.label)
    if (beats.length) return { type: 'timeline-beats', title, tolerance: text(block.tolerance), beats }
  }
  if (block.type === 'media-pair') {
    const items = objects(block.items)
      .map((i) => ({ label: text(i.label), caption: text(i.caption), note: text(i.note) }))
      .filter((i) => i.label && (i.caption || i.note))
    if (items.length) return { type: 'media-pair', title, items }
  }
  return null
}

export function publicGuide(guide) {
  const g = visible(guide) ? guide : {}
  return {
    description: text(g.description),
    budget: text(g.budget),
    promptNote: text(g.promptNote),
    automated: g.automated === true,
    coreGoals: lines(g.coreGoals),
    protocol: lines(g.protocol),
    doNot: lines(g.doNot),
    p1: lines(g.p1),
    rankingRules: lines(g.rankingRules),
    displayOnlyMetrics: lines(g.displayOnlyMetrics),
    materials: objects(g.materials)
      .map((m) => ({
        name: text(m.name),
        usage: text(m.usage),
        note: text(m.note),
      }))
      .filter((m) => m.name && m.usage),
    selfEvalSteps: objects(g.selfEvalSteps)
      .map((s) => ({
        title: text(s.title),
        detail: text(s.detail),
      }))
      .filter((s) => s.title && s.detail),
    dimensions: objects(g.dimensions)
      .map((d) => ({
        ...criterion(d),
        subItems: objects(d.subItems)
          .map(criterion)
          .filter((s) => s.label),
      }))
      .filter((d) => d.label),
    briefBlocks: objects(g.briefBlocks).map(projectBlock).filter(Boolean),
  }
}

export function guideFor(raw, track = {}, source) {
  if (!visible(raw) || !visible(track)) return publicGuide()
  const bundled = source === 'builtin' && Object.hasOwn(guides, raw.id) ? guides[raw.id] : null
  if (bundled)
    return publicGuide({
      ...bundled,
      automated: true,
      dimensions: lines(raw.rubric).map((label, i) => ({ label, rule: bundled.observations[i] })),
    })
  const scoped = objects(raw.briefBlocks).filter(
    (b) =>
      b.tracks === undefined ||
      (Array.isArray(b.tracks) && (!b.tracks.length || b.tracks.includes(track.id ?? 'S'))),
  )
  return publicGuide({
    description: track.description,
    budget: track.budget,
    promptNote: track.promptNote,
    coreGoals: raw.coreGoals,
    materials: raw.materials,
    selfEvalSteps: raw.selfEvalSteps,
    protocol: raw.protocol,
    doNot: raw.doNot,
    p1: track.p1 ?? raw.sharedP1,
    rankingRules: raw.rankingRules,
    displayOnlyMetrics: raw.displayOnlyMetrics,
    dimensions: track.dimensions ?? raw.sharedDimensions,
    briefBlocks: scoped,
  })
}
