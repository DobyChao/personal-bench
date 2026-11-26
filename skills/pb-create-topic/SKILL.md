---
name: pb-create-topic
description: Guide the user to create a new PersonalBench topic JSON (benchmark, multi-model collaboration, or multi-solution archive) in local-workspace/topics/ and validate it with scripts/pb-validate.mjs. Use when the user wants to add, design, or import a new PersonalBench topic/task.
---

# PersonalBench · 新建课题（`pb-create-topic`）

帮助用户把一段想法、参考图或现有工程需求，沉淀为符合 PersonalBench 规范的课题 JSON，落盘至本地工作区并自动通过确定性校验。

## 开始前必读

1. 阅读共享规范：[`../_shared/schema.md`](../_shared/schema.md)
2. 定位内容仓目录：优先读取环境变量 `CONTENT_DIR`，未设置时默认为网站仓同级的 `../personal-bench-content`。
3. 扫描已有题号：读取 `<CONTENT_DIR>/data/topics.json`（公开主课题）与 `<CONTENT_DIR>/local-workspace/topics/*.json`（本地课题），**严禁覆盖已有公开题号**。

## 执行步骤

### 1. 快速澄清（信息不全时，一次最多问 3 个关键问题）

如果用户描述已经足够明确则直接起草；否则用简短选择题/问答确认：
1. **课题形态（`kind`）**：
   - `benchmark`（模型横评）：同题同档比交付，需要 100 分公开评分维度与 P0 门槛；
   - `collaboration`（多模型协作）：呈现多角色分工接力链路并与单模型基线对照，不强行打百分制；
   - `solutions`（多种解法）：收录同一问题下的不同技术路线与取舍分析，不排谁第一。
2. **题号与分档（`id` / `tracks`）**：给出一个不冲突的建议编号（如 `L01`、`C01`、`S01`），默认先建单档 `S` 档，除非用户需要多档预算/难度轴。
3. **交付形态与验收底线（`sharedP0`）**：用户打算收集截图、视频、命令日志，还是可交互静态网页（`live-preview`）？哪些硬性底线不满足即判 `P0 FAIL`？

### 2. 套用模板生成课题 JSON

根据确定的形态参考对应模板：
- 横评：[`../_shared/templates/topic-benchmark.json`](../_shared/templates/topic-benchmark.json)
- 多模型协作：[`../_shared/templates/topic-collaboration.json`](../_shared/templates/topic-collaboration.json)
- 多种解法：[`../_shared/templates/topic-solutions.json`](../_shared/templates/topic-solutions.json)

编写要点：
- `tracks[].prompt` 必须写清完整、可直接复制投喂的初始提示词。
- 若为 `benchmark` 课题，`sharedDimensions`（或各档 `dimensions`）各维度 `max` 之和必须等于 **100**。
- 若为 `collaboration` 或 `solutions` 课题，在 `rankingRules` 中明确写出「不设百分制总分排名」，重点说明对比维度（如交接链路、返工次数、适用场景）。
- 若题目需要参考图对比或时间轴节拍，可按 `schema.md` 添加 `briefBlocks`（`callout` / `media-pair` / `timeline-beats`）。
- 不要写入 `source`、`isDemo`、`inPublishWhitelist` 等内部运行字段。

### 3. 落盘与自动校验

1. 将 JSON 写入 `<CONTENT_DIR>/local-workspace/topics/<id>.json`（UTF-8 无 BOM，2 空格缩进）。
2. 在网站仓根目录执行确定性校验：
   ```bash
   node scripts/pb-validate.mjs --file <CONTENT_DIR>/local-workspace/topics/<id>.json
   ```
3. 若校验报 `[ERROR]` 或 `[WARN]`，修复后重跑直至 **0 错误**。

## 完成后汇报

简洁告知用户：
- 写入的文件路径、课题形态与分档摘要；
- 校验脚本执行结果；
- 下一步提示：在 `pnpm run studio` 刷新即可预览新课题；有交付成品后可使用 `pb-add-run` 录入作品。
