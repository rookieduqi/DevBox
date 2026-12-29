# DevBox 技术风险与验证方案

**P03/P04 修订基线 · 2026-12-21 · 已验收（工程风险仍待验证）**

本文件区分只读检查已观察到的事实、负责人已确认的设计约束和仍需工程/平台实测的结论。阶段验收不等于风险关闭或功能验收。

## 1. 风险等级

| 等级 | 含义 | 规则 |
|---|---|---|
| R0 阻断 | 静默损坏、外发数据或核心流程失效 | 停止对应实现/发布，修复后复测 |
| R1 高 | 影响 M1 正确性、响应或平台支持 | P03/P04 必须有证据或缩小范围 |
| R2 中 | 维护、体验或扩展风险 | 记录 owner 和版本，可延期 |
| R3 低 | 文档或可选优化 | 不得违反隐私和错误可见性 |

## 2. 风险登记

| ID / 等级 | 风险 | 缓解设计 | 退出证据 |
|---|---|---|---|
| R-JSON-01 / R0 | json.Valid 接受字符串中的非法 UTF-8；普通反序列化丢精度 | 先 utf8.Valid；仅保留原始字节，禁止 map、float64 和 JavaScript Number；自有 token scanner | 单测、Fuzz 和 PRD 向量；任意字节变化阻断 |
| R-JSON-02 / R0 | json.Indent/Compact 无输出预算；小的深嵌套输入可能放大到 MiB | bounded writer、输出预检、超限返回 OUTPUT_LIMIT 且不产生结果 | 等于/超过输入和输出限值，峰值内存、取消和过期结果测试 |
| R-JSON-04 / R0 | UTF-16 未配对代理、UTF-8 非法字节或深度/bridge 限值被绕过 | JS bridge 前拒绝未配对代理；Go 再校验 UTF-8；输入/输出 4 MiB、深度 256、业务与序列化字节独立计量；8 MiB 仅观测预算，不作为固定拒绝阈值 | 代理字符、非法 UTF-8、深度 256/257、序列化最坏情况、峰值内存及无部分结果证据 |
| R-JSON-03 / R1 | 标准库直接 Compact 的语法错误偏移可能不稳定 | RawMessage/自有 scanner 统一字节偏移和行列，不回显原文 | 中文键、尾逗号、尾部垃圾、非法转义 |
| R-TIME-01 / R0 | time.Date 会归一化不存在墙上时间，并在回拨时选择一个偏移 | 候选偏移 round-trip；0 个为 gap，2 个要求用户选择 | New_York 2024-03-10 02:30、2024-11-03 01:30，双平台运行 |
| R-TIME-02 / R1 | Windows registry、macOS zoneinfo、嵌入 tzdata 版本可能不同 | 默认系统本地，评估 time/tzdata 兜底，显示实际偏移 | 固定时刻、历史 DST、边界年份和 tzdata 回归 |
| R-TIME-03 / R1 | 秒/毫秒、负数、固定偏移和精度损失被隐式猜测 | 请求带 unit；整数校验；偏移范围和分钟严格验证；返回 PRECISION_LOSS | 0、1000、1123、-1、+14:30、+05:60、非法日期 |
| R-URL-01 / R1 | encodeURIComponent 的原样字符集合与产品 RFC 约定不一致，或把 + 当空格 | 自有 UTF-8 scanner；只保留 `A-Z a-z 0-9 - . _ ~`，其余逐字节 `%HH` | `! ' ( ) * +`、空格、Unicode、非法 `%` 和双重编码样例 |
| R-WAILS-01 / R0 | runtime 和 WebView 权限不是安全沙箱；绑定来源设置不是联网开关 | 仅本地可信资产、CSP、应用禁外部导航、无额外 origin、禁菜单/欺诈检测 | 外链扫描、网络拦截、Windows/macOS runtime 检查 |
| R-WAILS-02 / R1 | v2.17.3 要求 Go 1.26.0；本机 Go 1.25.5 且没有 CLI | P05 授权环境固定 Go 1.26.12 和 CLI；不自动下载工具链 | go version、wails version、锁定 module 构建 |
| R-WAILS-03 / R1 | WebView2 下载策略可能破坏离线启动，预检 94 不等于前端目标兼容 | Windows 使用 error 或批准的固定运行时 | 断网冷启动、WebView2 实机和 Win11 安装 |
| R-PLAT-01 / R1 | Win10 LTSC 19044 不在 Playwright 1.66 官方支持矩阵；macOS 未验证 | UI 自动化主环境使用 Win11/Server 2019+、macOS 14+；Win10 仅额外观察 | 两平台构建、DPI、字体、快捷键和离线证据 |
| R-FRONT-01 / R1 | 编辑器长行、输入法、无障碍或 WebView 退化 | T007 已采用 CodeMirror 最小模块、独立滚动和应用层原文适配；保留 4 MiB、IME、读屏、DPI、WebView 补测，Monaco 仅作后备 | 4 MiB 交互性能、IME、屏幕阅读器、DPI、WebView |
| R-ASYNC-01 / R0 | 迟到/提前完成事件覆盖当前结果，取消只取消 UI 等待 | 前置事件监听；requestId+generation 关联；operationId 前取消；短时终态缓存；TaskID + context cancel；owner 校验和事件卸载 | 提前事件、重复/迟到/丢失事件、取消时间点、切页、清空、超时及资源探针 |
| R-ASYNC-02 / R1 | Wails bridge JSON 额外拷贝；业务限值不是桥接限值 | 业务 UTF-8 字节、序列化/协议字节和峰值内存独立计量；8 MiB 仅观测预算；大任务基准 | 最坏转义、峰值内存、响应和取消，实测确定安全预算 |
| R-REGEX-01 / R0 | ECMAScript 回溯正则阻塞线程 | Dedicated Worker、terminate、结果数/字节限制，不执行代码 | 恶意模式、零宽、Unicode、取消后 worker 计数 |
| R-DIFF-01 / R1 | 大 diff、换行、末尾换行或截断误报 | 先记录换行元数据，逐行比较，超限前拒绝 | 空串、相同、修改、空白、CRLF/LF、边界 |
| R-CONFIG-01 / R1 | 配置损坏/并发写入丢收藏或写正文；Windows rename 不能保证安全替换 | 单实例 mutex/lock、进程内互斥、同目录临时文件、flush/fsync、ReplaceFileW/MoveFileExW 或已验证策略；失败返回 PERSISTENCE_UNAVAILABLE，主文件→bak→默认恢复 | 损坏、权限拒绝、替换失败、异常退出、备份恢复、重启残留扫描 |
| R-PRIV-01 / R0 | 内容进入日志、崩溃报告、WebView storage 或剪贴板历史 | 不读剪贴板；日志仅 code/ID/大小/耗时；输入只内存；CSP/离线 | 唯一标记贯穿成功、错误、取消、重启不得残留 |
| R-LIC-01 / R2 | 传递依赖许可证或浏览器许可遗漏 | TECH_STACK 固定直接依赖；P05 生成 SBOM/NOTICE 前不发布 | lockfile 许可扫描和归档通知 |
| R-PERF-01 / R1 | 4 MiB 和 10 KiB/200ms 尚无设备数据 | 仅建议起点；P04 固定样本、计时点、重复次数 | Win11/macOS 14 p50/p95、峰值内存和取消延迟 |

## 3. 已执行只读和隔离验证

| 命令或检查 | 结果 |
|---|---|
| Get-Command go,node,npm,pnpm,corepack,git,wails | Go、Node、npm、pnpm fallback、corepack、Git 存在；Wails CLI、yarn、bun 未找到 |
| go version; node --version; npm --version; git --version | go1.25.5 windows/amd64；Node v24.14.1；npm 11.11.0；Git 2.50.1.windows.1 |
| go env -json GOOS GOARCH GOROOT GOTOOLCHAIN | windows/amd64；GOROOT D:/sofo/go1.25.5；GOTOOLCHAIN=auto |
| Win32 OS/CPU 查询 | Windows 10 Enterprise LTSC 10.0.19044 x64；Intel i5-14400，10 核/16 线程，约 31 GiB |
| WebView2 注册表查询 | Microsoft Edge WebView2 Runtime 159.0.4402.55 |
| git rev-parse --show-toplevel | D:/Projects/DevBox |
| 官方 proxy/npm/Node/Go 只读查询 | 版本、peer、许可证和来源记录在 TECH_STACK.md；未安装包 |
| node --check 原型脚本、63 项本地资源引用 | 4 个 JS 通过；63 项引用存在 |
| 隔离 Go probe_test.go；gofmt 和 go test -v -count=1 | 通过；无项目包、无依赖安装、无持久化 |

## 4. Go 探针观察

[probe_test.go](verification/testdata/probe_test.go) 是 P03 隔离探针，不是正式包。关键输出：

- utf8.Valid 对非法字节为 false，而 json.Valid 对字符串非法 UTF-8 为 true；必须先做 UTF-8 检查。
- json.Unmarshal 到 RawMessage 保留 1e9999、重复键和原始字节，并能给尾逗号/尾部垃圾偏移；不把 RawMessage 解码为 map。
- 深度 10000 的 json.Valid 为 true，10001 为 false；3,001 字节的 1,500 层数组排版结果约 4,506,001 字节，输出预算不可按输入大小推断。
- time.UnixMilli 往返 -1、0、1123 及年份边界成功；time.Date 对纽约跳时归一化而非报错，回拨选择一个偏移；必须自建 round-trip 候选检测。

## 5. 仍需验证和决策

- Wails v2.17.3 与 Go 1.26.12 的安装、绑定生成、构建和 WebView2 离线策略。
- CodeMirror 6 在真实 WebView、长文本交互、中文 IME、辅助技术和 4 MiB 输入上的表现。T007 已完成合成指标与组件生命周期测试，不能替代这些平台实测。
- Windows 11 和 macOS 14+ 原生构建、DPI、字体、快捷键、休眠/关闭和时区数据库差异。
- JSON 自有 scanner 的错误位置、输出上限、取消、峰值内存和 Fuzz 覆盖。
- 时区候选枚举在历史非整分钟偏移、跨日调整和 tzdata 版本差异下的完备性。
- P03/P04 已确认设计基线；仍需验证实际容量、正常执行超时、取消时延、性能阈值、测试命令、M1 人工验收门槛和回归样本。

## 6. 验证顺序

1. P05/T001 在授权环境锁定 Go/Wails/Node/npm，初始化空壳并只验证启动、最小绑定和构建。
3. T002/T003/T005/T007 先建立工作区、注册表、编辑器和绑定测试；M1 只启用 JSON/timestamp。
4. T008/T009 通过专项单测、Fuzz、离线和人工证据后，负责人验收 M1。
5. M1 未验收前不开发 T010-T013。

## 7. 阻断规则

任何 JSON 字节静默变化、DST 跳时被自动归一化、回拨未让用户选择、输入/输出超限被截断、外部网络默认通信、输入进入日志或配置、取消后迟到结果覆盖当前结果，均为 R0，停止推进并回到架构或需求审查。
