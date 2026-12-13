# 开发与复核

## 结构

- `bench/suite.mjs` 定义输入契约，`bench/reference/` 存放参考作品。`bench/reference.mjs` 作为独立进程交付文件。
- `core/studio.mjs` 管理持久化队列、评审与结果。`core/runner.mjs` 负责参数、限时、终止进程树、增量日志和 CLI 事件。
- `core/verify.mjs` 定义检查与预期值，`desktop/probe.mjs` 使用独立 Chromium 会话加载网页和调用标准函数。`desktop/main.mjs` 与 `preload.cjs` 提供窗口、文件选择和限定的 IPC 接口。
- `core/catalog.mjs` 是站点构建和桌面导出共用的公开投影。`scripts/build.mjs` 分开构建工作台、空白站点模板与公开站。`core/export.mjs` 每次写入新目录。
- `src/main.tsx` 分开总览、题库和本地工作区，`src/Topic.tsx` 以题号和分档限定展厅、结果、对比和指南。`src/Works.tsx` 负责单件浏览与两件对比，`src/Results.tsx` 按评委和标准组织验收与评审。`core/guide.mjs` 和 `core/media.mjs` 分别清理题面材料与媒体。`__DESKTOP__` 在构建期裁掉工作区功能。
- `scripts/package.mjs` 从已安装的 Electron 发行版与明确列出的模块组装 Windows 便携包。打包脚本不遍历用户工作区。

## 复核清单

在 Windows x64 上使用 Node 24 与 pnpm 11。UI 测试使用安装的 Edge；已有 Chrome 时可以设置 `PB_CHANNEL=chrome`。临时工作区与日常使用目录分开。

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm build
pnpm run package
pnpm test:ui
```

- `pnpm test` 检查真实子进程、接力、事件、错误、终止、落盘、白名单、评分和版本契约。
- `pnpm test:probes` 对所有参考作品及错误对照执行真实检查，核对已存验收明细。`pnpm test:privacy` 创建临时私有仓并扫描实际构建的所有文件。
- `pnpm test:ui` 优先启动便携目录内的 exe。`PB_EXE` 可指定从压缩包另行解压的程序。`pnpm test:ui --dev` 显式测试工作树构建。测试覆盖双组合、iframe 交互、零分校验、公开与私有评语、独立站目录、收录失败样本、重启恢复、同步图序、分项评审、同题对比、盲看、服务请求、独立文件与 HTTP 子路径访问。覆盖 320 至 1440 像素的六种宽度与九个页面。
- 可选 `PB_MATRIX` 指向两组**受信任的本地**自定义推理配置，UI 测试将用 PB06 实际执行程序并核对配置恢复。该项不随仓库下载模型，不用作排行榜。不要为不熟悉的配置启用此选项。
- 配置 `CONTENT_DIR` 后执行 `pnpm validate`，核对可见与公开条数。检查导出包时只选择实际允许公开的题目，再完整复查交付正文及摘要。不要把工作目录或带有用户配置的运行目录作为静态站根目录。

## 访问与路由

公开站只提供总览 `#/`、题库 `#/topics` 以及 `#/topics/<题号>/<分档>` 下的内容。作品详情使用 `/work/<作品号>`，其他页使用 `/results`、`/compare?a=<作品号>&b=<作品号>`、`/guide`。旧版 `#/compare/<题号>/<分档>` 将跳到题内对比。公开访问 `#/runs` 或 `#/workspace` 只会回到公开总览。工作区入口与 IPC 调用在编译时裁掉，构建测试还会扫描所有文件。

## 持久化

`PB_HOME/workspaces/<配置>/topics` 存本地课题，`records` 是原子写入的运行快照，`runs/<UUID>/work` 是实际进程目录。标准输出与错误按通道写在运行目录，最多 4 MiB，窗口保留最近 24,000 字符。接力阶段正文存在 `stage-N.txt`。中断的非终态记录在下次启动时标为运行异常。导出目录是 `PB_HOME/exports`。

处理一份新工作前先核对任务版本和来源。工作台只对当前契约关联作品，旧记录保留在磁盘。将私有仓和工作区放在仓库以外，切换目录前关闭运行中的进程。外部应用的日志、认证和缓存由相应程序自行管理。
