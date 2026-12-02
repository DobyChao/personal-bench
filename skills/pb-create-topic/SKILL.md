---
name: pb-create-topic
description: Turn 1-2 sentences from the user into an attractive, visually complete PersonalBench topic JSON + custom blueprint cover.svg (with tagline, 3 highlights, quickSpec, P0 gates, and prompt) in local-workspace/topics/, validate it, and optionally screenshot-verify it. Use when the user asks to create, add, or draft a new benchmark topic or quick task.
---

# PersonalBench · 一句话出好看的题（`pb-create-topic`）

把用户的一两句话，直接转化成**首屏好看、自带蓝图线稿封面、可直接跑多模型**的课题档案。

> 核心原则：**少问多做 + 字数上限 + 自带封面**。新题绝不能变成 90% 纯文字的说明文档。

## 开始前必读

1. 封面规范与范例：[`../_shared/cover-spec.md`](../_shared/cover-spec.md) 与 [`../_shared/covers/`](../_shared/covers/)
2. 共享 Schema：[`../_shared/schema.md`](../_shared/schema.md)
3. 确定内容仓目录：优先 `CONTENT_DIR`，否则 `../personal-bench-content`。
4. 扫描已有题号：`<CONTENT_DIR>/data/topics.json` 与 `<CONTENT_DIR>/local-workspace/topics/*.json`，严禁重名。

## 执行步骤

### 1. 判断直接出题还是简短确认（默认不问直接出）

- **只要用户给了明确主题**（如「出一道快题：像素风天气卡片」或「评测 CLI 日志解析器」），**不要反问 3 个问题**，直接选用最合理的默认配置起草落盘！
- 本地新题编号默认按序分配：快题用 `Q01` / `Q02`…，常规本地题用 `L01` / `L02`…；默认单档 `S` 档。
- 仅当用户的描述完全没说考什么交付物时，才用 1 个简短问题确认。

### 2. 套用模板 + 严守字数上限（防文字墙）

- **快题（前端/可视化/小工具，推荐）**：基于 [`../_shared/templates/topic-quick-html.json`](../_shared/templates/topic-quick-html.json)，要求受试方在当前工作目录交付自包含的 **`index.html`**（无需复杂编译，方便多模型代跑与自动截图试玩）。
- **重工程/协作/多解法课题**：参考 `topic-benchmark.json` / `topic-collaboration.json` / `topic-solutions.json`。

**必须遵守的简洁字数上限**：
- `title`：≤ 12 个汉字
- `tagline`：≤ 16 个汉字（展示在课题海报首屏）
- `brief`：≤ 40 个汉字（展示在题库卡片，不要再填重复的 `subtitle`）
- `highlights`：固定 **3 项**，每项 `label` ≤ 10 字、`detail` ≤ 22 字
- `tracks[0].prompt`：完整、自包含、可直接投喂给任意 Agent 执行（**绝对不要把 100 分评分权重细节泄露给受试方**，除非题面本就公开要求）

### 3. 必做：绘制专属蓝图封面 `<id>.cover.svg`

按 [`../_shared/cover-spec.md`](../_shared/cover-spec.md) 为该课题手写一份定制矢量线稿 SVG，存为 `<CONTENT_DIR>/local-workspace/topics/<id>.cover.svg`，并在课题 JSON 中写入 `"cover": "<id>.cover.svg"`：
- `viewBox="0 0 360 240"`
- 仅使用安全标签与 `cover-s` / `cover-d` / `cover-a` / `cover-hl` / `cover-fill-a` / `cover-ta` / `cover-field` 类名（配 `pathLength="1000"`）
- 避开左上角大题号区域（`x < 145, y < 76`）和左下角分档轴字样
- 画出这道题最抓人的 **1 个视觉隐喻 + 1 个点睛等宽标签**

### 4. 落盘、校验并生成运行包

1. 写入：
   - `<CONTENT_DIR>/local-workspace/topics/<id>.json`
   - `<CONTENT_DIR>/local-workspace/topics/<id>.cover.svg`
2. 在网站仓根目录依次执行：
   ```bash
   node scripts/pb-validate.mjs --file <CONTENT_DIR>/local-workspace/topics/<id>.json
   node scripts/pb.mjs kit <id> S
   ```
   修复所有 `[ERROR]` 与封面 `[WARN]`。
3. 若当前环境有浏览器工具且本地站已启动，可打开 `#/topics/<id>` 与 `#/topics` 目检蓝图封面与海报首屏是否无文字堆砌。

## 完成后汇报

简洁告知：
- 已生成课题 `<id>「<title>」`、蓝图封面路径与隔离运行包路径；
- 校验脚本通过结果；
- 下一步提示：在 `pnpm run studio` 刷新即可看到带封面的海报题页；接着直接说「用几个组合跑一下 `<id>`」即可自动代跑并收录作品。
