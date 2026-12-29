# DevBox API 契约

**P03/P04 契约基线 · 2026-12-21 · 已验收（实现待验证）**

本文定义前端工作区与 Go/Wails 后端之间的最小本地接口，不实现代码，不锁定 Wails 生成绑定的具体文件名。依据 PRD、UI 规范和 TECH_STACK。M1 只启用 JSON 和时间戳；其余工具沿用相同模型，待任务获准后扩展。

## 1. 契约边界

- 传输方式是 Wails v2 的本地绑定调用和本地事件，不提供 HTTP、WebSocket、CLI RPC 或远程服务。
- 前端只能调用本契约列出的应用方法；不暴露通用 Invoke(method, args)、任意 Go 函数、脚本执行、文件路径、进程启动或网络请求接口。
- M1 处理手动输入或粘贴的文本；后端不主动读取剪贴板、文件、环境变量、凭据或网络。
- 输入和输出在当前会话内使用。持久化只允许主题、必要设置和收藏工具 ID；最近使用为会话内工具 ID。只有本次用户主动执行产生的正常计算结果可经对应完成事件返回发起工作区。禁止在日志、诊断、持久化、状态查询或无关接口中保存或回显输入、输出、匹配片段、比较正文或凭据。
- 语言文本、字段名和错误 code 是稳定契约；面向用户的 message 可由前端本地化，不得让测试依赖中文句子。
- 前端输入变化、清空、切换工具或重新执行都会产生新的结果代次。过期结果不得覆盖当前工作区。

调用成功只表示契约层收到结构完整的响应，不表示产品功能或平台已经验收。当前实现及证据见 [TC-008](../evidence/20261223-win10-t008/TC-008/steps.md)。

## 2. 通用类型

以下为语言无关的 JSON 形状。Go 可以使用结构体，TypeScript 使用同名严格类型；不要用 any 或无界 map 代替。

### 2.1 标识与请求

| 类型 | 形状 | 规则 |
|---|---|---|
| ToolId | 非空 ASCII 字符串 | json、timestamp 等稳定 ID；不能由用户输入生成 |
| RequestId | 非空随机字符串 | 仅用于前端关联一次调用；不写日志，不含输入摘要 |
| OperationId | 非空随机字符串 | 仅异步任务使用；取消、进度和完成事件关联它 |
| Generation | 正安全整数 | 前端每个工具工作区单调递增；跨重启不持久化 |
| ByteCount | 非负整数 | 按 UTF-8 字节计算；不使用 JS 浮点数承载超出安全整数的大小 |

建议请求外壳：

    {
      "requestId": "req-local-opaque",
      "toolId": "json",
      "generation": 7,
      "payload": {}
    }

requestId 和 generation 由前端生成，已受理的请求原样回显。后端不得从 payload 推导日志标签或持久化键。

### 2.2 普通同步操作的响应外壳

    {
      "requestId": "req-local-opaque",
      "toolId": "timestamp",
      "generation": 7,
      "status": "succeeded",
      "value": {},
      "error": null,
      "meta": {
        "durationMs": 12
      }
    }

上述 value 外壳适用于普通同步操作。JSON 使用第 4 节的回执和 result 完成事件。同步 status 只能是 succeeded、failed、cancelled、rejected。成功时 error 必须为 null 且有 value；失败、取消或拒绝时 value 必须为 null，不得复用上一次结果。durationMs 可选，仅用于界面反馈，不含时间戳或输入内容。

### 2.3 错误对象

    {
      "code": "JSON_SYNTAX",
      "message": "JSON contains invalid syntax",
      "offsetBytes": 12,
      "line": 2,
      "columnBytes": 4,
      "retryable": false
    }

| 字段 | 必需 | 约束 |
|---|---|---|
| code | 是 | 稳定 ASCII 枚举；前端按 code 分支 |
| message | 是 | 不回显原文、凭据或完整输入；允许本地化 |
| field | 否 | 公开输入字段名，如 text、timestamp |
| offsetBytes | 否 | 从 0 开始的 UTF-8 字节偏移；后端错误定位只使用此单位 |
| line / columnBytes | 否 | line 从 1 开始；columnBytes 以该行 UTF-8 字节偏移从 1 开始。无法定位则省略，不伪造 0 |
| editorOffsetUtf16 | 否 | 前端由原始、已确认 well-formed 的字符串把 offsetBytes 转成 UTF-16 码元位置；后端不猜测 |
| details | 否 | 仅结构化安全信息，如 limitBytes、actualBytes、unit；禁止原文片段 |
| retryable | 是 | 是否可以不修改输入再次尝试；取消和超时通常为 true |

标准错误码：

| 类别 | code | retryable | 说明 |
|---|---|---:|---|
| 请求 | INVALID_REQUEST、UNSUPPORTED_OPERATION | 视情况 | 缺字段、枚举或版本；不执行副作用 |
| 容量 | INPUT_LIMIT、OUTPUT_LIMIT | 否 | details 给出实际字节和限制；不截断、不返回部分结果 |
| 任务 | CANCELLED、TIMEOUT、BUSY、RESULT_STALE、DUPLICATE_REQUEST、UNAVAILABLE | 前三项是 | 不产生可复制结果；过期响应由前端丢弃 |
| JSON | JSON_EMPTY、JSON_INVALID_UTF8、JSON_INVALID_UTF16、JSON_SYNTAX、JSON_DEPTH_LIMIT、JSON_UNSUPPORTED、JSON_INTERNAL | 仅 INTERNAL 是 | 不能把保真能力不足伪装成语法错误 |
| 时间 | TIMESTAMP_INVALID_INTEGER、TIMESTAMP_INVALID_DATE、TIMESTAMP_INVALID_UNIT、TIMESTAMP_INVALID_ZONE、TIMESTAMP_ZONE_UNAVAILABLE、TIMESTAMP_LOCAL_GAP、TIMESTAMP_LOCAL_AMBIGUOUS、PRECISION_LOSS、TIMESTAMP_RANGE | 否 | 非整数输入与精度损失分开；不静默取整、顺延或猜测 |
| 权限/存储 | PERSISTENCE_UNAVAILABLE、CLIPBOARD_UNAVAILABLE | 是 | M1 不要求后端剪贴板；设置保存失败不得误报成功 |
| 系统 | INTERNAL | 由实现决定 | 用户消息不包含堆栈、路径、环境变量、密钥或输入内容；详细诊断只能是脱敏开发记录 |

错误码集合可扩展，但已发布 code 不得复用为不同语义。未知 code 前端显示通用错误并保留重试/清除入口。

## 3. 工具目录与工作区状态

T005 新增只读目录查询。T001 的 `Greet` 仅作诊断。目录、设置和收藏读写通过 Wails 绑定。搜索词以及最近打开的工具 ID 在当前 Vue 窗口内处理。当前页面、焦点和窄窗抽屉状态仅保存在窗口内存中。

唯一来源是 `internal/tools/catalog/catalog.json`；Go 通过 embed 读取，受控生成脚本生成 `frontend/src/generated/toolCatalog.ts`。这些方法只传递工具元数据和 ID，搜索在前端基于目录执行，不把搜索词或输入文本送到 Go。CI 必须检查生成文件与 catalog 一致，前后端不得各自维护一份注册表。

| 方法 | 请求 | 响应 | 持久化 |
|---|---|---|---|
| GetToolCatalog() | 无 | ToolDescriptor[]，按源顺序返回全部受校验的元数据，含未就绪项 | 否 |
| GetSettings() | 无 | settings.Response，主题与桌面折叠偏好 | 读取允许的设置 |
| SaveSettings(request) | SettingsPatch | 通用响应，返回规范化设置 | 只保存白名单字段 |
| GetFavoriteToolIds() | 无 | 去重的 ToolId[] | 读取收藏 ID |
| SetFavorite(toolId, favorite) | 已启用的工具 ID、布尔值 | 已确认的收藏 ToolId[] | 只保存工具 ID |
| recentTools（前端） | 无 | 当前会话去重列表，最近打开在前 | 否，退出清除 |
| recordOpened(tool)（前端） | 工具 ID | 空成功响应 | 会话内 |
| clearRecent()（前端） | 无 | 空成功响应 | 清除会话列表 |

### 3.1 T005 只读目录

`(*App).GetToolCatalog() ([]catalog.ToolDescriptor, error)` 对应 Wails 生成的 `GetToolCatalog(): Promise<Array<catalog.ToolDescriptor>>`。Go 读取内嵌源，每次都返回独立切片，关键词也不共享。源文件必须是 UTF-8 JSON 对象，含 `categories` 和 `tools` 数组，分类对象恰有 `id` 与 `name`。各层拒绝未知或重复字段、缺失、空值、错误类型。分类 ID 唯一。工具字段除下表两个派生项外均必填。

| Go 字段 | JSON / TypeScript | 规则 |
|---|---|---|
| ID、Route | `id`、`route` | 两者相同且全局唯一。小写 ASCII 字母开头，后续为小写字母、数字或单连字符分段。保留 home，拒绝 URL 及路径 |
| Name、EnglishAlias、Description | `name`、`englishAlias`、`description` | 非空可显示文本，英文别名仅限约定 ASCII 字符 |
| Category、CategoryName | `category`、`categoryName` | 前者引用分类 ID，后者由该分类的 name 派生，不得手填 |
| Icon、Keywords | `icon`、`keywords` | 本地图标 braces 或 clock-3，非空关键词字符串数组 |
| Since、SupportsM1 | `since`、`supportsM1` | 版本为 M1、V0.1、V0.2、V0.3、V1.0 之一。后者为 since 等于 M1 的派生布尔值 |
| Enabled、Implemented | `enabled`、`implemented` | 独立布尔字段，分别表示当前范围批准和实现就绪。M1 仅 json 和 timestamp 为 enabled，T009 后两项均已实现并注册 |

整个目录校验失败时，Go 返回 nil 及固定错误 `CATALOG_UNAVAILABLE`，Wails Promise 拒绝，不返回部分目录或详细解析信息。前端加载时不展示工具。运行时元数据与生成快照不一致、调用失败或超过 5 秒未响应，保持首页并显示“工具目录不可用”。有效空入口显示“当前没有可用工具”。只读查询不授予业务调用权限。

T005 不接受外部深链。只有校验通过、批准且就绪、具备静态页面映射的条目才能显示和进入。无效的内部路由回首页，提示不包含参数。正式双工具可用性仍须通过 T008、T009 及 G01。

### 3.2 T004 设置接口和 T006 收藏

SaveSettings 只接受非空对象，字段限 `theme`（light 或 dark）和 `sidebarCollapsed`（布尔值）。允许单项补丁，拒绝未知字段、空值和类型转换，语言固定为简体中文。两项接口均返回 `{status, value, error, recovery}`。成功时 status 为 succeeded，value 含完整的两个偏好值，error 为空。recovery 在读备份或回退默认值时分别为 backup 或 defaults，正常时为空字符串。非法补丁返回 rejected 和 INVALID_REQUEST，配置不可用返回 failed 和 PERSISTENCE_UNAVAILABLE，失败时 value 为空。界面仅按固定状态显示提示，保存请求串行执行，新变更按字段合并。

T006 的 SetFavorite 接受目标状态，重复相同操作返回当前列表。读写失败拒绝 Promise，只返回固定错误码。配置服务使用与 SaveSettings 相同的锁、校验和写入流程。

SaveSettings 必须拒绝未知字段；不得把编辑器文本、搜索词、剪贴板内容、请求正文、匹配结果或凭据放入 Settings。收藏不存在的工具 ID 返回 INVALID_REQUEST，不创建幽灵入口。若本地保存不可用，返回 PERSISTENCE_UNAVAILABLE，界面仍可继续使用工具。

## 4. 同步与异步执行

### 4.1 固定调用模式

时间戳采用普通请求/响应；JSON 采用真实后端任务。不得按耗时猜测模式。

| 方法 | 任务 | 返回 |
|---|---|---|
| ExecuteTimestamp(request) | 时间戳与日期时间双向转换 | ApiResponse<TimestampResult>，绑定返回前完成 |
| StartJson(request) | 校验、格式化、压缩 | Receipt，受理时含 operationId、requestId、toolId、generation、status=accepted |
| CancelJson(request) | 取消指定 JSON 任务 | Receipt，status=cancelling 或已有终态，重复调用幂等 |
| GetJsonStatus(request) | 仅查询关联任务 | Receipt，返回运行状态或终态摘要，不含 result |

JSON 工作区创建时注册完成事件，销毁时仅调用该订阅的注销函数；每次调用前生成并登记 `requestId` 与 `generation`，再调用 StartJson。后端可以在 StartJson 返回 operationId 前完成极短任务，因此前端必须按 requestId/generation 接收并暂存提前到达的终态，待启动响应补上 operationId 后再关联；不得以“worker 返回后才启动”作为竞态保证。未取得 operationId 时的 CancelJson 以 requestId+generation 标识，后端在 accepted/running/终态索引中幂等处理。终态内存缓存只保留短时（自终态发布起 2 秒）且只保存状态、ID、错误摘要，不保存正文；重复事件、迟到事件和事件丢失均由 requestId/generation、operationId 和短时查询/清理规则处理。

### 4.2 JSON 任务状态机

StartJson 只接受就绪的 json。requestId 为 1 至 64 个 ASCII 字母、数字、下划线或短横线，generation 为正安全整数。活动中及终态保留期内相同 requestId 返回 DUPLICATE_REQUEST。每个应用实例只允许一个正在计算的任务，活动加短期记录最多 128 个，满时返回 BUSY，不排队。拒绝回执含 status=rejected、脱敏 error、空标识和零代次。调用者以原 Promise 关联拒绝。未就绪或关闭返回 UNAVAILABLE。

CancelJson 与 GetJsonStatus 取 {requestId, generation, toolId, operationId}。operationId 未取得时传空串，取得后校验四个字段。非法参数拒绝，索引过期或身份不匹配返回 RESULT_STALE。accepted 可进入 running 或 cancelling，执行结束后只发布一次 succeeded、failed、cancelled 或 timed_out。正常结果的 error 为 null，其余终态 result 为 null。

    devbox:json-completed({
      operationId, requestId, toolId: "json", generation,
      status, result: JsonResult | null, error: ErrorObject | null
    })

CancelJson 在 accepted/running 时进入 cancelling，向 context.CancelFunc 发信号；worker 在 scanner 写入批次和输出预算检查点观察取消。界面应在取消请求后 100ms 内显示 cancelling（优化目标），后端应在 500ms 内进入 cancelled/timed_out 终态（优化目标）；从取消请求起算 2 秒内必须显示取消状态并进入后端终态（初始硬性验收目标）。完成为 cancelled 后释放输入副本、输出缓冲、timer、事件关联和 cancel 函数。已处于 succeeded/failed/cancelled/timed_out 时重复取消返回原终态，不再次发事件。后端只有真的停止 worker 并释放资源后才能发 cancelled；前端不能仅忽略响应后声称后端已取消。正常执行超时预算与取消预算分离（T008 工作上下文 10 秒，独立于取消请求的 2 秒预算）；超时先 cancel，再等待 worker 退出，最终只发 timed_out 或 cancelled，不能返回部分结果。

计算返回后加锁定案。取消在定案前生效则丢弃输出，定案先完成则取消调用返回已有终态，界面明确提示先完成的结果已丢弃。每 350ms 查询一次，成功摘要到达后给在途事件 900ms。缺失正文提示结果传输失败并允许重试。正常等待 12 秒仍无可用结果时关闭本代并请求取消，取消等待超过 2 秒则提示无法确认，绝不以超时冒充取消。切页、清空、编辑及重试会失效旧代并对活动请求发送真实取消。程序关闭时取消活动上下文、停止计时器、清理索引并等待计算退出。

### 4.3 结果代次

generation 是防止竞态的必要字段，不是安全令牌。前端在以下动作递增它：执行、清空、切换工具工作区、输入/选项改变导致旧结果失效、取消后重试。后端回显但不负责决定哪个结果可见；若后端能检测到已取消代次，可返回 RESULT_STALE，否则前端必须丢弃。

### 4.4 T007 公共编辑器契约

`EditorPane` 的 `value` 是应用层字符串，`update:value` 返回完整当前栏文本。CodeMirror 内部文档统一使用 LF，仅用于编辑视图。未编辑内容通过适配层保留原始 CRLF、CR、LF 或混合行尾。混合行尾首次编辑时采用 LF 并发出行尾变化提示，禁止无声宣称原文保真。组件显示行数、UTF-16 码元数、UTF-8 字节数和行尾类型，并标记未配对代理字符；定位按原文 Unicode 码点累加 UTF-8 字节，再把 CRLF 和 CR 折成 LF，得到编辑器 UTF-16 偏移。未配对代理字符的统计按替换字符计，仅用于提示。

复制按钮只调用浏览器/WebView 的写入剪贴板接口，复制完整应用层字符串，不含行号、高亮或状态。接口拒绝时返回 `CLIPBOARD_UNAVAILABLE`，显示手动选择提示，不自动重试或读取剪贴板。空字符串是有效字符串，null 表示没有文本。选区复制采用 CodeMirror LF 文本，系统可能转换行尾。显式清空、外部值替换重建编辑状态，卸载销毁视图。

公共前端状态使用 `idle`、`running`、`cancelling`、`success`、`error`、`cancelled`。每个操作令牌携带 generation。输入修改、清空、取消、重试和切换页面都会使旧令牌失效，迟到或重复响应必须丢弃。T008 将令牌关联到 requestId 和 operationId，取消回执必须属于当前代。

## 5. JSON 专项契约

### 5.1 请求

    {
      "requestId": "req-1",
      "toolId": "json",
      "generation": 3,
      "payload": {
        "operation": "format",
        "text": "{\"z\":9007199254740993,\"a\":1e+30,\"z\":-0,\"n\":1.00,\"s\":\"\\u4E2D\\/文\"}",
        "indent": 2
      }
    }

operation 为 validate、format 或 minify。text 始终是字符串；禁止先在 JavaScript 中解析成 Number 或 Go float64。indent 当前只接受 2；是否允许用户选择缩进由 UI/架构另行确认，不得改变字符串内容。

前端先拒绝未配对 UTF-16，再按编码字节限制输入。Go 检查工具、请求身份与 operation/indent、输入容量、任务是否可受理，然后检查取消、UTF-8、JSON 空白、深度、标准库语法及输出容量。语法和深度同时错误时，预扫描检测到的第 257 层优先。EOF 的 offsetBytes 等于输入长度，CRLF 算一次换行。数字、重复键和转义均不解码。以 json.RawMessage 验证语法，按引号及反斜杠状态仅重排字符串外的四种 JSON 空白，先计算字节数，通过限额后按同一规则生成。扫描每 4096 字节检查上下文，标准库语法检查自身不可中断，返回后及定案时再次检查。校验模式不生成文本，不受格式化输出膨胀影响。

### 5.2 完成事件中的 result（以下为独立示例，输入为压紧的单键对象）

    {
      "operation": "format",
      "valid": true,
      "text": "{\n  \"z\": 9007199254740993\n}",
      "inputBytes": 22,
      "outputBytes": 27,
      "changed": true
    }

validate 的 text 必须为 null，只返回 valid 和必要的错误定位；format/minify 成功才返回完整 text。inputBytes 和 outputBytes 按 UTF-8 字节，不使用二进制截断。

### 5.3 保真约束

- 在确认的支持范围内，合法 JSON 必须保留大整数、数字字面量（包括 -0、1.00、指数形式）、键顺序、重复键和字符串转义。格式化只改变字符串外的布局空白；压缩只移除允许的布局空白。
- 重复键不能转换为 map 后合并；标准 map/普通 JSON 反序列化不符合此契约，除非保留原始 token 序列。
- 输入超限在解析/转换前返回 INPUT_LIMIT，原文仍由前端持有；输出预估或生成超过上限返回 OUTPUT_LIMIT，不得显示部分结果、截断或复用上次结果。
- 输入和输出按 UTF-8 字节计量，各自 4 MiB；等于上限允许，超过分别返回 INPUT_LIMIT / OUTPUT_LIMIT。顶层标量深度为 0，每进入一个 object/array 加 1，深度 256 允许，打开第 257 层返回 JSON_DEPTH_LIMIT。JS 到 Go 传输前拒绝未配对代理字符并返回 JSON_INVALID_UTF16；Go 再次执行 utf8.Valid 检查。
- 输出必须经过 checked preflight 或有界 scanner 后才分配并发布；不能分配后截断，也不能以拒绝转换替代支持范围内的保真转换。业务字节数（UTF-8 输入/输出各 4 MiB）与 Wails bridge 序列化字节数、协议封装和峰值内存分开计量。8 MiB 仅是原始测量预算，不是固定拒绝阈值；反斜杠、引号、控制字符、HTML 转义、封装和多次拷贝的最坏情况必须在 T008 实测后确定安全桥接预算。不得因暂定 bridge 预算拒绝本应支持的合法 JSON。
- 语法错误返回 JSON_SYNTAX，使用 offsetBytes、line 和 columnBytes；前端可在 well-formed 原文上换算 editorOffsetUtf16，不回显附近原文。空白输入用 JSON_EMPTY。
- 若实现无法满足上述保真，返回 JSON_UNSUPPORTED 只表示实现能力缺口；它不能成为合法支持范围输入的常规处理方式。本轮实测边界和限制见 TC-008。

## 6. 时间戳专项契约

### 6.1 请求

T009 的 ExecuteTimestamp 接受生成的 clock.Request，返回 clock.Response。仅就绪的 timestamp 可调用，requestId 遵循第 4 节长度和字符集，generation 为正安全整数。每次单独请求，Go 同步返回，前端用 Promise 等待。拒绝返回 rejected 和 UNAVAILABLE 或 INVALID_REQUEST。受理后回显身份，返回 succeeded 或 failed。前端忽略旧代响应，普通操作等待上限 5 秒。当前时间栏用独立请求刷新，仅在页面存活时发送当前 Unix 秒，不发送表单正文。

    {
      "requestId": "req-2",
      "toolId": "timestamp",
      "generation": 4,
      "payload": {
        "direction": "timestampToDateTime",
        "timestamp": "1000",
        "unit": "ms",
        "zone": { "kind": "system" }
      }
    }

direction 为 timestampToDateTime 或 dateTimeToTimestamp；unit 为 s 或 ms。时间戳使用十进制整数字符串，避免 JavaScript 安全整数限制。日期时间使用严格的 YYYY-MM-DD HH:mm:ss，可带 .SSS；不接受小数时间戳、隐式单位或自动进位。

zone.kind 为 system、utc 或 fixed。fixed 使用 offsetMinutes，范围为 UTC-12:00 至 UTC+14:00 且分钟有效；utc 等价于偏移 0。默认 UI 选择 system，服务端不能把缺省静默解释为按位数猜测单位。

反向输入字段 dateTime，正向字段 timestamp，只能提交相应方向的值。时间戳允许 ASCII 正负号及前导零，结果为标准十进制串。东八区快捷项发送 fixed 和 480。自定义输入先严格检查带符号的两位小时与两位分钟，Go 再检查 offsetMinutes 为 -720 至 840 的整数，其他模式不传该字段。年份范围以所选时区的日历年判断。

日期转时间戳在系统时区遇到夏令时：

- 不存在的本地时间（春季跳时）返回 TIMESTAMP_LOCAL_GAP，不能自动顺延。
- 重复的本地时间（秋季回拨）返回 TIMESTAMP_LOCAL_AMBIGUOUS 及候选时刻。每个候选同时提供 offsetSeconds、offsetLabel 和 timestamp；用户必须以 disambiguation 选择 earlier 或 later 后再次调用。
- utc 和 fixed 不应用夏令时。系统规则缺失或无法加载返回 TIMESTAMP_ZONE_UNAVAILABLE，不静默回退 UTC。
- 实现必须使用 time.ZoneBounds 遍历覆盖目标墙上时间的完整时区区间，生成候选 UTC 时刻并逐候选 round-trip 比较年月日时分秒；不得依少量固定点采样。P04 覆盖 New York DST、非整小时 DST、历史秒级偏移、跨日跳变及年份 0001/9999。

### 6.2 响应中的 value

    {
      "direction": "timestampToDateTime",
      "timestamp": "1000",
      "unit": "ms",
      "dateTime": "1970-01-01 00:00:01.000",
      "zone": { "kind": "utc", "name": "UTC", "offsetSeconds": 0, "offsetLabel": "UTC" },
      "precisionLost": false
    }

输出时间戳仍是字符串；日期时间响应包含实际 offsetSeconds 和 offsetLabel，支持历史秒级偏移。非整数时间戳输入返回 TIMESTAMP_INVALID_INTEGER；日期时间含非零毫秒而目标 unit=s 返回 PRECISION_LOSS，不静默取整；年份不在 0001..9999 返回 TIMESTAMP_RANGE。

失败时 value 为 null，不回显用户输入。歧义时 error.candidates 按时间升序提供 disambiguation、timestamp、offsetSeconds、offsetLabel。明确选择后在 payload.disambiguation 传 earlier 或 later 重新请求，未选择时无可复制结果。向非歧义输入附带选择会被拒绝。成功时 error 为 null，日期按单位显示秒或精确三位毫秒。offsetLabel 在历史偏移含秒时显示到秒。

### 6.3 V0.1 编解码契约（仅设计）

Base64 使用标准字母表和必要填充，URL 仅处理单个组件。URL 编码必须按严格 UTF-8 百分号规则实现：只有 ASCII `A-Z a-z 0-9 - . _ ~` 原样保留，`!`、`'`、`(`、`)`、`*`、`+` 分别编码为 `%21`、`%27`、`%28`、`%29`、`%2A`、`%2B`，空格编码为 `%20`。不得直接依赖 `encodeURIComponent` 的原样字符集合，不把 `+` 当作空格，也不解析整条 URL 或表单。该节不授权提前实现 M2 工具。

## 7. Wails 绑定与最小权限

建议只绑定一个应用服务对象或少量领域服务，不暴露文件系统、命令执行或网络客户端：

| 绑定类别 | 允许的方法 |
|---|---|
| 目录/设置 | GetToolCatalog、设置与收藏方法、会话最近方法 |
| 本地计算 | StartJson、ExecuteTimestamp，以及获准后的纯本地工具 |
| 任务控制 | CancelJson、GetJsonStatus（仅限第 4 节对应身份组合） |

绑定方法必须：

- 校验枚举、长度、UTF-8 和数值边界，再进入解析/计算；
- 返回结构化错误，不把 Go panic、堆栈、绝对路径或系统环境泄露给前端；
- 不记录原文、结果、凭据、请求 payload 或剪贴板内容；日志最多记录脱敏的 code、工具 ID、耗时和版本；
- 不主动联网、不读取任意文件、不执行输入文本、不访问系统剪贴板。复制由已确认的前端交互完成，若以后需要系统能力，单独立项；
- 设置持久化只接受白名单字段，使用单实例锁、同目录临时文件、flush/fsync 和平台安全替换；Windows 不把 os.Rename 单独视为原子保证。无法保证安全替换时返回 PERSISTENCE_UNAVAILABLE 并保留旧配置；主文件 -> .bak -> 默认值恢复，.bak 严禁正文；
- 使用上下文或取消信号时，取消只能终止当前操作，不能影响其他工作区或修改持久化状态。

## 8. 验证边界与测试计划输入

契约落地后至少需要以下测试，不在本文声称已通过：

1. Go 单元测试：错误码、UTF-8 字节计数、generation 回显/取消、JSON token 保真、时间戳秒/毫秒和 DST gap/ambiguous。
2. 前端适配器测试：未知错误 code、空 value、迟到响应、重复取消、清空后复制按钮禁用、无输入内容进入持久化。
3. Wails 集成测试：绑定方法清单、断网运行、设置失败、Windows 与 macOS 分别启动和窗口行为。
4. PRD 固定样例：9007199254740993、重复键、1.00、-0、字符串转义；时间 0 秒、1000 毫秒、-1 毫秒、系统时区跳时和回拨。
5. 容量测试：输入/输出恰好等于和超过 P04 确认的限制；超限无部分结果、无旧结果复用。正则和差异的预算由对应任务另订。

## 9. 待确认事项

| 编号 | 事项 | 影响 |
|---|---|---|
| A01 | Wails v2 绑定方法的最终 Go 包边界与生成文件位置 | P03 目录结构和 P05 初始化 |
| A02 | 同步返回还是所有工具统一异步事件 | Wails 调用接口、取消粒度、测试夹具 |
| A03 | offset 采用 UTF-16 码元、Unicode code point 还是 UTF-8 字节 | 前端光标定位和跨语言错误位置 |
| A04 | JSON 支持范围、保真解析器及输出预估算法 | F01 不得以拒绝替代保真 |
| A05 | 系统时区数据库、DST 历史规则和平台差异 | F02 的 gap/ambiguous 可行性 |
| A06 | D06/P04 的具体输入输出容量、超时和取消截止时间 | INPUT_LIMIT、OUTPUT_LIMIT、TIMEOUT |
| A07 | 设置文件路径、原子写入、损坏恢复和权限 | D04 最小持久化 |
| A08 | 前端复制是否始终使用浏览器/Wails runtime API | CLIPBOARD_UNAVAILABLE 是否需要后端绑定 |

在 A01 至 A08 明确前，不初始化正式接口实现；原型中的按钮和模拟结果不能视为本契约的实现证据。

## 10. 依据

- PRD F01/F02、N01-N06（PRD.md）
- UI_DESIGN 交互、状态与隐私规范（UI_DESIGN.md）
- TECH_STACK 版本、Wails v2、测试及许可证核验（TECH_STACK.md）
- [Wails v2 官方文档](https://v2.wails.io/docs/)
- [Wails v2 绑定入门](https://v2.wails.io/docs/gettingstarted/first-app/)
- [Go context 包](https://pkg.go.dev/context)

以上链接和需求只作为设计依据；官方 API、平台支持和实际依赖须在 P05 依授权执行时再次核对。
