# DevBox 开发交接报告

## 2026-12-29 · 内部验收构建 · 已生成，待负责人验收

负责人明确授权开放当前已经实现的工具并重新打包。本次只把 `encoding`、`hash`、`regex`、`diff` 与原 M1 的 `json`、`timestamp` 一起加入内部验收版；未实现或未来工具仍不显示。任务状态没有因此自动变为已验收，T003 的 G01 补测以及 T004、T006、T007 修订、T008 至 T013 的负责人验收仍保留。

- Go 目录批准的六个已实现工具，前端导航要求目录项 `enabled`、`implemented`、版本（M1/V0.1）、`supportsM1` 一致且存在静态页面。未注册页面、未来版本和不一致目录仍拒绝显示。新增工具图标为 `binary`、`fingerprint`、`regex`、`diff`。
- [Windows UIA 记录](evidence/20261229-win10-full-internal-r8)使用新生产程序完成首页六工具、文本差异实际比较、Base64 编码、MD5/UUID、正则匹配、收藏和重启回归。搜索路径继续由前端单测覆盖，未把搜索误报为原生实测通过。
- [收藏/重启回归](evidence/20261230-win10-internal-library)和[配置锁回归](evidence/20261230-win10-internal-lock)也使用同一 SHA-256 程序通过；它们未覆盖文本对比搜索。
- [内部验收截图](evidence/20261229-win10-full-internal-r8/home.png)及[文本差异截图](evidence/20261229-win10-full-internal-r8/diff.png)可直接查看。新 `DevBox.exe` 为 10,938,880 字节，SHA-256 `339483240EB2156B412BB5A670496CA7D51C02F1C73E6EB15941104AC40FB9FB`。
- `scripts/verify.ps1` 在入口调整后通过：目录检查、gofmt、Go vet、模块校验、TypeScript 类型检查、Vite 构建、8 个 Go 包测试、20 个前端测试文件 134 项测试和 Wails 生产构建均通过。未修改依赖、全局工具链、用户数据或历史证据，未提交/推送本轮变更。

当前构建只用于负责人内部验收，不代表 M1/G01 或任何 T010-T013 的正式验收结论。

## 2026-12-29 · P06/T013 文本差异比较 · 待验收

按负责人“先实现功能，后面统一验收”的安排，本轮仅完成 T013 开发和工程验证。正式目录 `diff` 为 `V0.1 / implemented:true / enabled:false`。T010 至 T013 均未开放，正式工具仍只有 JSON 和时间戳。未执行 G01 或 T014，T003 保留 G01 补测，其他待验收项状态不变。

### 实现与边界

- [差异页面](frontend/src/tools/diff/DiffToolView.vue)、[逐行比较](frontend/src/tools/diff/diff.ts)和[任务管理](frontend/src/tools/diff/useDiff.ts)支持增删改、前后定位、交换和清空。独立 Worker 限时 2 秒，取消、编辑和卸载使旧任务失效。每侧最多 256 KiB、5000 行，换行风格和末尾换行单独比较。
- [公共编辑器](frontend/src/components/editor/SplitEditor.vue)增加双侧可编辑模式和[差异标注](frontend/src/components/editor/comparison.ts)。整栏复制保留原始换行，选区复制使用 LF，局部编辑混合换行会提示统一为 LF。
- [比较引擎](frontend/src/vendor/diff-sequences.js)取自项目锁定的 Vitest 5.1.2 中打包的 Jest diff-sequences，保留 [MIT 声明](frontend/public/licenses/diff-sequences.txt)。未安装新依赖。同步更新[目录](internal/tools/catalog/catalog.json)、生成快照、页面注册、入口限制测试、README、看板、验收矩阵、测试计划和架构文档。

### 证据与交付

- [TC-013 记录](evidence/20261229-win10-t013/TC-013/steps.md)：专项 48 项通过；全量前端 20 个文件 131 项通过，8 个 Go 包常规和竞态测试通过。`scripts/verify.ps1` 退出 0，含类型检查、目录快照、格式检查及 Wails 构建。
- [独立页面测试](tests/tc013/desktop.mjs)在 Chrome 和 WebView2 验证容量、换行、取消、迟到响应及布局。正式程序回归现有工具、设置和收藏重启，未通过正式入口执行差异比较。2 秒超时使用受控 Worker 测试，真实系统剪贴板、输入法、读屏、多 DPI、实际断网及外联拦截、Windows 11 和 macOS 仍待验证。
- [Windows x64 构建](build/bin/DevBox.exe)：10,937,344 字节，SHA-256 `CF5F0F46D42D8F5CDBB49C33DC272E45CF67068E48A6820EF72BF6486D5C3B4A`。`DevBox-T013-Review.zip` 收录源码、文档和分轮证据；`DevBox-T013-Acceptance.zip` 收录本次程序、M1 留存版、[人工清单](evidence/20261229-win10-t013/TC-013/manual.md)、WebView2 预览、许可和摘要，不含诊断宿主。

下一步：按清单区分当前可回归项与正式入口获准开放后再测的项目，等待负责人审查和后续指示。未提交、推送或上传。

## 2026-12-29 · T006 补交与 T012 版本复查

本次恢复中断的文档和打包工作。未改产品代码、工具启用状态、依赖或验收结果。已补写 [T006 原始记录](evidence/20261225-win10-t006/TC-006/steps.md)，将[本次复测](evidence/20261229-win10-recheck/TC-006/steps.md)单独存放，更新看板、验收矩阵和测试计划。

- `DevBox-T012-Review.zip` 以现有 T012 工作区为准，含源码、锁文件、生成绑定、文档和分轮测试证据。T006、T010 和 T011 没有保留下可独立复原对应版本的源码快照。审查时可从 [T006](evidence/20261225-win10-t006/TC-006/steps.md)、[T010](evidence/20261226-win10-t010/TC-010/steps.md)、[T011](evidence/20261226-win10-t011/TC-011/steps.md)、[T012](evidence/20261226-win10-t012/TC-012/steps.md) 分别核对。
- `DevBox-T012-Acceptance.zip` 包含已核对的 12 月 26 日[正式程序](build/bin/DevBox.exe)、[M1 留存版](build/bin/DevBox-M1-T009.exe)、[人工清单](evidence/20261229-win10-recheck/TC-006/manual.md)及摘要。当前程序可体验设置、搜索、收藏和最近使用，正式工具仍只有 JSON 和时间戳。T010 至 T012 保持禁用。
- 隔离副本的工程验证、8 个 Go 包及竞态检测、17 个文件 108 项前端测试通过。Chrome 和诊断 WebView2 各执行 10 个搜索与收藏场景。原件和隔离重建版分别通过 Windows 正式窗口重启检查。两份程序内嵌的构建路径不同，哈希不同。交付使用上次交接摘要匹配的原件。

T003 仍有条件通过，原定 G01 补测保留。T004、T006、T007 修订、T008 至 T012 待验收。G01 未执行。下一项 T013 文本差异未开始，须按负责人后续指示安排。未改全局环境，未提交、推送或上传。

## 2026-12-26 · P06/T012 正则测试 · 待验收

负责人明确要求暂缓统一验收、继续功能开发。本轮按该授权完成 T012，未执行 G01，未将任何任务标记为已验收。

### 实现内容

- 新增 [regex.ts](frontend/src/tools/regex/regex.ts) 和 [regex.worker.ts](frontend/src/tools/regex/regex.worker.ts)：ECMAScript RegExp `g/i/m`，匹配文本、UTF-16 位置和捕获组，限制表达式 2 KiB、文本 64 KiB、结果 1000 项，零宽匹配主动推进。
- 新增 [useRegex.ts](frontend/src/tools/regex/useRegex.ts) 与 [RegexToolView.vue](frontend/src/tools/regex/RegexToolView.vue)：Worker 1 秒超时终止、输入变化失效旧结果、语法/超限/无匹配/错误状态和清空。
- 目录和生成快照新增 `regex`，标记为 `V0.1/enabled:false/implemented:true`，因此不会进入 M1 正式导航。
- 新增正则纯函数、Worker 状态和页面测试。证据见 [TC-012](evidence/20261226-win10-t012/TC-012/steps.md)。

### 验证结果

- `go test ./...`、`go test -race ./...`、`go vet ./...`、`npm run typecheck`、`npm run test:unit`（17 个文件、108 项）、`npm run build`、`scripts/check.ps1`、`scripts/test.ps1` 和 `scripts/build.ps1` 均通过。
- `gofmt -l app.go main.go cmd internal pkg` 输出为空；目录生成和一致性检查通过；生产构建包含独立 Worker 资源。
- `scripts/verify.ps1` 最后执行并通过；当前 Windows amd64 产物为 `build/bin/DevBox.exe`，10,915,840 bytes，SHA-256 `8E4953FA978E943D899179CC61FC26F3EFFA9CF6FFFC06AB508FA4416EFD2C9E`。

### 风险与下一步

- T012 仅完成工程实现和自动化验证，负责人实机验收、G01、真实恶意回溯超时的 Wails 窗口取证、真实断网/外联拦截、Windows 11、macOS、多 DPI、读屏、IME 和真实剪贴板仍未执行。
- T012 状态保持待验收；T013 文本差异是下一个未开始功能，等待新的开发指示。

## 2026-12-26 · P06/T011 哈希 / UUID · 待验收

负责人明确要求暂缓统一验收、继续功能开发。本轮按该授权完成 T011，未执行 G01，未将任何任务标记为已验收。

### 实现内容

- 新增 [hash.go](internal/tools/hash/hash.go)：Go 侧 MD5/SHA-256 UTF-8 摘要和 UUID v4 安全随机生成，覆盖已知向量、空串、尾随空白、1 MiB 边界、版本/变体位和随机失败。
- 新增 [HashToolView.vue](frontend/src/tools/hash/HashToolView.vue) 与 [useHash.ts](frontend/src/tools/hash/useHash.ts)：MD5、SHA-256、UUID v4 模式、公共编辑器、MD5 安全用途警示、复制和错误恢复。
- `app.go` 新增 `ExecuteHash` 绑定；目录和生成快照新增 `hash`，标记为 `V0.1/enabled:false/implemented:true`，所以不会进入 M1 正式导航。
- 新增 Go、桥接、状态和页面测试。证据见 [TC-011](evidence/20261226-win10-t011/TC-011/steps.md)。

### 验证结果

- `go test ./...`、`go test -race ./...`、`go vet ./...`、`npm run typecheck`、`npm run test:unit`（14 个文件、101 项）、`npm run build`、`scripts/check.ps1`、`scripts/test.ps1`、`scripts/build.ps1` 和 `scripts/verify.ps1` 均通过。
- `gofmt -l app.go main.go cmd internal pkg` 输出为空；目录生成和一致性检查通过；`wails generate module` 成功生成新绑定。
- Windows amd64 产物为 `build/bin/DevBox.exe`，10,904,064 bytes，SHA-256 `7092803CFA027479F19D984A9E4C59BC86DCB61E379421E4D49D4C0309C5A1EC`。

### 风险与下一步

- T011 仅完成工程实现和自动化验证，负责人实机验收、G01、真实断网/外联拦截、Windows 11、macOS、多 DPI、读屏、IME 和真实剪贴板仍未执行。
- T011 状态保持待验收；T012 正则测试是下一个未开始功能，等待新的开发指示。

## 2026-12-26 · P06/T010 Base64 / URL · 待验收

负责人明确要求暂缓统一验收、继续功能开发。本轮按该授权完成 T010，未执行 G01，未将任何任务标记为已验收。

### 实现内容

- 新增 [codec.ts](frontend/src/tools/codec/codec.ts)：UTF-8 文本与标准 Base64 编解码、严格单组件 URL 百分号编解码；覆盖中文、空串、加号、双重百分号、非法字符、错误填充、无效 UTF-8 和 1 MiB/4 MiB 边界。
- 新增 [useCodec.ts](frontend/src/tools/codec/useCodec.ts) 和 [CodecToolView.vue](frontend/src/tools/codec/CodecToolView.vue)：模式选择、双栏编辑器、执行、错误状态和清空。
- 更新 [catalog.json](internal/tools/catalog/catalog.json)、生成目录快照和 [toolPages.ts](frontend/src/tools/toolPages.ts)。`encoding` 标记为 `V0.1/enabled:false/implemented:true`，因此不会进入 M1 正式导航。
- 新增 T010 核心与页面测试，并更新目录、导航、App 目录快照断言。证据见 [TC-010](evidence/20261226-win10-t010/TC-010/steps.md)。

### 验证结果

- `go test ./...`、`npm run typecheck`、`npm run test:unit`（12 个文件、98 项）、`npm run build`、`scripts/check.ps1`、`scripts/test.ps1`、`scripts/build.ps1` 和 `scripts/verify.ps1` 均通过。
- `gofmt -l app.go main.go cmd internal pkg` 输出为空；目录生成和一致性检查通过。
- Windows amd64 产物为 `build/bin/DevBox.exe`，10,878,464 bytes，SHA-256 `817214C3B39D4DFCDB5230BD34CD59A51B8A02B0E72B98D38830B1A524B026ED`。

### 风险与下一步

- T010 仅完成工程实现和自动化验证，负责人实机验收、G01、真实断网/外联拦截、Windows 11、macOS、多 DPI、读屏、IME 和真实剪贴板仍未执行。
- T010 状态保持待验收；T011 已在本轮完成开发并保持待验收。

## 2026-12-25 · P06/T006 搜索、收藏和最近使用 · 待验收（12 月 29 日补录）

[搜索面板](frontend/src/components/ToolSearch.vue)以可用工具的名称、别名和关键词匹配，并支持主题操作。按 Ctrl+K 打开，用方向键选择，Enter 执行，Esc 关闭。搜索词和工具正文不写入收藏。[会话状态](frontend/src/tools/useLibrary.ts)仅保留成功打开的工具 ID，按最近顺序去重，关窗清空。收藏由 [App 绑定](app.go)校验工具可用性，经[配置服务](internal/settings/favorites.go)串行写入。失败时保留原星标并提供重试。

当日 [TC-006 记录](evidence/20261225-win10-t006/TC-006/steps.md)可复核 11 份成功命令日志、7 个 Go 包和竞态检测、91 项前端测试、Chrome 和诊断 WebView2 各 10 个场景以及生产程序重启。隐私扫描的 358 个文件无明文标记命中。未找到当日独立 EXE 及摘要。负责人实测、真实输入法、读屏、多 DPI、系统断网与外联、Windows 11 和 macOS 仍待验证。

## 2026-12-25 · P06/T004 主题与设置 · 待验收

负责人在询问 G01 和下一项 T004 的先后顺序时回复“先实现功能，后面统一验收”。本轮仅将 T004 的开发与工程验证前置。G01 仍未执行，没有负责人验收结论。T003 有条件通过，原定 G01 的人工补测清单保留。T007 修订、T008、T009、T004、T006 和 T010 待验收。当前工具目录只有 JSON 和时间戳属于 M1 正式入口，T010 作为 V0.1 预实现页面保持禁用。

### 交付与范围

- 当前 [DevBox.exe](build/bin/DevBox.exe) 为 Windows amd64 生产构建，10,850,304 字节，2026-12-24 17:58:24 +08:00，SHA-256 为 `87B0EBA3653A50E75F7122EAA6DB885AFBC5B4B7DA886AABC0F070AEB1CE43A8`。已在构建之前保存[独立 M1 副本](build/bin/DevBox-M1-T009.exe)，摘要与 T009 交接一致。
- 内部体验包 `DevBox-T004-Acceptance.zip` 含当前程序、独立的 M1 副本、[人工清单](evidence/20261224-win10-t004/TC-004/manual.md)和校验值。内部审查包 `DevBox-T004-Review.zip` 含源码、文档、测试和历史证据，排除二进制程序、依赖目录、构建缓存和用户配置。没有上传、签名、提交或推送。
- [配置服务](internal/settings)与 [App 门面](app.go)提供 GetSettings、SaveSettings，Wails 生成绑定。只允许修改主题和桌面折叠偏好。独占写入、临时文件同步和安全替换、旧配置备份及恢复策略见[架构](docs/ARCHITECTURE.md)和[契约](docs/API_CONTRACT.md)。未添加依赖。第一份有效配置在下一次成功更新时才有可用的前一版备份。
- [工作区](frontend/src/App.vue)、侧栏、顶栏、图标和[设置页](frontend/src/components/SettingsView.vue)接入[偏好状态](frontend/src/composables/useSettings.ts)。顶栏切换主题保留编辑器和结果，进入设置页按原切页规则清空上一页内容。修改了全局 CSS、公共编辑器、JSON 和时间戳配色。新增配置和前端测试，调整现有导航及抽屉测试，扩展 [TC-004](tests/tc004) 和共享桌面诊断脚本。同步 README、看板、测试计划和验收矩阵。

### 结果与下一步

[TC-004 报告](evidence/20261224-win10-t004/TC-004/steps.md)含命令、结果和限制。7 个 Go 包及竞态检测、87 项前端测试、检查和生产构建均通过。Windows 10 96 DPI 正式 EXE 隔离测试验证重启和损坏恢复。诊断 WebView2、Chrome 验证切换、错误与重试。退出后扫描 541 个隔离文件，随机标记零命中。未测试真实断电、系统断网与外联拦截、多 DPI、读屏、实体键盘和输入法、真实剪贴板、Windows 11、macOS 实机或缺失 WebView2。开发依赖的既有审计风险保留。

统一验收时先按[清单](evidence/20261224-win10-t004/TC-004/manual.md)核对 T004，另用上轮 M1 副本按[验收矩阵](docs/ACCEPTANCE_MATRIX.md)完成 G01，保留各版本结果。后续任务仍按负责人安排执行。

## 2026-12-23 · P06/T009 时间戳转换 · 待验收

负责人已明确授权开发 T009，并要求 T007 和 T008 保持待验收。T005 已验收，T003 有条件通过，负责人在 G01 前仍须完成[原补测清单](docs/ACCEPTANCE_MATRIX.md)。本轮以 [PRD F02](docs/PRD.md)、[API 契约 §6](docs/API_CONTRACT.md)、UI 规范和 TC-009 为依据。已在隔离构建中先验证真实功能，再启用第二个 M1 入口。当前首页和侧栏只显示 JSON 和时间戳。未执行 G01、M2、办公工具或其他后续任务。完成本轮交付后停止，等待审查。

### 文件与决策

- [Go 转换引擎](internal/tools/clock/convert.go) 保留整数文本，严格校验单位、日期与时区，按 ZoneBounds 遍历全部候选区间。回拨需显式选择，跳时和精度损失不会自动调整。[Windows 时区](internal/tools/clock/local_windows.go) 将启动时的系统标识映射到 IANA 默认区，Go 内置规则可离线使用。时区变更后须重启。沿用 go.sum 中的 x/sys v0.48.0，改为直接引用，不升级或下载。
- [Wails 门面](app.go) 新增 ExecuteTimestamp，生成绑定和目录快照。[页面](frontend/src/tools/timestamp/TimestampToolView.vue) 和[状态管理](frontend/src/tools/timestamp/useTimestamp.ts) 提供当前时钟、双向转换、单位、时区、清空、重置和复制。已更新 catalog.json、toolPages、导航、目录断言和共享诊断脚本。
- 新增同包测试、timestamp_bridge_test.go、timestamp.spec.ts 和 [TC-009 集成脚本](tests/tc009)。同步 AGENTS、README、看板、架构、技术栈、契约、测试计划及验收矩阵。旧任务记录和审查原件保持原样。

### 本轮结果

[测试报告](evidence/20261223-win10-t009/TC-009/steps.md) · [命令和退出码](evidence/20261223-win10-t009/TC-009/regression.txt) · [正式窗口](evidence/20261223-win10-t009/TC-009/native-timestamp.png) · [回拨示例](evidence/20261223-win10-t009/TC-009/ny-wails-fold.png)

Go 6 个包、race、8 个前端文件 81 项测试、doctor/check/test/build/verify 均通过。Chrome、真实 Wails WebView2 诊断构建和正式 EXE 的 Windows 窗口自动化分别取证。纽约为测试构建注入的时区，未改系统设置。离线模拟已执行，系统真实断网和外联、系统剪贴板落地、实体输入与读屏、多 DPI、其他平台和负责人实机验收仍待验证。既有开发依赖审计风险未消除，没有新增延期授权。

[生产 EXE](build/bin/DevBox.exe) 位于 D:\Projects\DevBox\build\bin\DevBox.exe，2026-12-23 17:35:36 +08:00，10,805,760 字节。两次生产构建 SHA-256 均为 C5D6D3661BFD7D110094E60DF89CEF46960A59887D1D3D0B50CF8BEA763F3E3A。DevBox-T009-Review.zip 供内部审查，按既有规则不含 EXE。

### 负责人体验

1. 打开时间戳转换，核对本地时钟。选择 UTC，输入 1000，分别选秒和毫秒，预期为 1970-01-01 的 00:16:40 和 00:00:01.000。
2. 继续使用 UTC 和毫秒，输入 -1 应得到 1969-12-31 23:59:59.999。选择 UTC+08:00 和毫秒，输入 1123 后使用反向转换，应得到 1123。改选秒应提示精度丢失且不能复制旧值。
3. 测试非法日期 2025-02-29 00:00:00、固定偏移 +05:60 与 +14:01。清空及切页后不应恢复旧值。切换至 JSON 工具检查原有功能。无需改变机器时区即可查看报告中的纽约跳时及回拨证据。

## 2026-12-23 · P06 公共编辑器修订与 JSON 集成（历史交接）

负责人认可 [T007 审查与 T008 任务](docs/reviews/DevBox-T007-Fix-and-T008.md)，授权先修订编辑器，通过基础检查后集成 JSON。正式入口仅在真实功能和强制检查通过后启用。T003 人工延期清单继续有效。下方各轮记录保留当时结论。

**T008 交接**　T005 已验收，T003 有条件通过，负责人仍须在 G01 前补测[原清单](docs/ACCEPTANCE_MATRIX.md)。T007 审查有条件通过，E01–E05 修订已交付，等待负责人最终确认。T008 已完成开发和工程验证，待验收。经负责人本轮预授权和真实集成预检，仅 JSON 已启用。时间戳未实现，T009、G01、M2 和办公工具均未开始。停止等待 ChatGPT 审查。

- [TC-007 逐项修订](evidence/20261223-win10-t008/TC-007/steps.md) 涵盖 EditorPane、SplitEditor、editor.css、textMetrics、AppIcon、useOperationState、依赖锁定和对应测试。基于实际工作区决定分栏，独立高亮、复制结果门槛、撤销与任务代次均已修订。
- [TC-008 结果和限制](evidence/20261223-win10-t008/TC-008/steps.md) 与 [命令](evidence/20261223-win10-t008/TC-008/command.txt) 记录 JSON 保真、容量、协议膨胀、真实取消、Chrome、Wails WebView2、生产 EXE 及工程回归。5 个 Go 包、race、7 个前端文件 73 项、Fuzz 1,006,434 次通过。10 KiB 格式化 P95 为 33.5ms，取消 UI 0.8ms，后端终态通知 186.7ms。
- [Go 引擎](internal/tools/jsonfmt/jsonfmt.go) 与 [任务管理](internal/jsonjob/manager.go) 经 app.go 和 main.go 接入生成绑定，使用 [JSON 页面](frontend/src/tools/json/JsonToolView.vue) 与 [事件管理](frontend/src/tools/json/useJson.ts)。先在隔离副本核对，再变更唯一 catalog、运行 cataloggen 并注册静态页面。根目录及同包 Go 测试、App.spec.ts、navigation.spec.ts 和 [集成测试](tests/tc008) 随之更新。契约、架构、栈、看板、测试计划、验收矩阵、README 和 AGENTS 已同步。
- [正式程序](build/bin/DevBox.exe) 位于 D:\Projects\DevBox\build\bin\DevBox.exe，2026-12-23 16:51:49 +08:00 构建，10,303,488 字节，SHA-256 为 165DE3F30D05244A6C64FFDCFADA72FE217550935A9568271ADE64D20CA2656D。build 与 verify 两次一致。审查包 DevBox-T008-Review.zip 排除 EXE 和调试构建。
- 风险包括大量 HTML 特殊字符的内存峰值、平台剪贴板行尾以及既有开发依赖 2 high / 4 moderate。未做系统剪贴板往返、真实断网与外联拦截、实体键盘/IME/读屏、多 DPI、Windows 11、macOS 和 WebView2 缺失测试。没有新增延期授权，不能替代负责人验收。

### 负责人体验步骤

1. 运行正式程序，核对首页与侧栏各只有一个 JSON 工具入口。打开后粘贴 `{"z":9007199254740993,"a":1e+30,"z":-0,"n":1.00,"s":"\u4E2D\/文"}`。
2. 点击格式化或 Ctrl+Enter，检查两空格、行号和颜色。复制输出再粘贴到输入并压缩，应精确回到原始单行。校验只显示结论，复制输出不可用。
3. 输入 `{"a":1,}` 并校验，点击定位错误。修改后旧结果应立即失效。清空后按 Ctrl+Z 不应恢复旧内容。测试系统剪贴板请仅使用合成样例。
4. 缩至约 900px 后展开/折叠侧栏，确认实际编辑区宽度不超过 700px 时双栏上下排列且无分隔带。宽窗拖动或按 Home、End、Enter，检查 30%、70%、50%。
5. 使用接近 4 MiB 的合成 JSON 测试取消、切页、重试和重启。记录界面反馈与实际系统、缩放及结果。未完成项保留待验证。

## 2026-12-23 · P06/T007 公共编辑器 · 待验收

**上轮结论**　负责人认可 T005 审查结论并明确授权本轮 T007。T005 强制验收条件已核对，工程证据完整，正式目录仍为 0 个可用工具，现标记为**已验收**。T003 仍为有条件通过，断网、实体键盘、IME、读屏、DPI 和其他平台项目按授权延期到 G01，原始证据未回写。T007 已完成开发和自动化验证，等待 ChatGPT 审查，未进入 T008、T009、M2 或办公工具。

**任务文件**　[DevBox-T005-Acceptance-and-T007.md](docs/reviews/DevBox-T005-Acceptance-and-T007.md) 已保存在 `docs/reviews/`，本节保留 T007 初版交接记录。T005 历史任务和 TC-005 结果仍由[原交接记录](evidence/20261223-win10-t005/TC-005/steps.md)保留。

### T007 实现与文件

- [EditorPane.vue](frontend/src/components/editor/EditorPane.vue) 使用 CodeMirror 6 state/view/commands/lang-json，支持行号、高亮、选择、撤销重做、只读、复制、清空、错误/加载状态和焦点接口。应用层保留未编辑原文，显示行数、UTF-16 码元、UTF-8 字节和行尾类型。混合行尾首次编辑使用 LF，并显示明确提示。
- [SplitEditor.vue](frontend/src/components/editor/SplitEditor.vue) 默认 50/50，分隔带 12px，拖动和键盘调整限制 30%-70%，双击或 Enter 复位，700px 及以下上下堆叠。每栏独立滚动，输出只读。
- [useOperationState.ts](frontend/src/composables/useOperationState.ts) 提供 `idle/running/cancelling/success/error/cancelled` 和 generation。旧请求在输入修改、清空、取消、重复执行或卸载后失效，迟到和重复响应不能覆盖当前结果。组件未注册到生产首页，未改变 catalog 或启用状态。
- 直接依赖已锁定为 `@codemirror/state@6.7.6`、`@codemirror/view@6.44.3`、`@codemirror/lang-json@6.0.2` 和 `@codemirror/commands@6.11.2`，npm 官方元数据均返回 MIT。安装命令和审计结果记录在 [TC-007 证据](evidence/20261223-win10-t007/TC-007/steps.md)。

### T007 验证

[TC-007 步骤](evidence/20261223-win10-t007/TC-007/steps.md) · [命令](evidence/20261223-win10-t007/TC-007/command.txt) · [结果](evidence/20261223-win10-t007/TC-007/result.txt) · [限制](evidence/20261223-win10-t007/TC-007/notes.md)

1. Vitest 覆盖文本指标、混合行尾未编辑保留、4 MiB 长行测量、只读输出、完整复制、空字符串复制、剪贴板拒绝、清空、父值更新、分栏键盘、公共状态提示和 generation 竞态，共 5 个文件、54 个测试通过。真实编辑器仍需在普通浏览器和 Wails WebView 中分别复测。
2. 已执行 typecheck、Vitest、生产前端 build 以及 T005 的 Go/目录回归。最终 `DevBox.exe` 为 9,921,536 字节，SHA-256 `2E0BCAB0C0B8F0FCFFA1EDF8AFC2B2D6A383A3BA25412344D565A4F46EAAA8FA`，build 与 verify 重建哈希一致，原生 T005 空首页回归退出 0。TC-007 完成后状态保持待验收，不自行标记通过。
3. npm audit 报告的是既有测试依赖链中的 2 个 high 和 4 个 moderate 项目，生产构建不打包 jsdom。该风险已记录，未以删除测试依赖掩盖结果。
4. 交付包为 `DevBox-T007-Review.zip`，白名单包含当前源码、锁文件、文档、生成证据和必要截图，排除 EXE、依赖目录、缓存、历史 ZIP、凭据和用户数据。完成后停止等待审查及 T008 授权。

### G01 保留项目

T003 的断网冷启动、外联拦截、宽窄窗实机交互、实体键盘、IME、读屏、最小/最大窗口、100%/125%/150%/200% DPI、Windows 11、macOS 和 WebView2 缺失仍为待验证。负责人在 G01 前逐项记录日期、系统、缩放、产物摘要和结果，延期不等于通过。

## 2026-12-23 · T003 条件放行与 T005 授权

2026-12-23，项目负责人认可 T003 最终代码审查和既有自动化结果，明确批准将不影响后续开发的人工验收延期至 **G01 M1 产品验收阶段**，并授权启动 T005。**T003 有条件通过，待 G01 补充验收**。负责人尚未独立完成全部实测，无逐项通过记录。现有 Windows 10、96 DPI 自动化证据仅覆盖部分行为，未发现阻碍目录与路由开发的技术缺陷。

以下项目均为**待验证**，补测责任人为项目负责人，节点为 G01 作出通过决定前。须记录日期、系统、缩放、产物摘要和逐项结果，缺项或阻断问题未关闭时不得通过 G01。

- 断网冷启动、退出重启、空首页和本地资源，以及独立的网络拦截检查。浏览器离线模拟与静态扫描无法证明 EXE 断网行为。
- 宽窗折叠与恢复、窄窗抽屉标签、背景隔离、四种关闭方式和焦点恢复，实体键盘快捷键、读屏和输入法。自动发送的消息与 UIA 树只覆盖部分交互。
- 最小及常用窗口、最大化与恢复、滚动、100%／125%／150%／200% 缩放下的可读性和可达性。现有原生自动化仅在 100% 缩放运行。

本次负责人指令补充了 [T003 验收与 T005 任务](docs/reviews/DevBox-T003-Acceptance-and-T005.md) 第 2 节。原 [TC-003 证据](evidence/20261223-win10-t003-final/TC-003/steps.md) 保持原样。为便于 G01 复核空首页，已将原 EXE 按字节另存为 `build/bin/DevBox-T003-Final.exe`，哈希与审查记录相同。G01 还须在届时的 M1 产物上回归相关行为。Windows 11 目标、WebView2 缺失及 macOS 的独立平台验证要求不变。

## 历史记录 · 2026-12-23 授权前的 T003 核对

本轮输入已原样保留在 [DevBox-T003-Acceptance-and-T005.md](docs/reviews/DevBox-T003-Acceptance-and-T005.md)。按第 1、2 节核对，ChatGPT 已通过 F01–F03 代码审查。核对前工作区与 `DevBox-T003-Final-Review.zip` 的 201 个条目逐项一致。审查包与本地 EXE 的 SHA-256 均符合本轮文件记录。验收对象为下节所列 9,886,208 字节的 T003 最终版。

[负责人清单](evidence/20261223-win10-t003-final/TC-003/steps.md)尚无实测填写结果，[结果摘要](evidence/20261223-win10-t003-final/TC-003/result.json)记录 `ownerConfirmed=false`。未收到负责人正式验收结论或延期批准。当前按 [TC-003 测试计划](docs/TEST_PLAN.md)和[验收矩阵](docs/ACCEPTANCE_MATRIX.md)核对如下。

| 核对项 | 现有证据与待办 |
|---|---|
| 负责人实测，当前必需 | 请记录实测日期、对应 EXE、系统及缩放，分别确认断网冷启动与关闭重启、宽窄窗折叠与标签、键盘与焦点隔离恢复、窗口尺寸与布局。四组均待负责人报告，不能从自动化推定通过。 |
| 当前离线、缩放及键盘检查 | 本轮只有 Windows 10、96 DPI 原生自动化和浏览器等分层证据。EXE 网络拦截与断网启动须分别记录。125%、150% 及 UI 规范的 200% 目标、实际读屏和输入法均无实测结果。按 TC-003 和 [UI 规范第 7 节](docs/UI_DESIGN.md)逐项核对，未完成的强制项须补测或由负责人明确批准延期，写明项目、责任人、补测节点。 |
| 独立平台与里程碑 | Windows 11 为 M1 主目标，完整平台测试见 TC-015。WebView2 缺失路径见 TC-001/015，macOS 见 TC-016。以上仍未验证。G01 的断网、高 DPI 和真实工具验收要求保留。 |

当前 T003 待验收，T005 未开始。未复做 F01–F03，未重新构建或打包。收到实际结果、关闭强制阻断项或记录明确批准的延期，并取得继续授权后，再更新验收状态和启动 T005。

## T003 最终修订 · 2026-12-23 · 待负责人界面验收

本轮按 [DevBox-T003-Final-Fix-and-T005.md](docs/reviews/DevBox-T003-Final-Fix-and-T005.md) 第 1、2、4 节执行。文件原已在指定目录，SHA-256 为 `DF8C8FC18EA4583AC696C54266396B06AB580D6362C26C799ED97E74EB722277`。保留并核对了[上一轮 T003 任务](docs/reviews/DevBox-T003-Fix-and-T005.md)和[原 T002/T003 任务](docs/reviews/DevBox-T002-Fix-and-T003.md)。当前状态以上方本节和[任务看板](docs/TASKS.md)为准，下方各次交付为历史记录。

**本轮验收程序**为 `D:\Projects\DevBox\build\bin\DevBox.exe`，2026-12-23 10:49:06（UTC+8）重建，9,886,208 字节，SHA-256 为 `F6437BF6ECF68F090D2F97B6C234F1FEF613730A48FBA6496377C89D478A2A65`。仅本地内部验收使用。审查包为项目根下的 `DevBox-T003-Final-Review.zip`，含最新源码、审查原文、测试、锁文件、必要资源和证据，EXE 单独留在本地。包的最终字节数、时间、条目数、包摘要及复算结果单列在交付报告中，避免包内文件自引用。

### 修订与文件

| 项目 | 修改和复核结果 |
|---|---|
| F01 | `frontend/src/App.vue` 只在桌面应用折叠偏好。窄窗打开时品牌、首页和离线标签可读，拉宽后恢复原偏好。 |
| F02 | `App.vue`、`components/AppSidebar.vue`、`style.css` 使工作区和抽屉互斥，遮罩仅供指针关闭。移除抽屉上的 aria-hidden，按 DOM 更新顺序恢复可见焦点。按当前可用控件循环 Tab，避开可编辑后代、合成输入、重复按键。原生复测发现滑入时位置报告滞后和导航焦点框被裁切，已改为抽屉直接就位并为焦点框留出空间。 |
| F03 | `frontend/src/App.spec.ts` 新增回归断言，[独立长内容夹具](tests/fixtures/t003-scroll.js)仅用于浏览器测试。新增[本轮 TC-003 证据](evidence/20261223-win10-t003-final/TC-003/steps.md)，含复测脚本、日志、截图及检查清单。正式首页仍为空，无假工具。 |

同步了 AGENTS、README、HANDOFF、TASKS、BOOTSTRAP_PLAN、TEST_PLAN、ACCEPTANCE_MATRIX 及 ARCHITECTURE/API_CONTRACT 的 T003 说明。没有新增绑定、持久化或依赖。分支 `codex/t001` 无初始提交，Git 常规差异不覆盖未跟踪文件。执行前上一包 167 项与本地一致，历史证据未改。未暂存、提交或推送。

### 实测结果

- [工程命令](evidence/20261223-win10-t003-final/TC-003/command.txt)与[退出码](evidence/20261223-win10-t003-final/TC-003/result.txt)显示 `doctor`、`check`、`test`、`test -Race`、`build`、`verify` 均为 0。gofmt 无输出，vet、模块校验、类型检查、生产构建成功。Go 4 个子用例和 Vitest 3 文件 16 项通过，其中 2 项桥接为模拟。最终两次构建的哈希一致。
- [原生窗口记录](evidence/20261223-win10-t003-final/TC-003/native-window.txt)覆盖 Windows 10 LTSC、WebView2 159.0.4402.78、96 DPI 下的 26 个状态和两次正常退出。760×600 外框对应 744×561 客户区。可核对[展开](evidence/20261223-win10-t003-final/TC-003/screenshots/wide.png)、[折叠](evidence/20261223-win10-t003-final/TC-003/screenshots/collapsed.png)、[抽屉关闭](evidence/20261223-win10-t003-final/TC-003/screenshots/narrow-closed.png)、[抽屉打开](evidence/20261223-win10-t003-final/TC-003/screenshots/narrow-open.png)和[首页焦点](evidence/20261223-win10-t003-final/TC-003/screenshots/narrow-home-focus.png)。
- [独立 Chrome 测试](evidence/20261223-win10-t003-final/TC-003/browser.txt)覆盖 8 种视口、独立滚动、Ctrl+B、Shift+Tab、程序化聚焦拦截和往返缩放。浏览器页面模拟离线。EXE 实际断网启动和网络拦截尚未验证。实际读屏、输入法、实体键盘、125%/150% 及 200% 缩放、Windows 11、macOS、WebView2 缺失场景均未验证。见[证据边界](evidence/20261223-win10-t003-final/TC-003/notes.md)。

### 负责人验收与下一步

1. 用本节哈希对应的程序断网冷启动，检查浅色空首页、窗口关闭及重启。
2. Ctrl+B 折叠，拉窄到出现顶栏菜单，用 Enter 或空格打开。检查三处标签、焦点框、Tab/Shift+Tab 循环和背景隔离。
3. 分别用 Esc、遮罩、首页、关闭按钮收起，检查焦点回到顶栏。用 Ctrl+B 开关抽屉，再拉宽检查折叠偏好和焦点。按[完整清单](evidence/20261223-win10-t003-final/TC-003/steps.md)核验最小窗口、最大化、恢复、缩放和离线要求。
4. 记录通过、失败及未执行项。强制阻断项须关闭，延期需负责人明确批准并记录责任人和补测节点。尚未收到本次人工验收或延期批准。

**T005 未开始。** 负责人实际验收本轮 T003 并明确授权继续后，才可按本轮审查第 3 节及上轮第 4、5 节执行。后续须考虑人事、财务、行政、表格、文档等分类扩展，分类机器 ID 与显示名分离，统一受控校验。上述方向尚未立项，当前没有对应目录、工具或入口。V0.1、M1、G01 范围及门槛保持不变，未进入 T007 或后续开发。

## 历史记录 · 2026-12-22 审查输入

本轮 T003 修订任务文件已保存为 [docs/reviews/DevBox-T003-Fix-and-T005.md](docs/reviews/DevBox-T003-Fix-and-T005.md)。本轮只执行 E01-E03 与 U01-U07 的 T003 修订；T005 必须等待负责人完成本次修订版的实际界面验收后，另行授权执行。

## T003 修订执行 · 2026-12-22 · 待负责人界面验收

已实际完成 E01-E03 与 U01-U07 修订，未执行 T005。E01 将 `check.ps1` 限定为根 Go 文件及 `internal/`、`pkg/`、`cmd/` 自有源码，避免遍历 `.tools`、`node_modules`、`evidence` 和构建缓存；嵌套未格式化探针实际使检查返回非零后已移除。E02 将 `go mod download`、可选 Wails 安装和 `npm ci` 置于项目根 `Push-Location` 范围内，并使用项目固定 Go 1.26.12。E03 保留日常 `GOPROXY=off`、`GOTOOLCHAIN=local`、Wails `-webview2 error` 和离线边界。

U01-U05 已补齐 `inert` 焦点隔离、抽屉焦点恢复/循环、Esc/遮罩/导航关闭、Ctrl/Cmd+B 响应式分支、IME/repeat 保护、独立滚动、224/202/66 侧栏尺寸、52/28 窄窗顶/底栏、系统字体和 reduced-motion。前端测试为 3 个文件、10 个用例，全部通过。U06 已用重建 EXE 做 Windows 10 实际启动和 Win32 PrintWindow 截图；有效截图位于 [TC-003 screenshots](evidence/20261222-win10-t003-fix/TC-003/screenshots)，包含宽窗和 760x600 窄窗关闭状态。窄窗抽屉打开的实际截图未可靠获取，保留为负责人手动验收项，不以模拟测试替代。

本次验证证据：[evidence/20261222-win10-t003-fix/TC-003](evidence/20261222-win10-t003-fix/TC-003)。doctor/check/test/test -Race/build/verify 均退出 0；EXE 为 `build/bin/DevBox.exe`，9,885,184 bytes，SHA-256 `E9F42A5B4BFA5378C8A6ECB354BBCC07A31597CEB39DB59E57EDC47192D6CB82`。未验证：Windows 11、macOS、WebView2 缺失、100/125/150% DPI、断网拦截及真实辅助技术巡检。当前 T003 仍为待验收；负责人确认本次修订版界面后，才可另行授权 T005。

交付包为 `DevBox-T003-Fix-Review.zip`，采用白名单打包，排除 `.git`、`.tools`、`node_modules`、`frontend/dist`、EXE、历史 ZIP 和不可靠桌面复制截图。打包后已从 ZIP 逐项复算 166 个源文件摘要，缺失 0、摘要不匹配 0；最终包的文件大小和 SHA-256 以本次交付报告为准。后续若修改被打包文件必须重新生成并复核。

## P06/T003 桌面窗口及基础布局 · 2026-12-21 · 待验收

### T002 R01-R08 修订验收

审查输入已保留于 [docs/reviews/DevBox-T002-Fix-and-T003.md](docs/reviews/DevBox-T002-Fix-and-T003.md)。R01 递归 gofmt 已改为扫描项目自有 Go 源并检查工具退出码；R02/R03 已固定项目缓存中的 Go 1.26.12/gofmt、`GOTOOLCHAIN=local`、日常 `GOPROXY=off`，并将联网依赖恢复收敛到 `bootstrap.ps1 -AllowNetwork`；R04 已在 `.t002-clean` 独立工作区完成清洁与重复 Wails 构建；R05 的 `-count=1` Go/race、verify、版本、缺依赖和离线失败证据已保存；R06 已同步规则和测试文档；R07 使用白名单打包；R08 所有 T002 强制项通过，T002/P05 记录为已验收。

证据目录：[evidence/20261221-1735-win10-t002-fix/TC-002](evidence/20261221-1735-win10-t002-fix/TC-002)。独立构建两次均退出 0，EXE 9,892,352 bytes，SHA-256 `CACA000B108D9269B78070131BD2C9DEE67AC698B4F882D9960E9A41CC2AEAB6`；`go version -m` 显示 `go1.26.12`。Windows 11、macOS、WebView2 缺失路径仍按历史范围标记未验证。

T003 已获本次指令授权，仅实现桌面窗口、基础布局、导航状态和空/加载/错误状态；不进入 T005 或其他后续任务。

### T003 交付

已修改 `main.go`（1280x800 初始窗口、760x520 最小尺寸）、`frontend/src/App.vue`、`frontend/src/style.css`，并新增 `AppSidebar.vue`、`AppHeader.vue`、`AppStatusBar.vue`、`HomeView.vue`、`EmptyState.vue`、`LoadingState.vue`、`ErrorState.vue` 和未挂载的 `BridgeDiagnostics.vue`。正式首页只显示空工作区和隐私提示，没有 JSON、时间戳、搜索、设置、收藏、最近或未来工具入口；桥接诊断保留在独立组件和测试中。

TC-003 证据位于 [evidence/20261221-1905-win10-t003/TC-003](evidence/20261221-1905-win10-t003/TC-003)。doctor/check/test/build/verify 均返回 0；前端 3 个测试文件、6 个用例通过；生产 EXE 为 9,901,056 bytes，SHA-256 `9F68364DBD067C5426993C1FF07B5BD37328D2655531B43CFCC753FFFF08342E`；`go version -m` 显示 `go1.26.12`。原生进程运行 3 秒保持存活并取得 `main_window_handle=5640372`，随后停止成功。

未验证：窗口视觉截图、系统 DPI 100/125/150% 的实机测量、网络拦截、Windows 11、macOS、WebView2 缺失路径。当前机器为 Windows 10 LTSC；这些结果不能替代目标平台验收。T005、T007、T008、T009、M2 均未开始。

### T002 Revision 复核（T003 执行前历史记录）· 2026-12-21 17:09

针对审查包重复问题重新核对本地状态：T003 没有执行，`docs/TASKS.md` 仍为未开始，`evidence/` 没有 TC-003/T003 证据。旧 `DevBox-T002-Review.zip` 为 364276 bytes、105 个条目，SHA-256 为 `FDF8D33174CF6E18E5388737AF8867588171BD2FA916686B29BE1AADA5A0DFD5`；唯一多出的条目是已删除的临时 `scripts/_package_t002.ps1`，其余 104 个条目与当前文件 SHA-256 一致。仓库和历史交接中没有上一轮“T002 R01-R08”具体清单，不能虚构其执行状态；本次仅复核可见的 T002 脚本、文档和证据。

本次重新执行 `scripts/verify.ps1`（退出码 0）和 `scripts/test.ps1 -Race`（退出码 0），详见 [revision evidence](evidence/20261221-1709-win10-t002-revision/TC-002)。新的白名单包为 `DevBox-T002-Revision-Review.zip`，不包含旧包、临时打包脚本、EXE、缓存或依赖目录。

### 本轮交付

P03/P04 审查结论已收到，负责人已确认并记录为已验收。负责人已实际运行最新 DevBox.exe，确认窗口、Go/Vue 桥接、关闭重启及断网启动正常，因此 T001 标记为已验收。WebView2 缺失场景、Windows 11 和 macOS 仍未执行，保留为未验证。本轮 T002 已完成，当前执行 T003，不执行 T005 或后续任务。

### T002 交付边界

T002 覆盖工程脚本、Go/前端规范检查、单元测试配置、独立清洁/重复构建验证和脱敏证据。`scripts/bootstrap.ps1 -AllowNetwork` 是唯一显式依赖准备入口；日常 `dev/check/test/build` 不隐式执行 npm 安装，生产构建固定 `wails build -webview2 error`。T003 不把空状态或诊断绑定解释为 JSON、时间戳或 M1 功能实现。

TC-002 已执行并验收；旧证据位于 [evidence/20261221-1549-win10-t002/TC-002](evidence/20261221-1549-win10-t002/TC-002)，R01-R08 修订证据位于 [evidence/20261221-1735-win10-t002-fix/TC-002](evidence/20261221-1735-win10-t002-fix/TC-002)。

- [TEST_PLAN.md](docs/TEST_PLAN.md)：TC-001 至 TC-016、TC-G01 的测试层级、命令、证据目录、性能基线、隐私和跨平台范围。
- [ACCEPTANCE_MATRIX.md](docs/ACCEPTANCE_MATRIX.md)：任务依赖、验收条件、M1 G01 Gate、阻断规则和证据要求。
- [BOOTSTRAP_PLAN.md](docs/BOOTSTRAP_PLAN.md)：P05/T002 安全初始化和 T003 边界；T001/T002 已按此执行。
- [TASKS.md](docs/TASKS.md)：T001/T002/P05 已验收，T003 待验收；G01 仍是 M2 前置，M1 未通过不得开发 T004、T006、T010-T013。

P03 修订同步到 [ARCHITECTURE.md](docs/ARCHITECTURE.md)、[API_CONTRACT.md](docs/API_CONTRACT.md)、[TECH_RISKS.md](docs/TECH_RISKS.md) 和 [PRD.md](docs/PRD.md)：

- 时间戳使用 `time.ZoneBounds` 区间遍历、候选 UTC round-trip，明确 gap/fold、非整小时 DST、历史秒级偏移、跨日跳变和 0001/9999 边界。
- URL 组件只保留 ASCII `A-Z a-z 0-9 - . _ ~`，严格 UTF-8 百分号编码，空格和 `! ' ( ) * +` 均有固定编码。
- JSON 以 UTF-8 字节计量，输入/输出各 4 MiB、深度 256、未配对代理字符拒绝、checked preflight；业务字节和 bridge 序列化字节分开计量，8 MiB 仅为待实测观测预算，不是固定拒绝阈值；不截断、不静默改写。
- `internal/tools/catalog/catalog.json` 是唯一工具注册源，由 Go embed 和受控生成文件供前端使用；M1 只启用 JSON/时间戳。
- 配置采用单实例锁、flush/fsync、平台安全替换、主文件 -> `.bak` -> 默认恢复；无法保证时返回 `PERSISTENCE_UNAVAILABLE`，备份不含正文。

### 实际执行与限制

P03/P04 阶段仅执行文档读取、静态一致性修订和已有隔离探针复核；未将文档或原型视为业务实现证据。T001 已完成并由负责人验收；T002 已完成工程规范和构建修订，不扩展为 M1 或工具实现。

待实际工程验证：Go/Vue 绑定的人工窗口确认、Windows 10 探索性视觉结果、Windows 11/macOS 14+ 正式验收、CodeMirror 6、time/tzdata 嵌入和离线生产程序行为。依赖准备联网、开发 loopback 和生产应用外网访问已分开记录；T001 生产 EXE 已生成但未做目标平台验收。

推荐下一步：负责人按 T003 交付范围复核窗口、布局、键盘和空状态；确认前保持 T003“待验收”，勿进入 T005。

### T001 实际交付

- 使用 Wails v2.17.3 官方 `vue-ts` 模板，在 `.t001-template` 隔离目录生成并比较后迁移；未覆盖既有文档、原型或审查包。
- 使用项目内 `.tools/bin` 的 Wails CLI、项目内 Go 缓存和 Go 自动工具链选择；未修改系统 PATH、全局 Go 或 Node。
- 固定前端依赖：Vue 3.5.48、Vite 8.4.4、TypeScript 6.0.3、`@vitejs/plugin-vue` 6.1.2、vue-tsc 3.4.3；生成 `frontend/package-lock.json`。
- 最小空壳显示 DevBox、默认浅色页面，并通过 `Greet` 绑定验证 Go/Vue 桥接路径；未实现 JSON、时间戳、注册表、主题设置、收藏或其他工具。
- 证据目录：[evidence/20261221-1107-win10-t001/TC-001](evidence/20261221-1107-win10-t001/TC-001)。修订后的 `scripts/build.ps1` 产物为 `build/bin/DevBox.exe`，大小 9,891,840 bytes，SHA-256 为 `9F801EC1426E99BD141E591A0702A7F011BF0ED712AF50CBF8579633B26F6824`。

### T001 验证与限制

`wails doctor` 成功发现 WebView2 159.0.4402.72；`npm install`、前端 `npm run build`、`go test ./...`、`go build ./...`、`wails build` 均完成。`gofmt -l app.go main.go` 输出为空。生产 EXE 进程启动 5 秒后仍运行并暴露窗口句柄，随后由检查命令关闭。`wails dev` 在设置 `WAILS_DEV_ALLOWED_HOSTS=wails.localhost` 后成功创建 WebView2 并保持运行，随后手动中断；未独立完成窗口视觉检查或人工确认桥接返回文本。当前 Windows 10 LTSC 仅为探索性结果，Windows 11/macOS 14+ 未验证。

T001 已由负责人验收；T002/P05 已验收；T003 已执行并待验收；T005-T016、G01 均未执行。

### T001 补充修订（审查后）

已按审查结论完成 R01-R05，仍等待负责人确认：

- `wails build -webview2 error` 已纳入 `scripts/build.ps1`，不使用默认 download 策略；缺少 WebView2 的隔离测试未执行，未卸载日常运行时。
- `go.mod` 增加 `toolchain go1.26.12`；`scripts/dev.ps1`/`scripts/build.ps1` 设置进程级固定工具链和 `.tools` 缓存路径，不改全局环境。
- `scripts/dev.ps1` 固定 `WAILS_DEV_ALLOWED_HOSTS=wails.localhost`；重新运行成功创建 WebView2，解决先前 host 拒绝问题。
- `wails.json` 的前端依赖准备改为 `npm ci --no-audit --no-fund`，使用提交的 package-lock。
- 重新生成 EXE，并将命令、限制和未验证项补入 TC-001 证据；随后按负责人授权进入 T002。

### P04 文档检查记录

| 检查 | 实际结果 |
|---|---|
| Markdown 本地链接扫描 | 14 份 Markdown，缺失本地链接 0 |
| 原型 HTML 资源扫描 | 9 页，缺失本地资源 0 |
| `node --check docs/prototypes/*.js` | 4 个脚本通过；仅检查语法，未声称业务功能通过 |
| TC 编号与状态扫描 | TEST_PLAN/ACCEPTANCE_MATRIX 均包含 TC-001..TC-016、TC-G01；TC-001 待验收，其余未开始 |
| Markdown 表格基本结构 | 通过；未执行产品构建或业务测试 |

交付包路径：`D:\Projects\DevBox\DevBox-P04-Review.zip`。压缩包仅收录白名单文档、原型、本地图标许可和隔离验证记录，排除 `.git`、旧审查包、凭据和无关文件。

## P03 技术架构 · 2026-12-18 · 已验收（补充修订后）

### 交付与范围

已完成四份 P03 文档：

- [ARCHITECTURE.md](docs/ARCHITECTURE.md)：Wails/Vue/Go 分层、生命周期、启用工具注册、编辑器、JSON/时间戳专项、任务取消、配置隐私、测试和平台方案。
- [TECH_STACK.md](docs/TECH_STACK.md)：候选依赖版本、peer/engine 关系、许可证、Wails v2/v3 对比、官方来源及降级策略。
- [API_CONTRACT.md](docs/API_CONTRACT.md)：Wails 本地绑定、请求/响应、错误码、JSON/时间戳契约、任务代次和最小权限。
- [TECH_RISKS.md](docs/TECH_RISKS.md)：R0-R2 风险、验证方案、隔离探针结果、平台阻塞与后续顺序。

审查包已生成：[DevBox-P03-Review.zip](DevBox-P03-Review.zip)，包含 32 个白名单文件。包内包含当前项目文档、P02 原型、本地图标许可和 P03 隔离验证记录；排除 .git、密钥、凭据、旧审查包和无关文件。生成后已核对清单并逐项比较源文件 SHA-256。

本阶段未初始化 Wails/Vue 项目，未安装正式依赖，未实现业务代码；补充修订 R01-R08 后，负责人原则确认并授权进入 P04，现记录 P03 已验收。

### 关键技术结论

- 推荐 M1：Wails v2.17.3 + Go 1.26.12、Vue 3.5.48、Vite 8.4.4、TypeScript 6.0.3、CodeMirror 6 最小编辑器模块；精确 lockfile 在 P05 授权后复核。
- M1 正式应用只启用 JSON 和时间戳；完整 V0.1 原型仍可展示设计页面。未启用工具不进入正式注册表渲染。
- JSON 不能使用 map/float64/JavaScript Number 往返。必须先拒绝非法 UTF-8，再用 RawMessage/自有 scanner 校验和保留原始 token；输出预算必须在写入前控制。
- Go time.Date 不能独立识别 DST gap/fold；需要候选偏移 round-trip，gap 报错，fold 让用户选择。系统本地、UTC、UTC+08:00 和固定偏移边界分别处理。
- 配置只保存主题、必要设置和收藏工具 ID；最近、输入、输出、搜索词及敏感内容只在内存。Wails runtime 不是安全沙箱，不允许外链、默认远程下载或把绑定来源设置当作网络权限。

### 实际环境与验证

| 检查 | 实际结果 |
|---|---|
| git rev-parse --show-toplevel | D:/Projects/DevBox，目录无需迁移 |
| Get-Command 检查 Go/Node/npm/pnpm/corepack/Git/Wails | Go、Node、npm、pnpm fallback、corepack、Git 存在；Wails CLI、yarn、bun 未找到 |
| go version / node --version / npm --version / git --version | Go 1.25.5、Node 24.14.1、npm 11.11.0、Git 2.50.1 |
| Windows/CPU/WebView2 只读查询 | Windows 10 Enterprise LTSC 19044 x64；i5-14400 10C/16T、约 31 GiB；WebView2 159.0.4402.55 |
| 官方 Go proxy、Go 下载清单、Node index、npm registry 及 Wails v2.17.3 源码/文档 | 只读核对完成；未安装包。Wails v2.17.3 的 go.mod 要求 Go 1.26.0；Wails v2.17.3 GitHub Release API 返回 404，但 tag/proxy commit 已核对 |
| node --check docs/prototypes/*.js、HTML 静态资源引用 | 4 个脚本通过，63 项引用存在 |
| gofmt -l docs/verification/testdata/probe_test.go、go test -v -count=1 docs/verification/testdata/probe_test.go | 通过。探针不导入项目、不安装依赖，仅观察标准库 JSON/时区行为 |
| P03 Markdown 链接、表格列数、需求/任务编号及审查包白名单 | 文档链接和表格一致性检查通过；32 个压缩包条目逐项 SHA-256 比对通过 |

隔离探针观察：json.Valid 对字符串非法 UTF-8 返回 true；RawMessage 保留大指数、重复键和原始字节；10000 层嵌套仍有效而 10001 层无效；3001 字节深嵌套排版约 4.5 MiB；time.Date 对纽约跳时归一化、回拨选择单一偏移。详见 [TECH_RISKS.md](docs/TECH_RISKS.md)。

### 尚未验证、阻塞与负责人确认

- 本机 Go 1.25.5 不能直接初始化推荐 Wails 版本；P05 需获授权后使用 Go 1.26.12 或负责人批准的固定工具链。
- Playwright 1.66 官方支持矩阵不含本机 Win10 LTSC；完整自动化应使用 Windows 11/Server 2019+ 和 macOS 14+，Win10 只能作为额外兼容性观察。
- Wails 构建、绑定生成、WebView2 离线策略、CodeMirror WebView/IME/无障碍、JSON 自有 scanner、峰值内存和时区数据库尚未实测。
- 需要确认：Wails v2.17.3 与 Go 1.26.12、CodeMirror 6、time/tzdata 嵌入、P04 容量/超时/性能阈值、Windows WebView2 error 策略及 macOS 目标系统。

### 推荐下一步

P03 修订后进入 P04；P04 已完成并由负责人确认。当前 P05 仅执行 T002，不提前开发 M1 工具或后续任务。

## P01 负责人审查记录 · 已验收

- 负责人原则通过并明确授权；补充修订后核对 30 个本地链接、19 张表格及 D01 至 D09、F01/F02、M1 约束，未见冲突。据此登记 P01 已验收并启动 P02。原始交付为 [定位](docs/PROJECT.md)、[需求](docs/PRD.md)、[路线图](docs/ROADMAP.md)、[任务表](docs/TASKS.md)和本交接；本轮同时修订 [项目规则](AGENTS.md)。
- D01 至 D05：DevBox、简体中文预留国际化、原范围与顺序、Windows 优先及 macOS 独立构建验收。仅主题、必要应用设置及收藏工具 ID 可持久化；最近使用仅限会话。F01 要求支持范围内的合法 JSON 强制保真并分别反馈输入与输出超限；F02 默认系统本地时区，增加夏令时跳时和重叠时间选择。
- D06 至 D09：P03 评估时区、性能、版本、许可和商业限制；P04 正式确认指标并落实 M1 未验收不得开发 M2 工具。仅个人开发和内部验证，不公开发布；后续联网、凭据管理、插件独立审查。
- 目录复核：`git rev-parse --show-toplevel` 和 `Get-ChildItem -Force` 显示 Git 与文档根均为 `D:\Projects\DevBox`，旧交接中的嵌套目录已不存在。开始时 8 份文档均未跟踪，无需移动。本次未迁移。将来如有冲突或未提交修改须先停下，比对路径和哈希、备份并列出差异，单独获准后才可迁移和复核。
- 原轮次以 .NET 复算 9 个文档参考值；未运行产品测试或构建，不代表技术或平台已通过。

## 每次任务完成后的报告模板
- 任务编号 / 状态：
- 实际完成内容：
- 创建与修改文件：
- 关键决策及原因：
- 测试命令 / 实际结果（未执行写原因）：
- 构建产物及路径（如适用）：
- 已知问题、风险和阻塞：
- Git diff 摘要：
- 人工验收步骤：
- 待负责人确认事项：
- 推荐下一任务：
## P02 UI/UX 设计 · 2026-12-18 · 已验收

**补充审查结论**：负责人已亲自体验并确认 U01 至 U05，授权补充后启动 P03。ChatGPT 对原包独立完成 ZIP 完整性、63 项 HTML 引用、63 项 Markdown 链接和四个 JS 语法的静态审查；其浏览器与视觉结论引用 Codex 原测试报告，未独立复测。

本轮明确正式 M1 只启用 JSON 与时间戳、首次最近列表为空、默认浅色可手动切换、长文滚动与复制/加载约束。修订 app.js、studio.js、time.js、time.css 与设计规范，移除预填历史，标注模拟输出，补入正负毫秒和非法偏移。Codex 复核 4 个 JS、63 个引用、90 组离线页面布局和 72 组时间状态，另验滚动、复制替身、取消及精度保护，未发现阻断问题。据此记录验收。图标出处与完整许可纳入 P03。

### 原始交付记录（以下为补充前历史）

**审查入口**：[界面设计与验收清单](docs/UI_DESIGN.md) · [离线首页](docs/prototypes/index.html) · [任务看板](docs/TASKS.md)。原交付时停在 P02。负责人对 P01 的验收记录在本报告下半部分。

### 交付范围

- 新增 `docs/UI_DESIGN.md`、`docs/prototypes/` 下 9 个 HTML、3 个 CSS、4 个 JS（含本地 Lucide 图标字典）、1 份图标许可声明。更新任务表及交接。P01 同步修订的 6 份文件见下方记录。
- 评审包：`D:\Projects\DevBox\DevBox-P02-Review.zip`。按白名单收录 9 份 Markdown 和 17 份原型文件，保留相对路径，不含 Git 元数据、凭据、构建产物或用户数据。它是本地内部审查材料，不是安装包或公开发行物。
- Git：`master` 尚无提交。原有 8 份 Markdown 均未跟踪，本次未暂存、提交或推送；常规 Git 差异不体现未跟踪文件。原始启动手册和项目草案未修改。
- 设计选择：统一桌面工作区和搜索，减少工具切换成本；独立可调输入/输出区和状态反馈，防止误复制；主题与收藏为本地偏好，最近使用限会话。首页初始最近记录明确标为示例，实际打开工具后替换。

### 人工验收路径

1. 完整解压，在无网络时用本地浏览器打开[首页](docs/prototypes/index.html)。尝试搜索、Esc、收藏、切换列表、清空最近、折叠侧栏与[设置](docs/prototypes/settings.html)中的深浅主题。
2. [JSON](docs/prototypes/json.html) 选择保真、语法错误、输入超限、输出超限；拖动分栏，执行、取消、清空并重置。[时间戳](docs/prototypes/timestamp.html) 切换单位和时区，选择夏令时跳时或回拨，核对偏移选择。
3. 检查[编解码](docs/prototypes/encoding.html)、[哈希](docs/prototypes/hash.html)、[UUID](docs/prototypes/uuid.html)、[正则](docs/prototypes/regex.html)和[差异](docs/prototypes/diff.html)的模拟状态。自定义输入不会得到正式计算结果。
4. 按设计规范第 9 节人工复核。当时提请对 U01 视觉密度和主题、U02 入口组织、U03 分栏与窄窗、U04 快捷键、U05 隐私表达逐项确认或提出修改。

### 已执行检查

| 方法 | 实际结果 |
|---|---|
| `git status -sb -uall`、`Get-Content` 和文档一致性检查 | 确认项目根、初始文件及后续任务边界。原始手册中的示例页范围以负责人此次明确授权的 9 页为准 |
| 现有 Playwright 驱动本机 Chrome，`offline: true`，通过本地文件直接加载 | 9 页和动态链接共 19 个不同本地目标（含片段），检查均存在；网络记录只见本地文件，无脚本异常或加载失败 |
| 浏览器切换深浅色并测量内容宽度、顶栏边界；抽查首页、JSON、时间戳和差异截图 | 320、375、720、768、912、1024、1101、1280、1440 宽 × 9 页 × 2 主题共 162 组，另以双倍像素比检查 36 组；检查项未见横向溢出或顶栏重叠 |
| Playwright 交互回归 | 35 项通过，含搜索与 Esc、跨页收藏、主题、最近清空、键盘与拖动分栏、加载取消、双向超限、回拨选择、空串和自定义输入失效等；使用无敏感标记检查存储。另用剪贴板替身验证写入内容及拒绝提示，未改写真实剪贴板 |
| 代码测试、正式构建、原生平台验收 | 未执行。仅视觉与交互设计，未初始化框架、安装正式依赖、实现业务引擎或产出原生程序 |

### 限制与下一步

- 原型采用预置文本、状态和计时演示。系统时钟、界面编辑、导航和复制入口是真实交互，计算、正则耗时、文件大小限制、随机性和数据保真均未作为工程能力验证。禁止用真实密钥或内部数据试用。
- 浏览器可能隔离本地文件存储、拦截快捷键或剪贴板权限。Chrome 预览不等于原生 Windows、macOS、系统高 DPI、辅助技术或完整安全验收。
- 本轮审查已结束，上方补充结论替代原待确认状态。

