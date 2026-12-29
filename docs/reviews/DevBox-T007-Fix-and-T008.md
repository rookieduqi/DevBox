# DevBox T007 审查与 T008 JSON 工具开发任务

日期：2026-12-23。适用交付：DevBox-T007-Review.zip。本文为审查意见和待负责人授权的开发任务，不自动授权执行或验收。

## 1. 审查结论与证据

T007 **有条件通过**：公共组件、依赖锁定、基础文本处理与状态机制已实现；需要修复下列具体问题，并通过真实编辑器集成验证。建议不再单独开启 T007 反复交付，将修订与 T008 合并执行。T005 已在项目 TASKS/HANDOFF 中记录负责人验收；T003 仍有条件通过，G01 待验证事项不得丢失。

本次独立检查：ZIP 完整，280 个文件；与 T005 对比新增 37、修改 13、删除 0；包内 279 项摘要和 TC-007 27 项摘要全部一致；package.json 与 lockfile 直接依赖一致（205 条 packages 记录含根）；Go 格式与 4 个原型 JS 语法通过。在 Linux Go 1.23.2 的临时独立模块执行 app、catalog、cataloggen 三个包测试通过；使用本地 tsc 和 Node 对 textMetrics.ts 独立执行 11 项断言通过，包含换行、UTF-8、代理字符、4 MiB 文本字节计量。未执行完整 Wails 工程构建（Go 1.26.12 工具链无法下载）、Vitest 或 Windows WebView 实测。

Codex 证据：5 个 Vitest 文件、54 个测试通过；typecheck、race、build、verify 退出 0；生产依赖 npm audit 0，完整开发依赖 2 high + 4 moderate（既有测试链，须保留风险及原始记录）；EXE 9,921,536 字节，SHA-256 2E0BCAB0C0B8F0FCFFA1EDF8AFC2B2D6A383A3BA25412344D565A4F46EAAA8FA，两次构建摘要相同。截图与原生回归只验证 T005 空首页，不证明编辑器实际渲染、滚动、剪贴板或性能。4 MiB 单测仅测试字符串指标，不能代表交互性能。保留 Windows 11/macOS、DPI、WebView2 缺失、IME、读屏、外联和人工验证记录。

## 2. T007 修订（与 T008 合并）

### E01 真实 JSON 语法高亮
`frontend/src/components/editor/EditorPane.vue` 的 languageExtension 仅返回 json()，未配置 syntaxHighlighting/highlight style，不能将 JSON 解析支持或行号等同于真实 token 高亮。按锁定的 CodeMirror 版本验证后，引入合适的 syntaxHighlighting(defaultHighlightStyle 或符合 UI token 的自定义 HighlightStyle)。如果直接使用 @codemirror/language 等包，明确声明直接依赖、固定兼容版本并更新锁文件，遵守授权规则；勿盲目升级。普通文本不应显示 JSON 语法颜色。验证真实 DOM 的 token 样式、非法 JSON 的可编辑性、浅色对比度及大文本降级策略。禁止为高亮解析结果而改写输入。

### E02 分栏响应式一致性与可访问性
`SplitEditor.vue` 按 workspace.getBoundingClientRect().width <= 700 禁止指针拖动；`editor.css` 使用 viewport @media(max-width:700px) 切换上下布局。侧栏存在时两者可不一致，例如窗口 900px 而工作区不足 700px，仍显示左右栏却无法拖动。统一按实际工作区宽度或同一明确的布局状态决定 CSS 与交互，使用 ResizeObserver/container query 等适当方案。上下堆叠时隐藏或禁用没有实际作用的分隔带和键盘入口，不声称支持行方向拖动。双栏分隔带明确 aria-orientation=vertical、30–70%（按可分配宽度计算），默认 50%，支持指针、键盘、复位、焦点及 pointercancel/lostcapture/blur/unmount 清理。测试侧栏展开/折叠导致跨断点、760/900/1024/1280px 窗口、边界 700/701 工作区、独立滚动、长行和短窗，不能仅测 jsdom 属性。

### E03 结果存在性、复制及编辑器生命周期
SplitEditor 当前 outputValue 只能表达 string，空字符串与无结果不能区分，且 idle/error/cancelled 状态下没有可靠的独立复制门槛；outputReadOnly=false 时也没有向上转发 update:value。按实际需求保持输出只读或完整实现受控更新，避免无效配置。明确 null/hasResult 与合法空字符串不同；没有有效当前结果、运行、取消、失败、输入/选项改变时不得复制旧输出，不能仅靠文本 truthiness 判断。校验模式只有结论无可复制文本。清空输入/输出、切页、失败和重试状态须符合 PRD。剪贴板异步 resolve/reject 与卸载、输入变化竞态需要保护；旧状态不得覆盖新页面。验证实际选中复制与按钮完整复制的换行策略，若平台剪贴板规范化行尾须如实说明，不冒称 OS 字节级保真。动态 readOnly/disabled 变化同步 aria-readonly 等可访问属性；焦点监听应在真实 content 或 focusin/update.focusChanged 上正确生效。明确 undo/history 策略，程序化父值替换不得产生回写循环、意外恢复旧输出；显式清空/切页应按隐私要求清除对应历史及引用。测试真正的 CodeMirror transaction（不是只测试纯函数），尤其混合行尾编辑提示、撤销、粘贴、父值替换、未配对代理字符与末尾换行。未配对代理字符的 UTF-8 字节统计若使用 TextEncoder 替换规则须标明，禁止传入 Go 后静默替换。

### E04 generation 与真实取消
`useOperationState.ts` 已能拒绝旧 success/fail，但没有自身 scope disposal，cancel() 也无 token 约束。T008 接入时明确生命周期清理及与任务 ID 的关联；旧取消确认不得取消新任务；切页/卸载时注销事件监听、使旧 generation 失效并按契约请求后端真实取消，不能只丢弃前端结果。补充取消后立即重试、迟到取消确认、重复终态、同步事件提前到达、卸载的可控 Promise 测试。

### E05 实际编辑器验证
建立仅开发/测试可访问的独立 fixture，或使用 T008 集成页面做真实验证，不注册模拟生产工具。实际浏览器与 Wails WebView 分开记录。测试 JSON 高亮、真实输入、分栏拖动、复制、清空、行号与滚动、Unicode、IME（可用时）、4 MiB 长行和多行（高亮、初始化、编辑、复制、峰值内存）。明确未执行项。正式 T007 需满足 TC-007；负责人可明确授权将非阻断平台/人工项延期到 G01，但不能虚报通过。核心编辑器、结果保真和实际 T008 集成问题不得借延期放行 G01。修订完成且基础检查通过后可开发 T008 集成验证，不要求循环等待一个没有真实工具入口的空壳；任务状态保持真实。若核心技术方案无法实现，报告阻断并停止。

## 3. T008 范围与架构

阅读 AGENTS、PRD F01/W03/N03/N05、UI_DESIGN、ARCHITECTURE、API_CONTRACT、TEST_PLAN、ACCEPTANCE_MATRIX、TASKS 以及本文件。只开发 JSON 工具，保留 T009 未开始，保持 M1/G01 和未来办公工具范围不变。不引入服务端 HTTP、数据库、通用脚本接口或插件系统。

建议目录（可按实际架构调整）：
- internal/tools/jsonfmt：纯 Go JSON 校验、格式化、压缩、错误与边界控制。
- 适量 internal/task 或 JSON 专用任务管理：context cancellation、任务 ID、终态与清理；避免过度泛化。
- app.go / 对应 facade：Wails StartJson、CancelJson 和必要的受限终态查询；校验工具就绪与请求范围。
- frontend/src/tools/json/：JsonToolView.vue、类型/绑定适配、异步事件管理及测试；复用 EditorPane/SplitEditor/useOperationState。
- internal/tools/catalog/catalog.json、cataloggen、toolPages：唯一来源与静态真实页面映射；生成文件不手改。

## 4. Go JSON 引擎

操作 format、minify、validate，当前缩进仅 2 空格。严格 JSON，包括顶层标量；不做 JSON5、自动修复、提取、排序、去重或其他版本功能。使用标准库语法校验/词法行为与有界、可取消 scanner 或等效方案，说明正确性。不得用普通 map、float64、JSON.parse/stringify 重新序列化。仅改变字符串外 JSON 空白；保持大整数、1e9999、1e+30、-0、1.00、重复键、键顺序、原始转义（\\u、\\/、\\\\ 等）。空输入/纯空白 JSON_EMPTY；严格区分合法 Unicode 文本、字面量未配对 UTF-16 代理字符（JS 传输前 JSON_INVALID_UTF16）、JSON 内部转义形式及 Go 非法 UTF-8（utf8.Valid，JSON_INVALID_UTF8），按现有 PRD 支持范围和语法规则测试，禁止静默替换。

- 输入输出各 4 MiB（4,194,304 UTF-8 字节），等界允许，超过 INPUT_LIMIT/OUTPUT_LIMIT。输出有界生成或 checked preflight，避免深层排版无界膨胀，失败不返回部分结果。最大深度 256（标量 0，打开第 257 层 JSON_DEPTH_LIMIT）。限制与语法错误优先级应一致并文档化。
- 使用稳定错误码和脱敏 message；JSON_SYNTAX 的 offsetBytes 从 0 起，line/columnBytes 从 1 起，处理 EOF、中文/emoji、CRLF/CR/LF。前端将原始 UTF-8 字节位置映射到 CodeMirror LF 文档 UTF-16 偏移（不可仅按原始 UTF-16 下标直接定位），定位越界安全处理。不能回显正文。
- Go validate 成功 text=null；format/minify 成功返回完整 text 和正确 inputBytes/outputBytes/changed。严格区分空值、失败和无结果。参考 API_CONTRACT §5，统一错误对象示例 column 与 columnBytes、响应外壳与事件字段；修订 §1 中“不得回传正文”与正常授权计算结果的冲突：仅允许本次正常结果回到对应工作区，不允许日志、持久化、诊断和无关接口回传正文。
- 使用独立测试和 Fuzz（按具体 package/Fuzz 函数），比较字符串外 token/原始字面量；测试幂等性、随机合法/非法输入、并发、取消、精确边界、深层膨胀。避免将敏感文本放入证据。

## 5. Wails 真正异步任务与契约

按 API_CONTRACT §4/§5：StartJson 返回 accepted 及 operationId、requestId、toolId、generation；提前注册完成事件 devbox:json-completed，处理完成早于 Promise resolve 的竞态。取消允许 operationId 尚未获得时按 requestId+generation 关联，验证身份组合且幂等。定义重复 requestId、非法/未知 ID、并发上限和背压（建议单 JSON 活跃任务或明确的小上限，禁止无界 goroutine/任务队列）。使用 context、可观察取消的处理检查点及清理机制，终态仅一次；取消先于完成/完成先于取消两种竞态均有明确语义。后端 worker 真正退出后才报告 cancelled/timed_out，释放输入输出、定时器、上下文与任务索引，应用关闭时清理。

目标：取消 100ms 内 UI cancelling、500ms 内后端终态（优化目标），从请求起 2s 内 UI 取消状态及后端终态（硬性目标）；正常执行初始候选 10s，与取消预算分离。实际测量再确认，禁止凭假定通过。

明确终态查询方法及有限 TTL（初始约 2s），状态/ID/安全错误摘要缓存不含正文。若成功事件丢失而正文已释放，状态查询不能冒充恢复了正文：提示结果传输失败并允许重试，不可显示空成功或无限等待，不引入隐式持久化。需额外调整契约时先记录具体选择。前端注册/注销监听应限定本工具，不清除其他订阅。校验 ready 工具权限、字段枚举和 ID 长度，不暴露任意调用/文件/网络接口。拒绝禁用、未批准工具执行。

## 6. JSON 页面与启用门槛

按 P02 JSON 原型和已验收浅色规范实现真实页面：标题与说明、格式化/压缩/校验、清空、复制、取消、输入输出双栏、状态/错误、行号与错误定位、字节数和已确认容量/缩进。禁止虚假结果。保留输入在失败时供修改；修改输入/选项、重复执行、清空、切页使旧结果不可复制，必要时取消后端任务。复制只在有有效当前结果时可用。空校验结果不等于无执行状态。避免重复触发、长文本阻塞和粘贴截断。

先在明确的开发测试环境验证真实页面与真实 Wails 绑定，不能用生产可见假入口。正式启用须真实功能完成、TC-008 相关检查通过并获负责人明确批准；如果负责人本轮同时明确授权条件启用，可在满足条件后将 JSON implemented=true，更新唯一 catalog.json、运行生成器、注册静态真实页面并回归首页/侧栏；否则保持正式入口关闭，提供本地集成验收方式及启用变更说明。不得让后端 readiness 拒绝所有真实集成测试，可采用受控测试构建/fixture，不能增加运行时绕过生产守卫的公开开关。时间戳仍 implemented=false，未来分类不显示。不要把工程审查当作实机验收。

## 7. TC-007 / TC-008 测试与证据

执行 scripts/doctor.ps1、check.ps1、test.ps1（含适用 race）、build.ps1、verify.ps1，必要依赖下载先授权。记录 Go / Node / Wails / 前端版本和锁文件。测试引擎、契约、绑定、事件、UI、目录生成及 T003/T005/T007 回归。原始日志与结果汇总均保留。开发依赖审计 2 high/4 moderate 的既有风险单列：复核实际受影响范围，不擅自大版本升级或删除测试；如新增安全风险单独报告。

真实 Wails 端到端测试：4 MiB 输入、4 MiB 输出等界与超界；含大量反斜杠、引号、控制字符/HTML 字符、非 ASCII 的序列化膨胀；分别记录业务字节、桥接序列化/协议字节（无法直接测量的注明估算范围）、峰值内存及延迟。8 MiB 不是固定业务拒绝阈值，不能降低 4 MiB 合法输入/输出支持范围。预热 3 次，正式 20 次，普通 10 KiB 文本端到端 P95≤200ms 目标，记录 p50/p95/max，设备、方法及样本。测量取消、导航、响应和连续任务资源释放。真实 4 MiB 编辑器挂载、滚动与复制必须另行测量；不可用 jsdom 或纯函数指标替代。生成脱敏截图（JSON 格式化、压缩、校验、语法错误、窄窗），使用合成样例。真实外联、断网、DPI、IME、读屏与不同平台按实际情况标记；G01 前的原延期项继续保留。不要关闭用户网络或改系统设置而未经授权。

## 8. 交付与停止条件

- 更新 TASKS、HANDOFF、AGENTS、API_CONTRACT、TECH_STACK（若新增依赖）、TEST_PLAN、ACCEPTANCE_MATRIX 及 README（如需要）；修正 TEST_PLAN 历史链条中 T005 待验收的过时当前状态，保留历史原始日志。
- T007 修订逐项列代码文件、测试及真实结果；T007 若实际集成验证通过且负责人授权则记录验收，否则保持有条件/待验收，列待验证事项和补测责任/节点。T008 代码完成标记待验收，不自行宣称 G01 通过。
- 生成 DevBox-T008-Review.zip，白名单包含最新源码、任务审查文档、测试、锁文件、必要资源及脱敏 TC-007 补充/TC-008 证据、实际运行截图。排除 .git、node_modules、工具链、缓存、EXE、旧 ZIP、凭据和真实数据。所有文件最终写入后生成摘要，逐项校验压缩包内清单。记录 EXE 本地路径、构建时间、大小、SHA-256、实际启用状态和人工体验步骤。
- 遇到无法解决的 T007 核心阻断先报告，交付 DevBox-T007-Fix-Review.zip；不要用反复重新打包代替修复。
- 不执行 T009、M2、G01 或办公工具开发；不修改全局工具链，不擅自提交/推送 Git，不伪造测试。完成后停止，等待审查。
