# DevBox — 项目开发规则

## 项目与任务
- 启动草案见 docs/PROJECT_BRIEF.md；正式需求、UI 和架构在人工确认后才成为开发依据。
- 开始前阅读 START_HERE.md、docs/TASKS.md、HANDOFF.md 与当前任务所需文档，检查工作区状态。
- 只执行用户明确指定的阶段或任务；前置条件未满足时说明阻塞，不擅自跳过人工确认。
- 项目根为 D:\Projects\DevBox。文档与 Git 同根，未经单独确认不得迁移；如有未提交变更、冲突或覆盖风险，先停下并核对。
- 负责人决策见 docs/PROJECT.md D01 至 D09；范围和验收以 docs/PRD.md、docs/ROADMAP.md 及看板为准。P02、P03、P04 已由负责人确认并记录为已验收。T001 已由负责人实际验收并记录；T002/P05 已完成工程修订并通过 TC-002，T003 有条件通过，待 G01 补充验收；T005 已依据负责人确认的审查结论标记已验收。负责人于 2026-12-23 明确授权按 [T007 修订与 T008 任务](docs/reviews/DevBox-T007-Fix-and-T008.md) 合并执行并有条件启用 JSON。随后负责人明确授权开发 T009，T007 修订及 T008 仍待验收。T009 完成后待验收，未获新授权不执行 M2、G01 或其他任务。
- P03 交付 docs/ARCHITECTURE.md、docs/TECH_STACK.md、docs/API_CONTRACT.md、docs/TECH_RISKS.md；P04 交付 docs/TEST_PLAN.md、docs/ACCEPTANCE_MATRIX.md、docs/BOOTSTRAP_PLAN.md。M1 只启用 JSON/时间戳，G01 仍是开发 M2 的前置门槛。
- 合法且在支持范围内的 JSON 必须保留大整数、数字字面量、键顺序、重复键及字符串转义。输入、输出超限分别反馈，不截断、不以拒绝替代。时间戳默认系统本地时区，按 PRD 处理跳时与歧义。
- JSON 初始输入/输出各 4 MiB、深度 256；UTF-8 字节计量，JS 未配对代理字符返回 JSON_INVALID_UTF16。URL 组件仅保留 ASCII `A-Z a-z 0-9 - . _ ~`，严格 UTF-8 百分号编码。配置只保存主题、必要设置和收藏 ID，采用平台安全替换；失败返回 PERSISTENCE_UNAVAILABLE 并保留旧配置。
- 不覆盖用户未提交的改动，不擅自删除文件，不操作项目范围外的文件；网络、安装及权限提升遵循环境审批。

## 工程规范
- 技术栈暂定 Go + Wails + Vue 3 + TypeScript；依赖版本和辅助库由架构阶段确认。
- Go 使用 gofmt，显式处理错误；TypeScript 严格类型检查，避免无理由使用 any。
- 保持模块独立，优先简单可测试的纯函数和共享组件，不为未来功能过度抽象。
- 遵循已确认 UI 规范，提供清晰错误、加载和空状态。
- 不未经批准调整核心架构、重大依赖版本或删除已有功能。
- 默认本地优先，不引入遥测或远程传输用户数据；密钥、代理凭据、数据库密码不得写入日志或 Git。
- 仅允许持久化主题、必要的应用设置及收藏工具 ID；最近使用仅限会话，不保存输入、输出或敏感内容。联网、凭据管理和插件扩展须独立审查。
- 当前仅限个人开发和内部验证。Windows 优先，macOS 独立构建和验收。未经批准不得提交、推送、发布、签名或上传产物。
- P03 的环境检查必须区分“本机存在”和“推荐版本/官方支持”；未安装工具、Playwright 在 Win10 的非官方支持、macOS 未实机验证均须如实记录。
- P04 记录测试证据目录 `evidence/<run>/TC-xxx/`，区分 browser prototype、Wails WebView 和 native platform。建议性能值、未执行测试和未验证平台不得写成通过。Go Fuzz 必须指定具体 package 和 Fuzz 函数；gofmt 检查必须确认输出为空。依赖准备阶段的授权联网、开发模式 loopback 通信和生产应用断网运行必须分开记录。
- `go.mod` 固定 `toolchain go1.26.12`，Go 缓存、GOPATH、GOBIN 必须位于项目 `.tools`。生产构建使用 `wails build -webview2 error`，开发模式只允许 `WAILS_DEV_ALLOWED_HOSTS=wails.localhost`。`wails.json` 的 `frontend:install` 留空，仅显式依赖准备可执行锁定的 `npm ci`。
- T002 工程脚本约定：`bootstrap.ps1 -AllowNetwork` 是唯一显式依赖准备入口，可用 `-PrepareWails` 将 Wails v2.17.3 安装到 `.tools/bin`；`dev.ps1`、`check.ps1`、`test.ps1` 和 `build.ps1` 在缺少 `frontend/node_modules` 时直接失败，不隐式联网安装。日常脚本使用项目缓存中精确的 Go 1.26.12 二进制、`GOTOOLCHAIN=local` 和 `GOPROXY=off`；`verify.ps1` 串联 doctor/check/test/build 并透传失败退出码。构建仍固定 `wails build -webview2 error`。
- T003 只实现窗口布局与基础状态，不实现工具注册、JSON、时间戳、主题设置、搜索、收藏、最近使用或编辑器。正式应用只展示真实已实现入口；未实现工具不得以可用入口出现。完整主题切换属于 T004/M2。
- 本轮审查输入保存在 [docs/reviews/DevBox-T002-Fix-and-T003.md](docs/reviews/DevBox-T002-Fix-and-T003.md)，后续任务必须引用并保留该文件。
- 上轮 [T003 修订要求](docs/reviews/DevBox-T003-Fix-and-T005.md) 及 E01-E03、U01-U07 证据 `evidence/20261222-win10-t003-fix/TC-003` 继续保留。`scripts/check.ps1` 只扫描根 Go 文件及 `internal/`、`pkg/`、`cmd/`，不遍历工具链、依赖、证据和构建目录。
- [T003 最终审查](docs/reviews/DevBox-T003-Final-Fix-and-T005.md) 的 F01-F03 修订及验证见 [TC-003](evidence/20261223-win10-t003-final/TC-003/steps.md)。桌面折叠偏好仅在桌面生效，抽屉与背景使用互斥的 `inert` 状态。依据[本轮审查](docs/reviews/DevBox-T003-Acceptance-and-T005.md)及负责人后续授权，T003 人工验收延期项目由负责人在 G01 补测，详见验收矩阵。历史证据保持原样，未验证项不得标为通过。

- T005 工具注册与路由已验收。唯一元数据源为 `internal/tools/catalog/catalog.json`，生成 `frontend/src/generated/toolCatalog.ts`。使用项目 Go 运行 `go run ./cmd/cataloggen` 更新快照，普通检查只执行 `-check`。Wails 绑定由工具生成。正式工具须同时符合批准范围、启用、实现、静态页面注册及运行时目录一致性检查。当前只有 json、timestamp 属于批准范围。T009 后这两个工具均已实现并有真实静态页面。时间戳通过 ExecuteTimestamp 和 internal/tools/clock 执行，按目标时刻的时区规则解析。Windows 时区只读，规则不可用时禁止静默回退。不得通过测试夹具或外部路径绕过门槛。T008 通过公共编辑器、生成的三项异步绑定和专属完成事件接入 Go。不得将正文存入日志、诊断或状态查询。

## 验证与交接
- 每项代码任务必须执行适用的测试、格式化、类型检查与构建；记录实际命令及结果。
- 未执行、失败或不可用的测试必须如实说明；不得使用占位代码冒充完成。
- 除本轮负责人明确批准的 T003 条件通过外，更新 docs/TASKS.md 使用未开始、进行中、阻塞、待验收、已验收；仅由项目负责人确认后标记已验收。
- 更新 HANDOFF.md，说明任务编号、修改文件、决策、测试、风险、人工验收方法及推荐下一步。
- 文档阶段也要检查文档之间的一致性；无需伪造代码测试。
- 正式 M1 仅启用并展示 JSON 和时间戳，不显示无效入口，默认浅色。完整主题切换属于 T004，搜索、收藏与最近使用属于 T006，均须在 G01 后另行授权。最近使用首次为空。P02 完整 V0.1 原型的模拟输出不得当作正式业务结果。
