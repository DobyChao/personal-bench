# PersonalBench 数据结构与红线规范（Shared Schema）

本参考文档由 `skills/pb-*` 共享，定义本地工作区文件布局、课题与解决方案的 JSON 字段契约，以及不可逾越的真实性与隐私红线。

> 核心理念：**课题不锁死在某种单一形态**。同一课题下可自由混排单模型交付、不同技术路线解法与多模型协作链路；前端按每条交付实际填写的字段（`scores` / `pipeline` / `tradeoffs` / `artifacts`）自动组合呈现。

## 1. 本地工作区目录布局

默认路径：`../personal-bench-content/local-workspace/`（若环境变量 `CONTENT_DIR` 已设置，则为 `<CONTENT_DIR>/local-workspace/`）。

```text
<CONTENT_DIR>/local-workspace/
  topics/<topicId>.json                 # 课题定义（1 题 1 文件）
  releases/<topicId>-<trackId>.json     # 该题该档的交付作品、协作记录与评分
  artifacts/<topicId>/<runId>/...       # 作品实体文件（截图、多帧图、视频、静态网页目录）
  exported-public/content.json          # 白名单脱敏导出产物
```

- 启动 `pnpm run studio`（或 `pnpm run dev`）后，写入上述目录会自动触发浏览器热重载。
- `local-workspace/` 下的文件**默认不会进入** `pnpm run build` 公开构建产物。

## 2. 课题 JSON（`topics/<topicId>.json`）

| 字段 | 必填 | 类型 | 说明 |
| --- | --- | --- | --- |
| `id` | 是 | `string` | 仅字母/数字/`-`/`_`，长度 1–32（如 `L01`、`Q01`）；**严禁与公开内容仓 `data/topics.json` 重名** |
| `title` | 是 | `string` | 课题名称（建议 `<=12` 字） |
| `tagline` | 建议 | `string` | 课题海报一句话标语（建议 `<=16` 字） |
| `brief` | 建议 | `string` | 题库卡片的一句话摘要（建议 `<=40` 字） |
| `highlights` | 建议 | `{ label, detail? }[]` | 3 个核心看点卡片（每项 `label <=10` 字，`detail <=22` 字） |
| `quickSpec` | 可选 | `{ format?, duration?, deliverable? }` | 快题规格徽章（如 `单文件 index.html` / `<=15 min` / `1440px + 390px`） |
| `cover` | 建议 | `string` | 蓝图封面 SVG 路径，推荐写 `"<topicId>.cover.svg"`（规范见 [`cover-spec.md`](cover-spec.md)） |
| `subtitle` | 否 | `string` | 副标题说明 |
| `subject` | 是 | `string` | 呈现对象说明（如「模型 + Harness 组合」「多模型协作与工程解法」等自由文案） |
| `trackAxis` | 是 | `string` | 分档划分依据（如「交互预算」「难度档」「单档 S」） |
| `summary` | 是 | `string` | 完整题面背景与交付目标 |
| `coreGoals` | 是 | `string[]` | 核心交付目标清单 |
| `rankingRules` | 是 | `string[]` | 对照或评分说明（若不设百分制总分，直接写明重点对照维度） |
| `materials` | 是 | `{ name, usage, note? }[]` | 题目依赖的前置材料清单 |
| `selfEvalSteps` | 是 | `{ title, detail }[]` | 访客可照做的复现步骤（建议 3–4 步） |
| `sharedP0` | 建议 | `string[]` | 通用一票否决门槛（P0） |
| `sharedP1` | 否 | `string[]` | 重要扣分项（P1） |
| `doNot` | 是 | `string[]` | 明确禁止事项 |
| `sharedDimensions` | 可选 | `{ id, label, max, rule, subItems? }[]` | 可选 100 分公开评分维度（填写时各 `max` 之和应为 `100`；不需要打分时可省略） |
| `displayOnlyMetrics` | 是 | `string[]` | 仅展示不进总分的观测项（如耗时、花费、轮次） |
| `protocol` | 是 | `string[]` | 公平性与记录口径 |
| `briefBlocks` | 否 | `BriefBlock[]` | 可选题面积木：`callout` / `media-pair` / `timeline-beats` |
| `tracks` | 是 | `TopicTrack[]` | 至少 1 个分档，每档必填 `id`、`label`、`description`；`prompt` 仅在展示型课题可省略（见下） |

**展示型课题**（2026-11-30 起）：分档**不带 `prompt`** 的课题是「解决方案呈现」型——只陈述问题、呈现解决方案，不向受试发放提示词，也不设门槛与百分制评分。约定：
- 要么所有分档都不带 `prompt`，要么都带，不能混着来（校验器按此报错）；展示型课题建议只留 1 个分档，且不要再写 `sharedP0` / `sharedDimensions`（带了会提醒）。
- 没有方案时如实写「暂无解决方案」，站点会显示这个空态；不要编造方案或用占位内容顶替。
- `pb kit` / `pb run` 对展示型课题直接拒绝——没有提示词，代跑无从谈起。往里加方案用 `pb-add-run`（附 `approach` / `tradeoffs`），复盘用 `pb-judge-run`。

## 3. 结果发布 JSON（`releases/<topicId>-<trackId>.json`）

| 字段 | 必填 | 类型 | 说明 |
| --- | --- | --- | --- |
| `id` | 是 | `string` | 发布记录 ID，如 `l01-s-20261126` |
| `topicId` | 是 | `string` | 对应课题 ID |
| `trackId` | 是 | `string` | 对应分档 ID（必须在课题 `tracks` 内） |
| `status` | 是 | `'draft' \| 'published'` | 本地新录默认 `'draft'` |
| `date` | 是 | `string` | `YYYY-MM-DD` |
| `title` | 是 | `string` | 本次记录标题 |
| `shortConclusion` | 是 | `string` | 首屏 1–2 句结论摘要 |
| `primarySetId` | 是 | `string \| null` | 主评分集 ID；**未由用户拍板前或无评分体系时必须为 `null`** |
| `rawProcessPublic` | 是 | `boolean` | 原始过程记录是否公开 |
| `scoringSets` | 是 | `ScoringSet[]` | 独立评分体系列表；协作/多种解法课题不打分时写 `[]` |
| `runs` | 是 | `EvalRun[]` | 至少 1 条交付成果 |

### `EvalRun` 核心字段

- 身份与元数据（**A08 红线：未知一律写 `null`，严禁猜测或填 `"未知"` / `"N/A"`**）：
  - `id`（唯一标识，如 `run-alpha`）、`combo`（显示名称）
  - `model`: `string | null`、`harness`: `string | null`、`reasoningTier`: `string | null`、`runEnvironment`: `string | null`
- 状态与门槛（**A12 红线**）：
  - `p0`: `'PASS' | 'FAIL' | null`
  - `statusReason`: `string | null`（凡 `p0 === 'FAIL'` 或总分为 `0` 时必填一句真实原因）
  - `p0FailedItems`: `string[]`、`failureTags`: `string[]`
- 观测项 `displayOnly`（缺失一律写 `null`）：
  - `{ costUsd: number | string | null, timeImpl: string | null, userRounds: number | null, agentTurns?: number | null, askedUser: boolean | null, note?: string }`
  - `userRounds` 是**用户发出的消息条数**，harness 内部的工具循环不计入；CLI 返回的 `num_turns` 是内部循环数，应记在 `agentTurns`，不要写进 `userRounds`。
- **多模型协作 / 多种解法专用扩展字段**（均为可选）：
  - `approach`: `string`（解法或编排短标签，如「三角色串行接力」「DOM 虚拟滚动」）
  - `approachSummary`: `string`（一句话核心思路）
  - `pipeline`: `{ role: string, actor: string, handoff?: string }[]`（协作链路步骤）
  - `tradeoffs`: `{ pros?: string[], cons?: string[], bestFor?: string }`（优缺点与最适合场景）
- 作品列表 `artifacts[]`（支持 6 种类型）：
  - `image`: `{ type: 'image', label, src, caption?, hasSampleData?, footnote? }`
  - `image-sequence`: `{ type: 'image-sequence', label, frames: [{ src, label, beat?, caption? }] }`
  - `video`: `{ type: 'video', label, src, poster?, caption?, timestamps?: [{ at, label }] }`
  - `code-log`: `{ type: 'code-log', label, command?, output?, metrics?: [{ label, value, unit? }] }`
  - `live-preview`: `{ type: 'live-preview', label, src, poster?, viewports?: ['desktop', 'mobile'], caption? }`
  - `link`: `{ type: 'link', label, src }`
  - **本地文件引用路径**：将文件放到 `<CONTENT_DIR>/local-workspace/artifacts/<topicId>/<runId>/<file>` 后，`src` 写 `/local-artifacts/<topicId>/<runId>/<file>`（若为多文件静态网页目录，指向 `/local-artifacts/<topicId>/<runId>/index.html`）。
- 独立评分 `scores[]`：
  - `{ setId, total, rankInSet?, headline?, impression?, dimensions: [{ id, label, max, score, comment?, items? }] }`
  - **隐藏评语保护**：若某条评语仅评委内部可见，使用 `{ "text": "...", "withheld": true }` 对象格式；本地服务与公开构建都会自动剥离 `withheld: true` 的内容。

## 4. 五条不可逾越的红线

1. **A03 不求均值**：多套评委（`scoringSets`）永远独立展示，绝不把多个评委分数自动平均。
2. **A08 未知写 `null`**：未记录的模型、推理档、环境、花费一律写 `null`，前端统一显示「未记录」。
3. **A11 不以 0 分顶替缺题/未出结果**：尚无分数时省略 `scores` 条目或保持空数组，严禁填 `0`。
4. **A12 0 分与 P0 失败必附原因**：凡 `total === 0` 或 `p0 === 'FAIL'` 必须附一句真实原因。
5. **隐私与白名单隔离**：严禁编造真实模型成绩；公开导出前必须执行 `node scripts/pb-validate.mjs --check-export <file>`；合并与公开发布须经用户明确确认。
