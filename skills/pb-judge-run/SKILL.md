---
name: pb-judge-run
description: Add an independent judge scoring set (100-point rubric breakdown + public comments) or structured qualitative comparison review (shortConclusion, tradeoffs) to a PersonalBench release JSON while enforcing A03/A11/A12 and withheld comment isolation. Use when the user asks to score, grade, judge, or review runs in a PersonalBench topic.
---

# PersonalBench · 独立评分与复盘（`pb-judge-run`）

依据课题公开标准，为已录入的作品添加一套**独立评分体系（`scoringSet`）**，或为协作/多种解法课题补充结构化取舍评析。

## 开始前必读

1. 阅读共享规范：[`../_shared/schema.md`](../_shared/schema.md)
2. 同时读取：
   - 课题定义：`<CONTENT_DIR>/local-workspace/topics/<topicId>.json`（或 `data/topics.json`）中的 `sharedP0`、`sharedDimensions`、`tracks[].dimensions`
   - 结果文件：`<CONTENT_DIR>/local-workspace/releases/<topicId>-<trackId>.json`

## 必须死守的四条评分红线

1. **独立评分集，永不求均值（A03）**：
   - 每次由不同评委（或不同标准）打分，必须在 `release.scoringSets[]` 中新增一条独立的 `ScoringSet`（填清 `id`、`judge`、`standard`、`judgedAt`），并将对应分数写入各 `run.scores[]`（匹配 `setId`）。
   - **绝对禁止**把多个评委的分值求平均写入一个合并总分。
   - **未经用户本人明确指定，不得擅自修改 `primarySetId`**（默认保持 `null`）。
2. **未出结果不填 0（A11）**：
   - 某组作品尚未评审时，在 `run.scores[]` 中省略该 `setId` 条目即可，严禁写 `total: 0`。
3. **0 分与 P0 未通过必附原因（A12）**：
   - 若某组作品确实 `p0 === 'FAIL'` 或某维度 / 总分为 `0`，必须写出基于真实证据的原因（`statusReason`、`headline` 或对应维度的 `comment`）。
4. **隐藏评语严格隔离（`withheld`）**：
   - 仅打算留作评委内部参考、不对外公开的评语，必须写成对象 `{ "text": "...", "withheld": true }`；
   - 严禁读取或抄录外部评委私有目录中的隐藏材料到公开字符串中。

## 执行步骤（评分与定性复盘可自由单独使用或同时共存）

### 可选动作 A：新增独立评委打分（100 分制）

1. 先核验每组作品是否满足课题 `sharedP0` / `track.p0`，更新 `p0` 与（如失败）`statusReason`、`p0FailedItems`。
2. 在 `release.scoringSets[]` 追加或更新本次评委记录：
   ```json
   {
     "id": "judge-<slug>-<YYYYMMDD>",
     "judge": "评委名称（如 人工复核 / 模型评委名）",
     "judgeKind": "human | ai-judge",
     "standard": "按 <topicId> 公开评分细则（100 分制）",
     "judgedAt": "YYYY-MM-DD",
     "primaryStatus": "候选评分（主评分待用户指定）"
   }
   ```
3. 按课题维度逐项给出 `dimensions[]`（`id`、`label`、`max`、`score`、`comment`），核对分项之和等于 `total`，并补写简明 `headline`（1 句话结论）与可选 `impression`。
4. 更新 `release.shortConclusion`，简明概括本轮主要分差与亮点。

### 可选动作 B：补充方案取舍与协作链路复盘（可不打分，也可与动作 A 共存）

1. 若本次不打算打百分制，保持 `scoringSets: []` 与 `scores: []`，不强行捏造总分排名。
2. 逐条审阅各成果的真实差异，补全或修订：
   - `run.approachSummary`（一句话思路）
   - `run.pipeline`（若含多角色协作，核实各阶段交接是否准确）
   - `run.tradeoffs`（`pros[]` / `cons[]` / `bestFor`，客观写出优势、代价与适用边界）
3. 更新 `release.shortConclusion`，给出清晰选型或编排建议。

### 收尾校验

运行确定性校验脚本，确保无任何违规：
```bash
node scripts/pb-validate.mjs --file <CONTENT_DIR>/local-workspace/releases/<topicId>-<trackId>.json
```
修复全部 `[ERROR]` 和必要的 `[WARN]` 后，向用户汇报各组得分/结论摘要，并提醒用户：`primarySetId` 尚未自动指定，是否设为主评分由你拍板。
