---
name: pb-run-matrix
description: Run multiple model+harness combinations (agy CLI, Cursor CLI, or isolated subagents) against a PersonalBench topic kit, capture 1440px/390px Playwright screenshots, and ingest draft results into local-workspace/releases/. Use when the user asks to run combos, benchmark models, or collect works for a topic.
---

# PersonalBench · 代跑多组合与自动收录（`pb-run-matrix`）

由一个 Agent 统筹生成干净运行包、驱动多个模型/工具组合在隔离目录完成交付，并自动截图收录进本地展厅。

## 前置检查

```bash
node scripts/pb.mjs doctor
```
确认内容仓路径、`agy` / `Cursor` CLI 及无头浏览器均可用。

## 公平性边界（重要）

1. **运行包隔离**：`node scripts/pb.mjs kit <topicId> <trackId>` 仅输出 `PROMPT.md` 与前置材料，**严禁将 `sharedDimensions` 或 `sharedP0` 写入运行包**。
2. **如实标注环境**：`runEnvironment` 必须如实标注是 `agy CLI`、`Cursor Agent CLI` 还是 `Antigravity 子 Agent 隔离代跑`。
3. **A08 / A11 / A12 红线**：未记录的模型或花费保持 `null`；未评分前 `scores` 保持 `[]`（绝不填 `0`）；失败或超时必须附真实原因。

## 两种执行方式

### 方式 1：一条命令驱动本地 CLI 组合（`agy` + `Cursor`）

1. 检查/编辑 `<CONTENT_DIR>/local-workspace/matrix.json`（首次执行 `run` 时会自动生成包含 `agy` 与 `cursor` 的默认配置）。
2. 执行批量代跑（默认并发 1，超时 420s；Cursor CLI 光启动就要二三十秒，建议显式给 `--timeout`）：
   ```bash
   node scripts/pb.mjs run <topicId> <trackId> --timeout 900
   ```
   （可用 `--combos agy-gemini-flash,cursor-grok` 选定子集，或 `--dry-run` 预检。）
   > 注：调用 `agy` / `cursor` 需要网络访问 LLM 服务；若受终端沙箱限制，请在非沙箱模式执行这一步。
   - 受试子进程一律用这台机器的**系统默认环境**（不继承启动它的终端或 harness）；读不到注册表时会报错，确认要继承当前环境再加 `--inherit-env`，来源记在 `meta.json` 的 `environmentSource`。
   - 过程流实时写入 `runs/<题>/<档>/<组合>/stdout.log`，运行中随时可以看进展；超时或中断时已有的记录不会丢。
   - Cursor 组合的 `model` 必须是 `cursor-agent --list-models` 里的完整 ID（如 `grok-4.7-medium`），`grok` 这类简写解析到哪个版本不确定，不能进评测记录。
   - **展示型课题**（分档没有 `prompt`）不能代跑，`pb kit` / `pb run` 会直接拒绝。
3. 自动探测运行状态、截 `1440px` + `390px` 双图并写入草稿 Release：
   ```bash
   node scripts/pb.mjs ingest <topicId> <trackId>
   ```

### 方式 2：由当前 Agent 直接代跑（当外部 CLI 未安装或需要多模型并行时）

1. 先生成干净运行包：`node scripts/pb.mjs kit <topicId> <trackId>`。
2. 为每个组合建立独立目录 `<CONTENT_DIR>/local-workspace/runs/<topicId>/<trackId>/<runId>/work/`，只把 `kits/<topicId>-<trackId>/PROMPT.md` 复制进去。
3. 派出子 Agent（可指定不同模型档位），**限定只在各自 `work/` 目录内读写**，禁止读取 `topics/<topicId>.json` 中的评分细则。
4. 写好每个 `<runId>/meta.json`（`id`, `combo`, `harness`, `model`, `reasoningTier`, `runEnvironment`, `status`, `durationSeconds`），然后统一运行：
   ```bash
   node scripts/pb.mjs ingest <topicId> <trackId>
   ```

## 收尾

汇报每组的状态（PASS / FAIL / 耗时 / 390px 溢出检测结果），并提醒用户：刷新 `pnpm run studio` 即可在「作品展厅」与「拉帘/盲测对比」中查看作品；如需 AI 评委打分，可继续调用 `pb-judge-run`。
