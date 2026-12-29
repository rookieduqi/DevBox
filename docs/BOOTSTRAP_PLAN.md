# DevBox P05 启动计划

**P05 已验收，T003 有条件通过，待 G01 补充验收。P06/T005 待验收。** 本文件记录 T002 修订后的初始化与工程规范脚本安全边界。执行前仍须保护现有文档和未跟踪文件。

## 1. 前置门槛

1. P03/P04 已验收，T002/P05 已通过 TC-002，负责人已批准 T003 人工项目延期至 G01 并授权 T005。本轮未授权 T007 或后续任务。
2. 确认 Git 根仍为 `D:\Projects\DevBox`，工作区未提交修改已登记；任何目录迁移、覆盖或清理需单独确认。
3. 在目标 Windows 11 设备核对 Go、Node.js、npm、Git、Wails CLI、WebView2；macOS 14+ 另行核对 Go、Node.js、Xcode Command Line Tools、Wails CLI 和 WKWebView。
4. 根据 `TECH_STACK.md` 重新核对稳定版本、Go toolchain 要求、Wails 兼容矩阵和许可证。项目通过 `go.mod` 的 `toolchain go1.26.12` 和进程级 `GOTOOLCHAIN=go1.26.12` 固定工具链；当前系统 Go 1.25.5 仅为启动器记录。Node 24.14.1、npm 11.11.0、Git 2.50.1、WebView2 159.0.4402.72 仅为环境记录，不代表目标平台验收。
5. 记录执行前 `git status --short`、工具版本和网络/代理策略；不把凭据写入命令、日志或仓库。

## 2. 安全初始化顺序

1. 创建独立 `codex/` 分支或由负责人指定分支；不自动提交、推送或发布。
2. 使用 Wails 官方初始化命令生成最小 Vue + TypeScript 模板，选择与架构一致的 Go 版本和前端构建器；不选择 React、服务端模板或数据库。
3. 立即保存生成器版本、命令、模板选项和文件清单。若生成器将写入非空目录或覆盖文件，先停止并请求确认。
4. 只安装 P03 核准的最小依赖。M1 优先使用 CodeMirror 6 的最小模块；不引入 SQLite、Pinia、Vue Router、Naive UI、Gin、GORM、Redis 或插件运行时。
5. 设置严格 TypeScript、Go `gofmt`/`go vet`、离线构建脚本和最小 CSP；锁文件纳入版本控制，依赖缓存不纳入仓库。
6. T001 使用 `scripts/dev.ps1` 和 `scripts/build.ps1`；生产构建固定 `wails build -webview2 error`。T003 只实现桌面窗口、布局、导航状态和空/加载/错误状态，不实现 JSON、时间戳或工具注册。

`scripts/bootstrap.ps1 -AllowNetwork` 是唯一依赖准备入口；它使用精确 Go 1.26.12、`go mod download`、Wails v2.17.3（缺失时需显式 `-PrepareWails`）和锁文件驱动的 `npm ci`。其它脚本设置 `GOTOOLCHAIN=local`、`GOPROXY=off`，且不会隐式联网安装。

## 3. 首次目录与边界检查

目标目录以 [ARCHITECTURE.md](ARCHITECTURE.md) 的 P05 目录树为准。初始化后必须检查：

- 只有 `internal/tools/catalog/catalog.json` 是工具元数据源，并生成前端只读目录；M1 `enabled=true` 仅为 `json`、`timestamp`。
- Wails 绑定只暴露设置、目录、`StartJson`、`CancelJson`、`ExecuteTimestamp` 和必要的会话方法；没有任意文件、命令、网络或脚本接口。
- 默认浅色，首次启动最近使用为空；正文、结果、搜索词、凭据不进入配置、备份或日志。
- 本地资源、字体和图标均来自仓库或构建产物，不加载 CDN、远程字体、遥测或更新服务。

## 4. 验证顺序

每一步都保存命令和结果到 `docs/verification/` 或任务证据目录，不虚构平台结果：

| 阶段 | 命令/检查 | 放行条件 |
|---|---|---|
| T001 | `wails version`、生成器记录、`scripts/dev.ps1`、`scripts/build.ps1` | 空壳能启动和构建；WebView2 缺失时明确失败，不自动下载 |
| T002 | `gofmt -l`、`go test ./...`、`go vet ./...`、`npm run typecheck`、`npm run build` | 命令可重复，失败有记录 |
| T003/T005/T007 | Playwright/WebView 手工与自动检查 | 布局、catalog、编辑器长文本和键盘满足矩阵 |
| T008/T009 | Go 单测、Fuzz、契约测试 | JSON 保真/限制和 DST gap/fold 证据齐全 |
| G01 | 负责人按 `ACCEPTANCE_MATRIX.md` 在 M1 设备运行 | 所有阻断项关闭并签字；未通过不得进入 M2 |

Windows 11 是首要 UI 验证环境；当前 Windows 10 LTSC 仅作 exploratory。macOS 必须独立构建和实机验收，编译通过不能替代平台通过。

## 5. 回滚与异常

- 初始化前导出工作区状态和文件清单；不使用 destructive Git 命令清理用户改动。
- 生成器失败、版本不兼容、依赖许可证不清或覆盖风险出现时，保留日志并停止，不擅自换版本。
- WebView2 不可用时返回清晰错误，不联网下载运行时。
- 配置写入失败返回 `PERSISTENCE_UNAVAILABLE` 并保留旧配置；构建和测试产物放在忽略目录，不写入用户配置路径。

## 6. P05 首次交接

P05 完成 T001/T002 后更新 `TASKS.md`、`HANDOFF.md` 和验证记录，列出实际命令、版本、平台、失败项及下一步。只有负责人确认后才能将任务或阶段标为已验收。
