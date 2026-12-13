---
name: pb-publish-prep
description: Check a PersonalBench static export against an explicit allowlist.
---

先读 [数据契约](../_shared/schema.md)。对照用户指定的课题、作品和评审逐一复核。确认正文不含私有信息。在客户端导出到独立目录，或以显式 `CONTENT_DIR` 执行 `pnpm validate` 和 `pnpm build`。检查 HTML、资源与 JSON，验证未发布 ID 和隐藏备注均不存在。只报告本地路径，未经明确授权不推送或部署。
