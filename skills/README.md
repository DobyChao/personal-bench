# PersonalBench 通用 Agent Skill 套件

一套遵循开放 `SKILL.md` 规范的通用技能包，用于通过你日常使用的任意 Coding Agent（Antigravity、Claude Code、Cursor、Codex、Gemini CLI 等）完成 **建课题 → 录作品 → 独立评分/复盘 → 脱敏预检** 全流程，无需手填繁琐后台表单。

## 技能一览

| Skill 目录 | 负责环节 | 核心产物 |
| --- | --- | --- |
| [`pb-create-topic/`](pb-create-topic/SKILL.md) | 一句话出题 + 定制蓝图 `cover.svg` + 快题模板 | `<CONTENT_DIR>/local-workspace/topics/<id>.json` + `<id>.cover.svg` |
| [`pb-run-matrix/`](pb-run-matrix/SKILL.md) | 生成干净运行包、驱动多组合代跑并自动截图收录 | `local-workspace/kits/`、`runs/` 与草稿 `releases/` |
| [`pb-add-run/`](pb-add-run/SKILL.md) | 录入交付作品、截图/视频/可交互网页、协作链路与方案取舍 | `<CONTENT_DIR>/local-workspace/releases/<topic>-<track>.json` + `artifacts/` |
| [`pb-judge-run/`](pb-judge-run/SKILL.md) | 添加独立评委打分集或结构化协作/取舍复盘 | 更新 `releases/<topic>-<track>.json` 中的 `scoringSets` 与 `scores` |
| [`pb-publish-prep/`](pb-publish-prep/SKILL.md) | 公开导出前的隐私泄露、白名单与主评分预检 | 审计报告 + 脱敏导出核验 |

共享参考与底座：
- Schema 契约与五条红线：[`_shared/schema.md`](_shared/schema.md)
- 蓝图封面 SVG 规范与范例：[`_shared/cover-spec.md`](_shared/cover-spec.md)、[`_shared/covers/`](_shared/covers/)
- 最小合法 JSON 模板（含快题模板）：[`_shared/templates/`](_shared/templates/)
- 流水线与校验脚本：`node scripts/pb.mjs`（`doctor` / `kit` / `run` / `ingest`）与 `node scripts/pb-validate.mjs`

## 如何安装到你自己的 Agent

这些目录均采用标准 `SKILL.md` 格式，可按所用工具直接软链接或复制：

- **Antigravity / Codex / Claude Code / Gemini CLI**：将 `skills/pb-*` 复制或软链接到对应工具的全局或项目级 `skills/` 目录（例如 `.agents/skills/`、`.claude/skills/` 或 `.cursor/skills/`）。
- **任意聊天窗口 / 无本地 Skill 环境**：直接在 PersonalBench 本地站点（`pnpm run studio`）的「新建课题」弹窗或课题侧栏「工具箱 → Agent 协作提示词」中点击 **一键复制**，粘贴给你的 Agent 即可。

## 常用校验命令

```bash
# 校验本地工作区全部课题与结果
node scripts/pb-validate.mjs

# 校验单个文件
node scripts/pb-validate.mjs --file ../personal-bench-content/local-workspace/topics/L01.json

# 审计公开构建或脱敏导出产物是否零泄露
node scripts/pb-validate.mjs --check-export dist/data/content.json
```
