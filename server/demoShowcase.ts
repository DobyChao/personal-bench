/**
 * 本地工作台内置结构演示（仅 serve/studio 模式挂载，绝不进入公开构建 dist/ 或预览构建 dist-preview/）。
 * 用途：直观展示「多模型协作（collaboration）」与「多种解法（solutions）」两类非横评课题的展示形态。
 * 严守真实性红线：全部使用通用角色占位与虚构演示数据，不编造任何真实模型成绩或百分制分数。
 */

export function buildDemoShowcaseData(): {
  topics: Record<string, unknown>[];
  releases: Record<string, unknown>[];
} {
  const topics: Record<string, unknown>[] = [
    {
      id: 'DEMO-C01',
      kind: 'collaboration',
      isDemo: true,
      source: 'local',
      title: '多模型接力重构复杂前端侧栏',
      brief: '示例课题（多模型协作）：展示「三角色接力」「双 Agent 结对」与「单模型直出基线」在同一重构任务下的协作链路与成品差异。',
      subtitle: '结构演示 · 虚构流程示例（不含真实模型分数，仅本地工作台可见）',
      version: 'demo-v0.1',
      subject: '多模型 / 多 Agent 协作链路',
      trackAxis: '协作编排模式',
      summary:
        '面对既要改信息架构、又要兼顾动效与 390px 窄屏边界的复杂界面重构，单个模型往往顾此失彼。本示例展示如何用不同角色编排（规划 / 编码 / 视觉审校 / 测试哨兵）完成同一课题，并与单模型直出对照。',
      coreGoals: [
        '把「谁规划、谁实现、谁审校、交接了什么产物」透明呈现，而非黑盒只看最终分数。',
        '保留「单模型直出」作为基线对照组，直观判断多模型协作是否真的带来可感知的品质提升。',
      ],
      rankingRules: [
        '本课题为多模型协作展示型示例，不强行排百分制名次，重点对比协作链路结构、返工次数与交互完成度。',
      ],
      materials: [
        { name: '现有侧栏组件与路由源码', usage: '各协作链路的统一改造起点', note: '虚构演示材料' },
        { name: '交互与窄屏边界清单', usage: '审校角色与测试角色的验收依据', note: '虚构演示材料' },
      ],
      selfEvalSteps: [
        { title: '先跑单模型基线', detail: '用同一初始需求跑一轮单模型直出，记录它的短板作为参照。' },
        { title: '拆分角色与交接契约', detail: '明确上游模型输出什么中间产物（如状态机、接口定义或审查清单）交给下游。' },
        { title: '留存各节点成品并对照', detail: '使用侧栏「工具箱 → 拉帘对比」或进入「协作剖析」查看链路差异。' },
      ],
      sharedP0: [
        '桌面端支持拖拽改宽、快捷键收起与二级菜单切换，无状态错乱。',
        '390px 手机端以抽屉形式打开，零横向溢出。',
      ],
      doNot: ['本示例仅展示协作课题结构，不得将虚构示例条目当成真实模型成绩引用。'],
      displayOnlyMetrics: ['总耗时', '协作交接轮次', '角色数量'],
      protocol: ['每条成果均须公开角色分工与交接产物，缺失耗时或花费字段标「未记录」。'],
      tracks: [
        {
          id: 'S',
          label: 'S · 编排对照',
          shortLabel: '编排对照',
          budget: '单课题多编排',
          description: '同一重构需求下，对比三角色接力、双 Agent 结对与单模型直出基线。',
          prompt:
            '请重构现有导航侧栏为「一级题库索引 ↔ 二级页内菜单」满幅钻取结构，支持拖拽调宽（200–380px）、Ctrl+B 折叠与 390px 抽屉适配，并记录各协作角色的交接产物。',
        },
      ],
    },
    {
      id: 'DEMO-S01',
      kind: 'solutions',
      isDemo: true,
      source: 'local',
      title: '十万级日志时间线：三种工程解法',
      brief: '示例课题（多种解法）：不排谁第一，而是并列呈现 DOM 虚拟滚动、Canvas 自绘与客户端 WASM 聚合三种技术路线的取舍与交互原型。',
      subtitle: '结构演示 · 一题多解档案（不含真实模型分数，仅本地工作台可见）',
      version: 'demo-v0.1',
      subject: '同一问题的多种工程解法',
      trackAxis: '技术路线对比',
      summary:
        '很多个人课题的核心价值不在“哪个模型分更高”，而在于“这个问题到底有几种靠谱解法、各自踩什么坑”。本示例收录同一前端性能难题下的三种架构方案，支持直接试玩交互原型并查看优缺点取舍。',
      coreGoals: [
        '用同一样本数据呈现不同技术栈/算法路线的交互体感差异。',
        '把「优点、短板、最适合场景」结构化呈现，帮读者快速选型。',
      ],
      rankingRules: [
        '本课题为「多种解法」归档，不设百分制总分与冠军，按适用场景与工程取舍对照阅读。',
      ],
      materials: [
        { name: '100k-events.jsonl（模拟样本）', usage: '三种解法的统一压力测试数据集', note: '虚构演示材料' },
      ],
      selfEvalSteps: [
        { title: '锁定共同约束', detail: '先写明数据量级、浏览器内存上限与必须支持的检索交互。' },
        { title: '刻意指定不同技术路线', detail: '分别引导 AI 用不同架构实现（而非让多个模型都写同一种套路）。' },
        { title: '整理取舍对照表', detail: '记录每种方案在首屏速度、扩展性与代码维护成本上的真实取舍。' },
      ],
      sharedP0: [
        '支持关键词筛选与时间区间缩放，交互不卡死主线程。',
        '清晰交代自身方案的边界与局限。',
      ],
      doNot: ['不把“适用场景不同”的工程方案强行压成单一分数排名。'],
      displayOnlyMetrics: ['方案实现耗时', '交互帧率观感', '代码复杂度'],
      protocol: ['每种解法单独建档，附可试玩原型与明确优缺点；未测量指标标「未记录」。'],
      tracks: [
        {
          id: 'S',
          label: 'S · 路线图谱',
          shortLabel: '路线图谱',
          budget: '三种不同技术路线',
          description: '同一 10 万条日志浏览需求，分别采用 DOM 虚拟滚动、Canvas 2D 与 WASM 聚合实现。',
          prompt:
            '请基于 10 万条结构化事件日志实现可筛选、可缩放的纯前端日志时间线，明确你采用的技术路线，并说明其性能边界与适用场景。',
        },
      ],
    },
  ];

  const releases: Record<string, unknown>[] = [
    {
      id: 'demo-c01-showcase',
      topicId: 'DEMO-C01',
      trackId: 'S',
      status: 'draft',
      date: '2026-11-26',
      title: '多模型协作链路结构示例（虚构演示）',
      shortConclusion:
        '本组为结构演示：三角色接力通过独立「视觉审校」节点消除了窄屏溢出与焦点丢失；双 Agent 结对速度更快；单模型直出作为基线保留对照。',
      primarySetId: null,
      rawProcessPublic: true,
      scoringSets: [],
      runs: [
        {
          id: 'demo-c01-relay',
          combo: '三角色接力 · 规划 → 编码 → 视觉审校',
          harness: '多阶段编排 (示例)',
          model: '规划模型 + 编码 Agent + 视觉审查 (示例)',
          reasoningTier: null,
          runEnvironment: '本地工作台演示沙箱',
          p0: 'PASS',
          statusReason: null,
          p0FailedItems: [],
          failureTags: [],
          approach: '三角色串行接力',
          approachSummary: '先由规划角色定死状态机与宽度约束，再交给编码 Agent 实现，最后由视觉审查角色做 390px 与对比度查漏。',
          pipeline: [
            { role: '1. 架构拆解', actor: '规划模型 (示例)', handoff: '产出状态流转图、宽度边界与组件拆分契约' },
            { role: '2. 核心实现', actor: '编码 Agent (示例)', handoff: '按契约完成钻取动画、拖拽手柄与路由联动' },
            { role: '3. 视觉与窄屏审校', actor: '视觉审查模型 (示例)', handoff: '发现 2 处 390px 折行与对比度不足并补丁修复' },
          ],
          tradeoffs: {
            pros: ['边界问题（窄屏溢出、键盘可达性）在交付前就被审查节点拦住', '每个阶段职责清晰，出问题容易定位到具体交接产物'],
            cons: ['端到端总耗时高于单模型直出', '需要提前写清上游交给下游的契约格式'],
            bestFor: '界面细节要求高、同时涉及状态联动与响应式适配的复杂前端任务',
          },
          displayOnly: {
            costUsd: null,
            timeImpl: '示例 · 约 14 min（3 阶段）',
            userRounds: 1,
            askedUser: false,
          },
          rawProcessPublic: true,
          artifacts: [
            {
              type: 'live-preview',
              label: '三角色接力成品（可交互试玩）',
              src: '/live-demo/demo-c01-relay.html',
              viewports: ['desktop', 'mobile'],
              caption: '虚构交互示例：已通过视觉审校补丁，支持拖拽调宽、钻取切换与窄屏抽屉。',
            },
          ],
          scores: [],
        },
        {
          id: 'demo-c01-pair',
          combo: '双 Agent 结对 · 主程 + 测试哨兵',
          harness: '双角色并行 (示例)',
          model: '主程 Agent + 测试校验 Agent (示例)',
          reasoningTier: null,
          runEnvironment: '本地工作台演示沙箱',
          p0: 'PASS',
          statusReason: null,
          p0FailedItems: [],
          failureTags: [],
          approach: '主程 + 测试双角色闭环',
          approachSummary: '主程 Agent 负责快速编码，测试哨兵同步编写交互断言并自动打回修复，兼顾速度与回归稳定性。',
          pipeline: [
            { role: '1. 快速实现', actor: '主程 Agent (示例)', handoff: '完成侧栏核心交互与快捷键绑定' },
            { role: '2. 断言回归', actor: '测试哨兵 Agent (示例)', handoff: '执行状态切换与边界宽度用例，反馈 1 处状态重置 bug' },
          ],
          tradeoffs: {
            pros: ['交互逻辑与状态机稳定性强，自动化闭环快', '编排成本低，只需维护 2 个角色'],
            cons: ['偏功能正确性，对排版节奏与视觉微调敏感度弱于独立视觉审校'],
            bestFor: '逻辑状态复杂、需要防回归的工程交互组件',
          },
          displayOnly: {
            costUsd: null,
            timeImpl: '示例 · 约 9 min（2 阶段）',
            userRounds: 1,
            askedUser: false,
          },
          rawProcessPublic: true,
          artifacts: [
            {
              type: 'live-preview',
              label: '双 Agent 结对成品（可交互试玩）',
              src: '/live-demo/demo-c01-pair.html',
              viewports: ['desktop', 'mobile'],
              caption: '虚构交互示例：状态切换稳健，附带内置交互断言检查面板。',
            },
          ],
          scores: [],
        },
        {
          id: 'demo-c01-single',
          combo: '单模型独立直出（基线对照）',
          harness: '单 Agent 直出 (示例)',
          model: '单一通用模型 (示例)',
          reasoningTier: null,
          runEnvironment: '本地工作台演示沙箱',
          p0: 'PASS',
          statusReason: null,
          p0FailedItems: [],
          failureTags: [],
          approach: '单模型零编排基线',
          approachSummary: '不做角色拆分，直接投喂完整需求一次生成，用于衡量多模型协作是否真的值得引入额外复杂度。',
          pipeline: [
            { role: '1. 全流程直出', actor: '单一通用模型 (示例)', handoff: '一次性输出样式与脚本，无独立二审节点' },
          ],
          tradeoffs: {
            pros: ['启动最快、零编排心智负担', '上下文集中，不会出现跨角色理解偏差'],
            cons: ['容易在长改动后遗漏边缘细节（如双击重置或收起后的顶栏衔接）'],
            bestFor: '快速验证思路、一次性草图或边界简单的中小需求',
          },
          displayOnly: {
            costUsd: null,
            timeImpl: '示例 · 约 5 min（1 阶段）',
            userRounds: 1,
            askedUser: false,
          },
          rawProcessPublic: true,
          artifacts: [
            {
              type: 'live-preview',
              label: '单模型基线成品（可交互试玩）',
              src: '/live-demo/demo-c01-single.html',
              viewports: ['desktop', 'mobile'],
              caption: '虚构交互示例：核心功能可用，但细节打磨与窄屏衔接较朴素。',
            },
          ],
          scores: [],
        },
      ],
    },
    {
      id: 'demo-s01-showcase',
      topicId: 'DEMO-S01',
      trackId: 'S',
      status: 'draft',
      date: '2026-11-26',
      title: '一题多解技术路线示例（虚构演示）',
      shortConclusion:
        '三种解法没有绝对高下：DOM 虚拟滚动最容易支持富文本选中与无障碍；Canvas 2D 在连续缩放高密度时间轴时最丝滑；WASM 聚合最适合临时写复杂过滤统计。',
      primarySetId: null,
      rawProcessPublic: true,
      scoringSets: [],
      runs: [
        {
          id: 'demo-s01-dom',
          combo: '方案 A · DOM 虚拟滚动窗口',
          harness: '技术路线 A (示例)',
          model: 'React + 定高/动态虚拟列表',
          reasoningTier: null,
          runEnvironment: '浏览器原生 DOM',
          p0: 'PASS',
          statusReason: null,
          p0FailedItems: [],
          failureTags: [],
          approach: 'DOM 虚拟滚动',
          approachSummary: '仅渲染可视区域内约 24 行真实 DOM 节点，借助绝对定位占位模拟 10 万行滚动高度。',
          tradeoffs: {
            pros: ['原生支持文本复制、Cmd+F、屏幕阅读器与 CSS 主题变量', '代码量最小，前端团队零学习门槛'],
            cons: ['极速拖动滚动条时可能出现短暂白帧', '难以在同一画布做复杂连线或热力图缩放'],
            bestFor: '以逐行阅读、复制字段、常规筛选为主的日常日志排障工具',
          },
          displayOnly: {
            costUsd: null,
            timeImpl: '示例 · 实现复杂度低',
            userRounds: null,
            askedUser: null,
          },
          rawProcessPublic: true,
          artifacts: [
            {
              type: 'live-preview',
              label: '方案 A · 虚拟列表交互演示',
              src: '/live-demo/demo-s01-dom.html',
              viewports: ['desktop', 'mobile'],
              caption: '虚构交互示例：模拟 100,000 条日志的虚拟窗口渲染与级别筛选。',
            },
          ],
          scores: [],
        },
        {
          id: 'demo-s01-canvas',
          combo: '方案 B · Canvas 2D 时间轴引擎',
          harness: '技术路线 B (示例)',
          model: 'Canvas 2D + 视口 LOD 抽样',
          reasoningTier: null,
          runEnvironment: '浏览器 Canvas 2D',
          p0: 'PASS',
          statusReason: null,
          p0FailedItems: [],
          failureTags: [],
          approach: 'Canvas 自绘缩放',
          approachSummary: '在单一 Canvas 上按当前缩放比例动态合并毫秒级事件桶，滚轮缩放与平移稳定 60fps。',
          tradeoffs: {
            pros: ['缩放平移极其顺滑，一眼看清异常尖峰与时间分布', '天然适合叠加火焰图、延迟分布与事件连线'],
            cons: ['文字选中、无障碍与窄屏折行都需要手写命中检测', '维护成本明显高于 DOM 方案'],
            bestFor: '性能剖析、时序异常定位、需要毫秒↔小时连续无级缩放的监控面板',
          },
          displayOnly: {
            costUsd: null,
            timeImpl: '示例 · 实现复杂度高',
            userRounds: null,
            askedUser: null,
          },
          rawProcessPublic: true,
          artifacts: [
            {
              type: 'live-preview',
              label: '方案 B · Canvas 缩放时间轴演示',
              src: '/live-demo/demo-s01-canvas.html',
              viewports: ['desktop', 'mobile'],
              caption: '虚构交互示例：支持拖动缩放倍率实时重绘事件密度脉冲。',
            },
          ],
          scores: [],
        },
        {
          id: 'demo-s01-wasm',
          combo: '方案 C · 浏览器内 SQL 聚合',
          harness: '技术路线 C (示例)',
          model: '客户端列式索引 / WASM 查询思路',
          reasoningTier: null,
          runEnvironment: '纯前端 Worker + 索引表',
          p0: 'PASS',
          statusReason: null,
          p0FailedItems: [],
          failureTags: [],
          approach: '前端聚合查询引擎',
          approachSummary: '把 10 万条日志转为列式索引后在前端做按服务/错误码分组聚合，先看统计分布再下钻明细。',
          tradeoffs: {
            pros: ['支持多维 GROUP BY、P95 延迟统计与复杂组合过滤', '数据留在本地浏览器，无需上传敏感日志到后端'],
            cons: ['首次加载与建索引有冷启动开销（约 1–3 秒）', '对简单「打开就看几行报错」的场景显得偏重'],
            bestFor: '离线数据分析、多维聚合统计、隐私日志本地深度排查',
          },
          displayOnly: {
            costUsd: null,
            timeImpl: '示例 · 实现复杂度中',
            userRounds: null,
            askedUser: null,
          },
          rawProcessPublic: true,
          artifacts: [
            {
              type: 'live-preview',
              label: '方案 C · 前端分组聚合演示',
              src: '/live-demo/demo-s01-wasm.html',
              viewports: ['desktop', 'mobile'],
              caption: '虚构交互示例：支持切换分组维度（服务 / 级别 / 状态码）即时统计分布。',
            },
          ],
          scores: [],
        },
      ],
    },
  ];

  return { topics, releases };
}
