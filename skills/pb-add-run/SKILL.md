---
name: pb-add-run
description: Collect an existing work into PersonalBench without inventing metadata.
---

先读 [数据契约](../_shared/schema.md)。确定题目、分档和原始交付文件，检查文件大小与正文。使用客户端的「收录作品」触发真实验收。批量迁移只在用户指定的外挂仓中编写 `data/works.json`，保持 `published: false`。不把路径、私有日志或示例分数复制到正文。
