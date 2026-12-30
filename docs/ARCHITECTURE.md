# DevBox 技术架构

**P03 架构设计稿 · 2026-12-18 · 已验收（补充修订后）**

本文件只定义首版实现边界、模块职责和可验证的技术决策，不初始化 Wails/Vue 工程，不代表任何依赖已安装或平台已通过。版本与许可证依据见 [TECH_STACK.md](TECH_STACK.md)，接口契约见 [API_CONTRACT.md](API_CONTRACT.md)，风险和验证方案见 [TECH_RISKS.md](TECH_RISKS.md)。

2026-12-23 的第 4 节记录已实现的 T005、T007、T008 和 T009 边界，其余设计项按[任务看板](TASKS.md)分期执行。

## 1. 架构结论

- M1 推荐 Wails v2.17.3、Go 1.26.x、Vue 3.5.x、TypeScript 6.0.x、Vite 8.x；精确补丁版本和 lockfile 在 P05 复核后固定。当前本机 Go 1.25.5，不能直接满足该 Wails 标签的 go 1.26.0 要求；不自动下载工具链。
- 前端是单窗口、本地嵌入的 Vue 工作区。M1 仅批准 json 和 timestamp。正式入口还须通过第 4 节的就绪与页面检查。
- JSON 和时间戳的可信处理放在 Go 纯函数包中，通过窄 Wails 绑定调用。编辑器、主题、启用工具过滤和会话最近列表留在前端。Base64/URL 等简单纯函数可在 M2 使用 TypeScript；哈希、UUID、正则、差异按专门边界实现，不在 P03 提前开发。
- 首版配置为版本化 JSON 文件；仅写主题、必要设置和收藏工具 ID。最近使用、搜索词、输入、输出、错误上下文和匹配结果只在 Vue 内存中存在。
- Wails runtime 的浏览器打开和剪贴板能力不是安全沙箱。应用只加载可信本地资源，禁止外部导航和默认远程资源，设置严格 CSP；复制只调用写入接口并对 Promise 结果做失败反馈。

## 2. 逻辑分层

下方 Mermaid 图只表达模块依赖和数据流，不表示已生成代码或已通过构建。

~~~mermaid
flowchart LR
  UI[Vue 工作区<br/>导航 / 搜索 / 编辑器] --> Session[会话状态<br/>主题 / 收藏 / 最近]
  UI --> Bind[最小 Wails bindings]
  Bind --> App[Go App facade]
  App --> Registry[工具注册]
  App --> Task[Task manager<br/>取消 / 代次 / 超时]
  Task --> JSON[jsonfmt<br/>原文保真]
  Task --> Time[clock<br/>时区 / DST]
  App --> Config[版本化配置]
  App --> Log[脱敏日志]
  UI -.-> Clip[系统剪贴板]
~~~

依赖方向只能由上层指向下层：页面组件 → 前端状态/绑定 → Go facade → 纯函数工具；纯函数工具不调用 Wails、不读配置、不写日志。配置、日志和任务管理是基础设施，不能反向依赖具体工具。

## 3. 桌面生命周期与安全边界

### 启动

1. Go main 创建 App、配置目录和脱敏日志器；读取配置，校验 schemaVersion，损坏时保留坏文件、尝试 .bak，回退到安全默认值并显示非阻断提示。
2. Wails options 配置固定资产入口、窗口尺寸、EnableDefaultContextMenu=false、EnableFraudulentWebsiteDetection=false，WebView2 离线策略使用 error 或经负责人批准的固定运行时，不下载运行时。
3. OnStartup 初始化纯服务；T005 由前端挂载后调用只读目录绑定，后续 OnDomReady 仅处理获准的初始化状态；OnBeforeClose 不做阻塞写入，配置在变更时原子保存；OnShutdown 释放任务、事件监听和日志。
4. 前端加载后默认浅色。T004 在挂载时读取主题和桌面折叠偏好。窄窗抽屉开关、当前页面和焦点不写入配置。T006 的收藏读写复用同一个配置服务，已确认的收藏 ID 由首页、顶栏和收藏页共享。最近列表从空内存开始，首次启动及每个新会话都为空。

Wails 官方生命周期与 runtime 事件只负责宿主生命周期，不是数据持久化策略。OnBeforeClose 的返回语义、事件取消函数和绑定错误需用目标 Wails 版本的集成测试确认；不要在关闭钩子中等待未受控任务。

### 宿主能力边界

- 只绑定设置、工具查询、JSON/时间戳任务和取消接口；不绑定任意文件路径、命令、URL、脚本、数据库或网络请求。
- 不注册额外 BindingsAllowedOrigins；它只扩大绑定来源，不是导航或联网开关。所有资源从打包的本地可信页面加载。
- 应用层拦截外部链接；不调用 BrowserOpenURL。CSP default-src 'none'，仅允许自身脚本、样式和本地资源；正式构建禁用开发者工具。
- Wails 内置 window.runtime 仍可能提供浏览器和剪贴板能力，不能把“只绑定少量方法”当作隔离。敏感内容不读剪贴板，复制只写入用户主动指定的结果。

## 4. 工具注册、启用与路由

### T005 数据流

[目录源](../internal/tools/catalog/catalog.json)由 Go `embed` 打包。[校验器](../internal/tools/catalog/catalog.go)使用同一套解析规则生成两条路径的结果。

1. 构建前由 [cataloggen](../cmd/cataloggen/main.go) 显式生成 [toolCatalog.ts](../frontend/src/generated/toolCatalog.ts)。保持源工具顺序、固定结构体字段顺序和 LF 换行，不写时间。日常 `scripts/check.ps1` 调用 `go run ./cmd/cataloggen -check` 校验并逐字节比较，缺失或过期均失败。更新命令见 [README](../README.md)。
2. 启动时由 Wails 的 `GetToolCatalog()` 读取内嵌源，每次重新解析得到独立副本。前端逐项核对生成快照和返回数组，要求顺序、字段集合、标量与关键词数组一致。失败、5 秒未返回或不一致时仅保留首页，显示固定错误，忽略迟到结果。入口取自已核对的本地快照。字段映射见[接口契约](API_CONTRACT.md)。

### 范围与就绪条件

- 分类定义和工具元数据都只在 JSON 中维护。正式 M1 的范围约束只允许 `json`、`timestamp` 两个稳定 ID，要求两者都存在且启用。负责人另行授权的内部验收构建使用同一校验器批准当前已实现的 V0.1 工具，但不改变正式 M1/G01 门槛。前端没有第二套批准名单；`supportsM1` 从受校验的 `since` 派生，未批准版本仍只能处于禁用状态。
- 实际入口须同时满足目录核对成功、属于 M1、`enabled`、`implemented` 及存在正式的[静态页面映射](../frontend/src/tools/toolPages.ts)。T005 时映射为空。T008 注册 JsonToolView，T009 通过独立预检后注册 TimestampToolView。业务绑定还必须由 Go 单独检查真实实现与权限。T005 只提供只读目录，未提供工具执行接口。
- 分类使用 `categories[].id` 关联 `tools[].category`，显示名由分类定义派生。受控定义可扩展人事、财务、行政、表格、文档等分类。新增分类不会启用工具或改变版本、业务权限。当前只有数据处理和日期时间的定义，界面不渲染空分类。候选方向未立项，不预建岗位权限、插件或办公功能。

### 界面与路由

[Vue 组合函数](../frontend/src/tools/useToolNavigation.ts)维护一份可用工具列表和单个活动工具。首页和侧栏共享列表，面包屑、选中态与当前组件从活动工具派生。路由严格匹配内部 ID，`home` 保留给首页。按 ID 查找静态组件，不拼接路径、不执行动态导入。重复进入同一工具保留同一组件实例。未知、禁用、缺页面、未就绪或非法参数回首页并给出固定提示，不回显原始值。抽屉导航仍关闭并恢复顶栏焦点。

采用内存路由，启动及刷新回首页，不读写 URL、hash 或浏览器历史，不支持外部深链和前进后退。测试就绪页面仅在 Vitest 中注册。实际 JSON 工具和时间戳转换须在 T008、T009 分别实现、获准后再登记静态组件并更新就绪状态，G01 实测双工具可用性。

## 5. 前端工作区

T003 提供桌面壳层，T005 在其上接入工具目录与路由。窗口客户区在 760 CSS px 及以下使用抽屉，桌面折叠偏好仅保留在本次会话的内存中。打开抽屉时工作区设为 `inert`，收起时抽屉设为 `inert` 并隐藏。Vue 更新 DOM 后再转移焦点。跨断点时仅恢复将失去可见控件的焦点。此交互不需要后端接口。下面列出的完整工作区能力仍按任务看板分期实现。

- AppShell 提供导航、顶栏搜索、主题、隐私状态和状态栏；ToolWorkspace 只接收注册表返回的已启用工具。
- sessionStore 为内存对象：当前工具、recentToolIds、当前任务代次和临时输入/输出。不得接入 localStorage 保存处理正文或搜索词；主题和收藏通过 settingsStore 调用配置绑定。
- 公共 [EditorPane](../frontend/src/components/editor/EditorPane.vue) 使用 CodeMirror 6 state/view/commands/lang-json，负责视口、行号、选择、撤销重做、复制、清空、滚动和状态。应用层保留未编辑原文，编辑后使用明确的行尾策略；混合行尾编辑会显示规范化提示，不把 CodeMirror 文档当作 JSON 转换器。
- [SplitEditor](../frontend/src/components/editor/SplitEditor.vue) 默认 50/50，分隔带 12px，拖动和键盘调整限于 30%-70%，700px 及以下上下堆叠。每个面板独立滚动，输出只读。`useOperationState` 以 generation 使输入改变、清空、取消、重复执行和卸载后的迟到响应失效，空字符串结果与无结果分开。
- CodeMirror 只负责显示和编辑，不解析后重新序列化 JSON。若可访问性、超长行或 WebView 表现不达标，才在后续评估 Monaco。T007 提供公共组件，T008 的 JSON 页面是首个正式使用方。分栏由编辑工作区宽度驱动，超过 256 Ki 个 UTF-16 码元时暂停高亮。
- JSON 页面经生成的 StartJson、CancelJson 和 GetJsonStatus 调用 [门面](../app.go)。[专用任务管理](../internal/jsonjob/manager.go) 关联请求、取消信号与单次完成事件，限制一个活动计算，终态只留 2 秒无正文摘要。[纯 Go 引擎](../internal/tools/jsonfmt/jsonfmt.go) 预计算深度及排版长度，以标准库校验语法，按原始 token 写出。细节见 [契约 §4–5](API_CONTRACT.md)。

## 6. Go 工具与任务

### JSON

internal/tools/jsonfmt 接收原始 UTF-8 字节，不转 map[string]any、float64 或 JavaScript Number。流程：

1. 先按 UTF-8 字节限制拒绝输入超限，并使用 utf8.Valid 单独拒绝非法 UTF-8；encoding/json 的 json.Valid 单独使用会接受字符串中的非法 UTF-8，不能作为唯一检查。
2. 用 json.Unmarshal 到 json.RawMessage 或等价保留字节的扫描器做完整语法检查。错误返回安全 code、字节偏移和行列；不把重复键当错误。
3. 通过保留原 token 的流式 scanner 生成格式化或压缩输出：字符串、数字字面量、键顺序、重复键和转义字节逐字保留；只删除字符串之外的无意义空白。输出 writer 在写入前后都检查预算，达到上限即返回 OUTPUT_LIMIT，不产生可复制的部分结果；输入预检返回 INPUT_LIMIT。
4. 深度、令牌数、输出预算和取消检查是独立保护。产品初始最大嵌套深度为 256：顶层标量深度 0，每进入 object/array 加 1，深度 256 允许，打开第 257 层返回 `JSON_DEPTH_LIMIT`。标准库 `json.Valid`/`json.Indent`/`json.Compact` 仅用于语法校验或受控小输入对照；有界 scanner 负责 token 级保真转换、checked preflight 和输出计量，不重写为 `map`，也不能在分配后截断。

验证重点：大整数、指数、负零、尾随零、重复键、转义、顶层标量、非法 UTF-8、深度上限和输入/输出分别超限。产品固定使用 256 的嵌套上限，而不是依赖 `json.Valid` 约 10000 的实现上限；超过支持范围时必须返回明确错误，不能以拒绝所有合法输入作为常规实现替代。

### 时间戳

internal/tools/clock 使用 time.Unix/time.UnixMilli 处理负数和毫秒，不用位数猜单位。固定偏移先严格验证总范围与分钟；UTC 和 UTC+08:00 使用明确固定偏移。Windows 启动时只读取注册表时区键，并用固定 Go SDK 的 CLDR 对照表映射到 IANA 区域。time.LoadLocation 读取对应规则，time/tzdata 提供离线数据。当前系统键无映射、动态夏令时显式禁用或读取失败时报告不可用。其他平台使用系统 time.Local，未完成 macOS 实测。时区变更后重启生效。

本地日期时间不能直接交给 `time.Date` 作为结论：Go 会对跳时归一化，并在回拨时选择一个偏移。算法把无时区字段视为“墙上时间”，使用 `time.ZoneBounds` 遍历覆盖该日期的完整时区区间，基于区间边界推导候选偏移和 UTC 时刻；每个候选再 round-trip 转回目标时区并逐字段比较年月日时分秒：

- 0 个候选：TIMESTAMP_LOCAL_GAP，提示修正或改用固定偏移；
- 1 个候选：唯一时刻，返回实际偏移；
- 2 个候选：`TIMESTAMP_LOCAL_AMBIGUOUS`，列出两个候选 timestamp、`offsetSeconds` 和 `offsetLabel`，只有用户选择 earlier/later 后才转换。实现不得用少量固定采样点替代区间遍历。

必须覆盖 New York DST、非整小时 DST、历史秒级偏移、跨日跳变以及年份 0001/9999 边界；规则缺失返回 `TIMESTAMP_ZONE_UNAVAILABLE`。在墙上时间前后 24 小时内遍历 ZoneBounds 的各个区间，按半开区间和日历字段精确比对，包含毫秒。实际规则与构建体积见 [TC-009](../evidence/20261223-win10-t009/TC-009/steps.md)。时间戳输入输出始终带单位；秒方向遇到毫秒精度时返回 `PRECISION_LOSS`，不静默取整。

## 7. 其他 V0.1 工具职责（只设计，不提前实现）

| 工具 | 首选执行位置 | 方案与边界 |
|---|---|---|
| Base64 | TypeScript 纯函数 | TextEncoder/TextDecoder({fatal:true})，标准字母表和填充；非法 UTF-8、输入/输出字节限值明确报错 |
| URL 组件 | TypeScript 纯函数 | 严格 UTF-8 百分号 scanner；仅 ASCII `A-Z a-z 0-9 - . _ ~` 原样保留，`! ' ( ) * +` 分别编码为 `%21 %27 %28 %29 %2A %2B`，空格为 `%20`；不把 `+` 当空格，不做整 URL 或表单解析 |
| MD5/SHA-256 | Go | crypto/md5、crypto/sha256 对 UTF-8 字节计算；结果带算法名；MD5 仅兼容校验 |
| UUID v4 | Go | crypto/rand 生成 16 字节，设置版本和变体位；随机失败报错，不复用旧值 |
| 正则 | 前端 Web Worker | ECMAScript RegExp，g/i/m 选项；worker 内限制 pattern/text、结果数和时间，超时直接 terminate；不执行用户代码或 PCRE 语法 |
| 文本差异 | 前端 Worker | 按 CRLF、LF、CR 识别逻辑行，末尾换行单列。diff-sequences 对齐行，返回行号、变更种类和行尾元数据。主线程先核容，Worker 复查。取消、超时、清空、切页和修改输入均终止 Worker |

M2 不能因工具简单而绕过统一状态、容量、取消和隐私约定。文件、网络、数据库和系统能力仍须独立审查。

## 8. 配置、隐私与日志

配置路径由 os.UserConfigDir() 加 DevBox/config.json 得到：Windows 通常位于 %APPDATA%/DevBox/config.json，macOS 位于 ~/Library/Application Support/DevBox/config.json。路径只作为默认策略，P05 在两平台实机确认；不写项目目录、临时目录或剪贴板。

    {
      "schemaVersion": 1,
      "theme": "light",
      "settings": {},
      "favoriteToolIds": ["json"]
    }

T004 使用单写入实例策略。部署路径按上文解析，测试用子进程将配置目录隔离在项目内。设置服务首次访问时持有同目录 `config.lock`，Windows 使用 LockFileEx，Unix 使用 flock，应用退出时释放。失去写入权限的实例仍能使用工具。配置读取上限 16 KiB，未知、重复、类型错误的字段或目录外的工具 ID 触发恢复。损坏时先保留原文件，用户主动修改后以同目录硬链接保留损坏文件，无法保留时拒绝替换。仅把校验后重新编码的前一有效配置写入 `config.json.bak`。Windows 使用同目录 MoveFileExW 替换且要求写穿，Unix 同目录 rename 后尽力同步父目录。

P03 设计要求包括进程内 `sync.Mutex` 串行写入，并使用 Windows named mutex、macOS lock file 或等效平台锁拒绝第二实例写配置。写入先创建同目录随机临时文件，写完后 flush/fsync、关闭，再执行平台安全替换；Windows 不把 `os.Rename` 单独视为原子保证，评估 `ReplaceFileW`/`MoveFileExW`；macOS 使用同文件系统 rename 并尽可能 fsync 文件及父目录。若严格安全替换不可保证，返回 `PERSISTENCE_UNAVAILABLE` 并保留旧配置。`.bak` 只包含主题、必要设置和收藏 ID，绝不包含正文、凭据或输入输出。恢复顺序为主文件 -> 备份 -> 默认配置。任何配置字段都拒绝未知大字段和换行注入。收藏只允许注册表中的工具 ID；最近使用与搜索词不落盘。

日志采用 Go slog 结构化事件，只记录版本、工具 ID、任务 ID、错误 code、字节数、耗时和平台，不记录输入、输出、请求参数、凭据或完整错误文本。日志级别和路径需在 P03/P04 决定；默认不启用持久化诊断日志。

## 9. 异步、取消与响应

长任务以 TaskID 和单调 generation 标识。前端在输入、选项、切页、清空和重试时递增 generation；完成事件必须同时匹配 task owner、generation 和当前工具，否则丢弃。后端通过 context.WithCancel 保存取消句柄，scanner/worker 每个可控批次检查取消；取消后释放缓冲、事件订阅和 worker。

前端在调用前检查 UTF-8 字节和输入上限；JS 到 Go 传输前拒绝未配对代理字符并返回 `JSON_INVALID_UTF16`，Go 后端再次检查 UTF-8，防止绕过 UI。JSON 输入与输出初始限制各为 4 MiB（等于上限允许，超过分别返回 `INPUT_LIMIT`/`OUTPUT_LIMIT`），最大嵌套深度 256：顶层标量为 0，进入每个 object/array 加 1，深度 256 允许，打开第 257 层返回 `JSON_DEPTH_LIMIT`。输出使用 checked preflight/有界 scanner，确认容量后才分配和发布结果，不能分配后再截断；超过上限不保留部分输出。业务 UTF-8 字节、bridge JSON 序列化/协议封装字节和峰值内存单独计量；8 MiB 只是待实测的初始观测预算，不是固定业务拒绝阈值。普通小任务可同步返回，但状态机仍需把旧结果置失效。

P04 设计基线（负责人已确认为初始目标，实测仍待执行）：JSON 输入/输出各 4 MiB、深度 256；Base64/URL 原文 1 MiB、编码串 4 MiB；摘要 1 MiB；正则表达式 2 KiB、文本 64 KiB、结果 1000 项、预算 1 秒；diff 单侧 256 KiB/5000 行、预算 2 秒；普通 10 KiB 文本转换端到端 P95 <= 200ms。JSON 取消请求后 100ms 内显示 cancelling、500ms 内后端终态为优化目标，2 秒内进入后端终态为初始硬目标；正常执行超时预算单独配置。bridge 8 MiB 只是待验证观测预算，不作为固定拒绝阈值。

## 10. 测试、构建与发布

| 层级 | 工具/命令 | 重点 |
|---|---|---|
| Go 单元 | go test ./...、go test -race ./...、go vet ./... | JSON 字节保真、时区候选、错误码、取消和配置恢复 |
| Go Fuzz | 在具体 package 执行 `go test ./internal/tools/jsonfmt -run '^$' -fuzz=FuzzJSON -fuzztime=...` | 非法 UTF-8、结构深度、重复键、边界大小；不得使用无法正确运行的多包通用 fuzz 命令 |
| 前端单元 | npm exec vitest run | 注册表过滤、会话代次、编解码、状态失效 |
| 绑定契约 | Go facade 测试 + Wails 绑定集成 | 参数解析、ErrorFormatter 边界、事件卸载、拒绝未知方法 |
| UI | npm exec playwright test | 离线、导航、键盘、主题、缩放、复制拒绝和不保存正文 |
| 安全/隐私 | 静态资源扫描、配置/日志标记探针、网络拦截 | 无外链、无遥测、无输入残留、CSP 和外部导航拒绝 |
| 平台 | Wails build；Windows/macOS 实机 | 编译、WebView、DPI、字体、快捷键、休眠/关闭恢复；编译不等于平台通过 |

Windows 目标至少需要 Windows 10/11、WebView2；本机 WebView2 159.0.4402.55 高于 Wails 预检 94，但本机 Win10 LTSC 不在 Playwright 1.66 官方支持矩阵。完整 UI 自动化应放在 Windows 11/Server 2019+ 和 macOS 14+ 设备；本机 Win10 只作额外兼容性观察。macOS 需要独立构建、Xcode Command Line Tools 和 WKWebView 实测。

## 10.1 P05 目标目录树（本阶段不创建）

```text
main.go
app.go
internal/app
internal/bindings
internal/config
internal/diagnostics
internal/errors
internal/tasks
internal/tools/catalog/catalog.json
internal/tools/jsonfmt
internal/tools/clock
frontend/src/App.vue
frontend/src/main.ts
frontend/src/layouts/AppShell.vue
frontend/src/components/editor
frontend/src/generated/toolCatalog.ts
frontend/src/tools/json
frontend/src/tools/timestamp
frontend/src/bindings
frontend/src/stores/theme
frontend/src/stores/session
tests/go
tests/frontend
tests/integration
tests/fixtures
build
scripts
```

目标目录树以 P05 最终 Wails 模板为准；P04 不创建正式源代码目录。

## 11. 关键数据流

~~~mermaid
sequenceDiagram
  participant U as 用户
  participant V as Vue Editor
  participant B as Wails Binding
  participant T as TaskManager
  participant F as Pure Tool
  U->>V: 输入/选择选项
  V->>B: Start(toolId, request, generation)
  B->>T: 校验大小，创建 context
  T->>F: 原始字节 + limits
  F-->>T: result 或 typed error
  T-->>V: 仅接收当前 task+generation
  V-->>U: 成功、错误、取消或超限
~~~

## 12. 未来扩展边界

V0.2 文件、代理和 cURL；V0.3 API/网络；V1.0 数据库、SSH、Git、插件和更新都不进入 M1 目录或绑定。任何联网、凭据、命令和插件功能须单独威胁建模、权限审查、许可证核验和负责人授权；不为这些版本预建通用插件系统。

## 13. P03 历史待确认清单（现状见任务看板）

1. 采用 Wails v2.17.3 + Go 1.26.12，还是先等待更明确的 Wails 维护线；本机 Go 1.25.5 需升级或使用受控工具链。
2. 是否接受 CodeMirror 6 作为 M1 编辑器，Monaco 仅作后备。
3. T009 已采用 time/tzdata 兜底。跨系统时区数据差异仍需平台验收。
4. 取消优化目标、正常执行超时和 bridge 安全预算的实测结果及是否调整。
5. Windows WebView2 使用 error 离线策略，完整 UI 验证迁移至 Win11；macOS 目标设备和最低系统版本。

P03/P04 文档阶段不提供可运行程序；负责人已确认 P03/P04 并授权 T001。T001 只验证初始化空壳和最小桥接，不实现 JSON、时间戳或后续工具。
