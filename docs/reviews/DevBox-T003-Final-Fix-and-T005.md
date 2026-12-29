# DevBox T003 修订复核与 T005 执行任务

审查依据：`DevBox-T003-Fix-Review.zip`，与 `DevBox-T003-Review.zip` 比较；原任务文件 `docs/reviews/DevBox-T003-Fix-and-T005.md` 仍有效。本文件补充并细化其验收门槛，不扩大 V0.1 范围。

## 1. 审查记录

- ZIP CRC 正常，167 个文件；相对上一包新增 10、修改 16、删除 2（未使用的 Nunito 字体及其 OFL 文件）。
- 最新 package-manifest.txt 的 166 个条目从 ZIP 独立复算全部一致，除清单自身没有未列入文件。
- ZIP SHA-256：`193a3f2c4fec42312263539d4017881742517f87703079dc54af7fb073ab7fc9`。
- Linux Go 1.23.2 隔离执行 `GO111MODULE=off GOTOOLCHAIN=local GOPROXY=off go test -count=1 -v app.go app_test.go`，4 个 Greet 子用例通过；gofmt 检查无输出，4 个原型 JS 语法检查通过。
- Codex 记录 doctor/check/test/test -Race/build/verify 均退出 0，Vitest 3 文件 10 用例通过。未在 ChatGPT 环境独立运行 Windows、PowerShell、完整 Wails 构建或 Vitest（缺少目标工具链/依赖环境）。
- Codex 记录重建 EXE 为 9,885,184 bytes，SHA-256 `E9F42A5B4BFA5378C8A6ECB354BBCC07A31597CEB39DB59E57EDC47192D6CB82`；包内无 EXE，不能独立验证其哈希。
- 已查看 `evidence/20261222-win10-t003-fix/TC-003/screenshots/` 中两张由 Codex 报告为 Win32 PrintWindow 的实际窗口图：宽窗及窄窗关闭态。未取得可靠打开抽屉截图。未验证真实焦点遍历、DPI、网络拦截、Windows 11、macOS 和 WebView2 缺失。
- E01/E02 已实质修订，E03 基本满足；不要重做 T002。T003 仍待负责人验收，T005 未开始。

## 2. T003 最后一轮局部修订

只修复以下明确问题，不重新设计首页，不扩大任务范围。

### F01 响应式折叠状态

`App.vue` 根节点无论宽窄均应用 `is-collapsed`，而 `style.css` 的 `.is-collapsed .brand-name, .is-collapsed .nav-label` 优先级高于窄窗 `.brand-name, .nav-label` 规则。复现：宽窗折叠侧栏→缩到窄窗→打开抽屉，标签可能隐藏。把桌面折叠样式限定于桌面，或显式保证窄窗标签显示，保留宽窗原有折叠偏好。测试宽→窄→宽、打开/关闭抽屉及名称可读性。

### F02 模态抽屉隔离和焦点恢复

`AppSidebar.vue` 已在关闭时设置 inert，在打开时声明 aria-modal；但 `App.vue` 的背景 workspace 未 inert，遮罩是独立可聚焦 button。Tab 循环只处理首尾焦点，不能防止外部程序化聚焦、辅助技术或背景控件被操作。要求抽屉打开时背景不可聚焦/操作；遮罩可鼠标关闭但不能造成额外 Tab 泄漏，Esc、内部按钮、导航和遮罩关闭均恢复可见触发器。不要使用 aria-hidden 隐藏仍持有焦点的节点。确保打开、关闭的 DOM 更新与焦点设置顺序正确。`closeDrawer()` 不能仅依赖 activeInSidebar，因为遮罩可能取得焦点。窄窗→宽窗时若焦点位于即将隐藏的 header-toggle 或被移除的遮罩，恢复到可见控件；宽窗→窄窗若侧栏焦点即将隐藏，恢复至顶栏按钮。不得无条件抢走正常桌面内容的焦点。

`isEditableTarget` 应兼顾 contenteditable 后代、编辑器内部输入、IME 和 repeat；不得吞掉应由编辑器处理的 Ctrl/Cmd+B。保持全局监听清理。T005 将增添导航项，焦点逻辑应适用于动态可用控件，不引入复杂通用框架。

### F03 实际验证与阶段门槛

补充 F01/F02 的前端测试，区分 jsdom 属性/焦点模拟与原生 WebView 行为；检查遮罩关闭、反向 resize、折叠后窄窗文字、背景隔离。使用独立测试夹具验证长内容和侧栏滚动，不在正式首页添加假工具。重新执行适用的 check/test/build/verify。尽可能提供真实宽窗、折叠、窄窗抽屉打开/关闭截图，记录客户区尺寸与外框尺寸的区别。不能获取的原生证据明确记录，不伪造。

负责人需实际运行本次修订后的 EXE，确认启动/关闭重启、宽窗折叠、窄窗打开/关闭、快捷键、焦点、布局与断网启动。没有实际确认，不得将 T003 标记已验收。对未验证的 DPI、目标平台、网络拦截、辅助技术等，按测试计划判断是否属于本任务强制项；强制项不能自行延期，必须取得负责人明确授权并记录后续测试责任。不要擅自调整系统显示/网络设置或卸载 WebView2。

若尚未确认，生成 `DevBox-T003-Final-Review.zip`（含真实测试证据和最新 EXE 哈希），停止等待负责人。若本次修订确实通过人工验收且获得 T005 授权，进入第 3 节。原有项目文件中已保存的 `DevBox-T003-Fix-and-T005.md` 第 4、5 节继续适用。

## 3. T005 工具注册与路由

仅开发目录机制、启用门槛及受控路由。禁止提前实现业务或 M2；无新运行时依赖。此前已批准的目录和路由架构不推翻。

### 3.1 唯一目录源与可扩展字段

- `internal/tools/catalog/catalog.json` 唯一元数据来源，Go embed 加载；从它确定性生成 `frontend/src/generated/toolCatalog.ts`。提供生成和只读一致性检查命令（优先 Go 标准库）；普通检查不自动改文件、不下载依赖。明确 Go 和 TS 的字段映射、返回契约及错误策略，生成 Wails 绑定，不手工改绑定。
- 字段：稳定 ID、名称、英文别名（按 API_CONTRACT）、category、icon、keywords、route、since、enabled、implemented（或等价就绪字段）、description；supportsM1 可明确派生，不维护矛盾的第二份白名单。与现有契约有差异须同步文档。ID/route 唯一且受控；校验未知字段/类型/缺失、重复、非法路径、外部 URL、图标及版本。禁止动态执行、任意 URL 或任意路径 import。
- 当前批准 M1 范围仍只有 json、timestamp，enabled=true、implemented=false；生产可见、可进入和可调用的业务能力须满足批准范围、就绪且已注册正式页面。T005 正式应用仍然可以是空首页。真实 JSON/Timestamp 实现并获准后才更新就绪字段。目录配置不得代替 Go 侧的实际业务权限检查。
- 新增人事、财务、行政等方向仅为产品规划候选。category 使用稳定机器 ID 与显示名称分离；允许通过有明确校验的受控分类定义将来增添类别，不把五个既有类别散落硬编码到多个页面。保留 category 与工具 ID、版本、就绪状态的独立性。未来可扩展 office/documents/spreadsheets/hr/finance/images 等分类，当前不要求加入实际目录，不显示空分类或假工具，不创建岗位权限系统、动态插件系统或新增版本开发任务。未来分类和版本号以负责人确认的产品规划为准。
- 若负责人明确授权记录扩展方向，可单独新增 `docs/planning/PRODUCT_VISION.md` 简短记录候选方向（数据表格、文档、图片、行政、人事、财务、运营）；标注未立项，不覆盖现有 ROADMAP/PRD/TASKS，不修改 M1/G01 门槛。默认只在本任务设计说明中记录扩展点，不额外创建规划文档。

### 3.2 路由与界面

采用 Vue 组合式 API 和单一活动页状态，不引入 Vue Router/Pinia。首页、侧栏、面包屑与选中状态均从同一目录/路由状态派生。由静态页面映射控制允许进入的页面，不支持字符串动态 import 或外部 URL。未知、禁用、未就绪、缺页面、非法路径一律安全回首页并给出不含原始敏感输入的反馈。选择内存或 hash 路由并记录语义；如使用 hash，测试刷新、返回前进和无效 hash；如不用则明确外部深链不支持。保留 T003 响应式及焦点行为。只读 `GetToolCatalog` 按契约暴露元数据，若运行时同时读取生成目录与 Go 目录，失配或获取失败时安全拒绝，不静默扩大可用范围。

### 3.3 测试和验收

- Go：目录解析/损坏输入、字段类型与唯一性、严格内部路由、未知分类/图标、M1 范围与就绪门槛、返回副本不可修改全局目录。
- 生成器：确定性、过期 TS 检出、坏源文件非零退出、只读检查不改写。纳入工程检查。
- 前端：合成 ready 目录及测试页面验证合法进入、无效回退、首页与导航同源、选中和面包屑、重复进入、空目录、未就绪/未知/禁用/未来工具拒绝、运行时不一致时安全失败（如适用），焦点回归。测试夹具不得打进生产。
- TC-005 目录范围与实际可见工具的验收必须区分。M1 允许集合严格为 json/timestamp；T005 未就绪两项均不应出现真实可用入口。T008/T009 完成后和 G01 才验收两个真实工具可用性。将此口径同步到 ARCHITECTURE/API_CONTRACT/TEST_PLAN/ACCEPTANCE_MATRIX。若与已有强制条件冲突先取得负责人确认。
- 实际执行 doctor/check/test/必要的 -Race/build/verify；记录命令、退出码、测试数、目标环境、真实桥接与 mock 区别。提供最新 EXE 路径、字节数、哈希及实际截图（如可获取）。

## 4. 交付及停止

- 保留本文件于 `docs/reviews/DevBox-T003-Final-Fix-and-T005.md`，在 HANDOFF 引用，不能仅分析或重新打包。
- 更新必要的 TASKS、HANDOFF、README、AGENTS、架构/接口契约及测试文档；历史证据保持原样。记录负责人实际确认与延期项，未确认不得声称确认。
- T003 未通过：仅提交 `DevBox-T003-Final-Review.zip`。T003 已验收且 T005 已执行：T005 标记待验收，提交 `DevBox-T005-Review.zip`。
- 白名单打包项目自有源码、生成器、生成文件、锁文件、文档、配置、脱敏证据、必要本地资源及许可；排除 .git/.tools/node_modules/dist/EXE/历史 ZIP/凭据/用户数据。最后生成 SHA-256 清单（除自身），从 ZIP 复算后不再修改被覆盖文件。
- 禁止提前执行 T007/T008/T009、M2 或办公工具，不安装 CodeMirror，不新增数据库、服务端框架、插件，不升级核心依赖、不修改全局环境、不擅自提交推送 Git。遵守现有额外权限和网络审批。完成后停止，等待审查。
