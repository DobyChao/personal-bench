---
name: pb-add-run
description: Record a new PersonalBench delivery run (model+harness benchmark run, multi-model collaboration pipeline, or engineering solution) and stage its artifacts (screenshots, videos, code logs, or static live-preview web apps) into local-workspace/releases/ and local-workspace/artifacts/. Use when the user wants to add results, works, demos, or artifacts to an existing topic.
---

# PersonalBench · 录入作品与交付结果（`pb-add-run`）

将一次真实的模型交付、多模型协作成果或工程解法整理进本地工作区，自动托管作品文件，让前端展厅、拉帘对比与交互试玩开箱即用。

## 开始前必读

1. 阅读共享规范：[`../_shared/schema.md`](../_shared/schema.md)
2. 定位内容仓目录：优先 `CONTENT_DIR`，否则 `../personal-bench-content`。
3. 先读取目标课题文件（`<CONTENT_DIR>/local-workspace/topics/<topicId>.json` 或 `data/topics.json`），确认 `topic.kind` 与合法 `trackId`。

## 执行步骤

### 1. 收集并核对事实（严守 A08 与 A12 红线）

向用户确认或从现场目录读取以下信息——**凡用户未提供且无法从日志核实的信息，一律写 `null`，严禁猜测或编造**：
- `id`（稳定短标识，如 `run-alpha`、`relay-3step`、`solution-canvas`）与显示名 `combo`
- 参与者元数据：`model`、`harness`、`reasoningTier`、`runEnvironment`（未知全写 `null`）
- 观测项 `displayOnly`：`timeImpl`、`costUsd`、`userRounds`、`askedUser`（未知全写 `null`）
- 门槛状态：`p0`（`'PASS' | 'FAIL' | null`）；若为 `'FAIL'`，**必须**填写 `statusReason` 或 `p0FailedItems`（A12 红线）
- **按课题形态补齐专属结构**：
  - `collaboration`（多模型协作）：整理 `pipeline[]`（每步的 `role`、`actor`、`handoff` 交接产物）及 `approach` / `approachSummary` / `tradeoffs`
  - `solutions`（多种解法）：整理 `approach`、`approachSummary` 及 `tradeoffs`（`pros[]` / `cons[]` / `bestFor`）

### 2. 托管作品实体文件（`local-workspace/artifacts/`）

将用户提供的作品文件复制到 `<CONTENT_DIR>/local-workspace/artifacts/<topicId>/<runId>/`，并按类型写入 `run.artifacts[]`：
- **单张截图**：`type: "image"`，`src: "/local-artifacts/<topicId>/<runId>/<filename>"`
- **多帧关键节拍图**：`type: "image-sequence"`，`frames: [{ src, label, beat?, caption? }]`
- **视频录屏**：`type: "video"`，`src: "/local-artifacts/<topicId>/<runId>/<video>.mp4"`（本地服务已支持 Range 拖拽）
- **可交互静态网页（推荐用于前端/可视化作品）**：把构建产物或单文件 HTML 放进 `<CONTENT_DIR>/local-workspace/artifacts/<topicId>/<runId>/`，写入：
  ```json
  {
    "type": "live-preview",
    "label": "交互成品预览",
    "src": "/local-artifacts/<topicId>/<runId>/index.html",
    "viewports": ["desktop", "mobile"]
  }
  ```
- **命令行输出 / 指标**：`type: "code-log"`（含 `command`、`output`、`metrics[]`）

> 若截图或网页内展示的是虚构示例数据，务必标注 `hasSampleData: true` 与 `footnote`。

### 3. 写入或追加到 Release 文件

目标路径：`<CONTENT_DIR>/local-workspace/releases/<topicId>-<trackId>.json`

- 若文件尚不存在，按课题形态参考模板创建：
  - [`../_shared/templates/release-benchmark.json`](../_shared/templates/release-benchmark.json)
  - [`../_shared/templates/release-collaboration.json`](../_shared/templates/release-collaboration.json)
  - [`../_shared/templates/release-solutions.json`](../_shared/templates/release-solutions.json)
- 若文件已存在，读取后在 `runs[]` 中**按 `id` 增量更新或追加**，不要误删其他已有 `runs` 或 `scoringSets`。
- **A11 红线**：本环节只录作品与交付事实；如果尚未进行评委打分，`scores` 保持空数组 `[]`，**绝不用 `0` 分占位**。

### 4. 自动校验

在网站仓根目录运行：
```bash
node scripts/pb-validate.mjs --file <CONTENT_DIR>/local-workspace/releases/<topicId>-<trackId>.json
```
修复所有 `[ERROR]` 直至校验通过。

## 完成后汇报

简洁列出：写入的 release 文件、托管的作品文件列表、哪些缺失元数据已按规范记为 `null`，以及校验结果。提示用户刷新 `pnpm run studio` 即可在展厅与工具箱对比中看到新作品。
