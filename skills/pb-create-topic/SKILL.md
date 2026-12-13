---
name: pb-create-topic
description: Prepare a PersonalBench task and explicit submission contract.
---

先读 [数据契约](../_shared/schema.md)。确认交付物、观测条件和必须人工判断的维度。将题面和硬检查分开。可以在客户端新建，或在指定外挂仓的 `data/topics.json` 增加一个对象。未知值留空。新题默认不加入发布清单。使用显式 `CONTENT_DIR` 执行 `pnpm validate`。报告编号、分档、交付文件及自动检查的局限。
