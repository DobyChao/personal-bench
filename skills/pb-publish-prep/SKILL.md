---
name: pb-publish-prep
description: Run a pre-publish privacy, whitelist, and schema audit before promoting local PersonalBench topics or releases to public export or production build. Use when the user wants to prepare, check, sanitize, or export PersonalBench content for publication.
---

# PersonalBench · 脱敏与发布预检（`pb-publish-prep`）

在把本地课题或评测结果整理为公开产物前，执行全量安全与真实性预检，确保零隐私泄露、零草稿混入、零越权发布。

## 核心红线

- **合并、推送或公开发布必须等待用户明确拍板**，本技能只做预检、脱敏核验与清单整理，**绝不擅自执行 `git push` 或线上部署**。
- 不在白名单内的课题必须彻底排除（连 `id` 和 `title` 都不带出）。
- 内置结构演示（`isDemo: true`）、本地调试路径（`/live-demo/`、`/local-artifacts/`、`local-workspace`）和 `withheld: true` 评语绝不允许进入公开产物。

## 执行步骤

### 1. 校验本地工作区数据完整性

```bash
node scripts/pb-validate.mjs
```
确认所有待公开的课题与结果 **0 错误**；若存在 `[WARN]`（如未设 `primarySetId`、维度之和非 100、0 分缺评语），逐条列给用户确认。

### 2. 核对发布白名单与主评分归属

向用户列出清晰核对表：
1. **计划公开的课题 ID 清单**（确认未夹带未定稿草案或本地私有题）；
2. **是否同步公开成绩/成果**：
   - 若仅公开题面与 Prompt：确认导出包 `releases: []`；
   - 若要公开某次横评成绩：确认用户已明确指定 `primarySetId`，且所有评委 `withheld` 内容已剥离；
3. **素材与外链检查**：确认公开结果引用的图片/视频/网页不再指向本机绝对路径或临时 `/local-artifacts/` 路径。

### 3. 执行公开产物审计

对已导出的 `content.json`（如 `<CONTENT_DIR>/local-workspace/exported-public/content.json` 或 `dist/data/content.json`）运行硬审计：
```bash
node scripts/pb-validate.mjs --check-export dist/data/content.json
```
核实输出中：
- `preview === false`
- 无 `workbench`、`isDemo`、`source`、`inPublishWhitelist`
- 0 命中 `withheld`、`/live-demo/`、`/local-artifacts/`、`local-workspace`

### 4. 输出发布前确认单

向用户输出简短预检结论（通过项 / 阻塞项 / 待拍板项），等待用户明确指示后再进行后续同步或部署操作。
