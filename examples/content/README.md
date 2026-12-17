# 最小示例内容仓（`examples/content/`）

本目录仅用于公开仓库自测、CI 验证与无私有内容仓时的演示构建，不含任何真实私有课题或模型成绩。

```bash
# 使用示例内容仓执行公开白名单构建与逐文件隐私审计
CONTENT_DIR=examples/content pnpm run build
node scripts/pb-validate.mjs --check-dist dist
```
