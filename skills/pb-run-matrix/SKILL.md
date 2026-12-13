---
name: pb-run-matrix
description: Run local PersonalBench combinations and inspect real evidence.
---

先读 [数据契约](../_shared/schema.md)，用 `pnpm pb doctor` 确认题目和工具。没有模型授权时只运行 `pnpm pb run PB01 S examples/offline.json`。对用户指定的组合使用 `pnpm pb run ID TRACK config.json`。检查每个运行的退出状态、交付文件与验收原因。禁止把参考实现标为模型结果。原始日志留在本机。
