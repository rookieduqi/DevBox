# DevBox 技术栈与版本核验

## T013 文本差异 · 2026-12-29

使用锁定的 Vitest 5.1.2 随附的 Jest diff-sequences（Myers 线性空间实现）。从本地 `vitest/dist/chunks/source-map.DPHGMWvM.js` 提取独立函数，移除打包器包装并改为 ESM 导出，核心算法保持原样。原包未标明这段内嵌代码的独立版本。[源码](../frontend/src/vendor/diff-sequences.js)与[MIT 许可](../frontend/public/licenses/diff-sequences.txt)一并保留，许可随前端资源嵌入 EXE。未安装依赖，未更改锁文件。Worker 仅加载比较算法及文本处理函数。

**P03 选型基线（2026-12-18 15:22 +08:00）**

本文只核对上游版本、兼容性和许可证，不表示已安装、初始化或构建。负责人已原则同意下列组合为 P05 候选基线；精确补丁、lockfile、维护状态和实际兼容性仍须 P05 安装前复核。“最新”是查询时的标签，不是维护承诺。

## T009 时区数据

Windows 采用已锁定的 golang.org/x/sys v0.48.0 的 windows/registry 查询系统时区标识，go.mod 将该模块从间接引用改为直接引用，版本和 go.sum 不变。使用 Go 1.26.12 的 time/tzdata 离线兜底。该 SDK 的 lib/time/update.bash 标识 DATA=2025c。Windows 默认区映射依照同一 SDK 的 139 条 CLDR 映射生成，见 [生成脚本](../tests/tc009/windows-zones.ps1)及 [Go 许可证](../internal/tools/clock/GO-LICENSE.txt)。未引入前端包，未联网安装。默认映射不能区分共享同一 Windows 标识的各地早期历史差异。

## 1. M1 推荐组合

| 层 | 推荐版本 | 依据与兼容下限 | 许可证 |
|---|---|---|---|
| Go | **1.26.12** | 官方同时列 1.27.5 / 1.26.12；选择与 Wails go.mod 下限同一 minor 的补丁 | BSD-3-Clause |
| Wails | **v2.17.3** | CLI 与应用模块建议固定同一补丁，不混用 v3 | MIT |
| Node.js | **24.24.0 LTS (Krypton)** | Node 官方索引标记 LTS；满足 Vite 8 的 Node ^20.19.0 或 >=22.12.0 | Node.js MIT 及依赖通知 |
| npm | **11.21.3** | 随 Node 24.24.0 发行；要求 Node ^20.17.0 或 >=22.9.0 | Artistic-2.0 |
| Vue | **3.5.48** | npm registry 稳定标签；与 plugin-vue peer 范围相容 | MIT |
| TypeScript | **6.0.3** | npm registry 6.x 最高非预发布版本；vue-tsc 3.4.3 peer 为 >=5.0.0，源码含 TS6 分支 | Apache-2.0 |
| Vite | **8.4.4** | npm registry 稳定标签；Node ^20.19.0 或 >=22.12.0 | MIT |
| @vitejs/plugin-vue | **6.1.2** | peer Vue ^3.2.25 或 ^3.6.0-rc.15、Vite ^5/^6/^7/^8 | MIT |
| vue-tsc | **3.4.3** | peer TypeScript >=5.0.0，用于 Vue SFC 类型检查 | MIT |
| 编辑器 | **CodeMirror 6**：[@codemirror/state](https://registry.npmjs.org/@codemirror/state/6.7.6) 6.7.6、[@codemirror/view](https://registry.npmjs.org/@codemirror/view/6.44.3) 6.44.3、[@codemirror/lang-json](https://registry.npmjs.org/@codemirror/lang-json/6.0.2) 6.0.2、[@codemirror/commands](https://registry.npmjs.org/@codemirror/commands/6.11.2) 6.11.2 | view 要求 state ^6.7.0；lang-json 要求 language ^6.0.0；commands 提供 history/defaultKeymap。T008 新增直接声明 @codemirror/language 6.13.1、@lezer/highlight 1.2.5，均沿用 T007 锁定版本 | MIT |
| 图标 | **本地 Lucide 0.468.0 静态几何** | 已内联 docs/prototypes/icons.js，不访问 CDN | ISC；部分 Feather 派生图标另附 MIT |
| 单元测试 | **Vitest 5.1.2** + Go 标准库 testing | Vitest 支持 Vite 6.4/7/8；Node ^22.12.0 或 ^24.0.0 或 >=26.0.0 | MIT |
| 浏览器验收 | **@playwright/test 1.66.1** | Node >=20；浏览器二进制另核对 | Apache-2.0 |

Node/npm 只用于开发和测试，发布的原生程序不要求用户安装 Node。T007 已在获得授权后通过 npm 官方 registry 核验四个 CodeMirror 直接依赖的版本与 MIT 许可，并更新 `frontend/package.json` 和 `frontend/package-lock.json`。日常脚本仍使用离线策略，不隐式联网。

## 2. Wails v2 与 v3

| 项目 | v2.17.3 | v3.1.0 | 决定 |
|---|---|---|---|
| 模块 | github.com/wailsapp/wails/v2 | github.com/wailsapp/wails/v3 | M1 使用 v2 |
| Go 声明 | go 1.26.0 | go 1.26.0，toolchain go1.26.10 | Go 1.26.12 对齐 v2 |
| 模块时间 | 2026-12-15，v2.17.3 | 2026-11-01，[v3.1.0 官方 Release](https://api.github.com/repos/wailsapp/wails/releases/tags/v3.1.0) 标记 prerelease=false | 不代表维护期 |
| 安全策略 | 2.x.x 标为 Supported | 3.0.x 标为 Supported；alpha/beta 不支持 | v2 迁移面更小 |
| 许可证 | MIT | MIT | 分发保留通知 |

[v2.17.3 README](https://github.com/wailsapp/wails/blob/v2.17.3/README.md) 列 v2 和 v3.0.0 为稳定线，但 API、CLI 和运行时不同。M1 单窗口双工具不需要为多窗口等远期设想扩大技术范围。安全策略没有给出 v2 维护截止日，也未明列 v3.1.x；不解读为 v2 永久支持或 v3.1 不受支持。初始化及发布前复查维护状态和安全通告。

[Go 支持政策](https://go.dev/doc/devel/release#policy) 为两个更新的主版本发布后结束旧线维护；1.26 线需在 1.28 前评估升级。按 [Node.js 维护计划](https://raw.githubusercontent.com/nodejs/Release/main/schedule.json)，24.x 自 2026-10-20 起属于维护 LTS，计划 2028-04-30 结束；另有 26.15.1 LTS，可在维护期内验证升级。

## 3. 前端和编辑器选择

组合符合已查直接依赖的 peer/engine 声明，T007 已完成类型检查和 Vitest 验证。npm audit 仍报告现有 jsdom/parse5 和测试工具链的高/中等级传递风险，未因本轮 CodeMirror 依赖单独引入；生产构建不打包 jsdom。TypeScript 最新标签为 [7.1.2](https://registry.npmjs.org/typescript/7.1.2)，但 [vue-tsc 3.4.3 源码](https://github.com/vuejs/language-tools/blob/v3.4.3/packages/tsc/index.ts) 仍解析 `typescript/lib/tsc`，并专门处理 TS6 别名；仅凭 peer >=5 不能证明 TS7 工作。优先验证 6.0.3（Node >=14.17）。

CodeMirror 6 只承担编辑、行号与高亮，禁止把语法树当作保真转换器。T007 通过合成测试验证了原文指标、混合行尾未编辑保留、编辑提示、4 MiB 字符串测量和组件生命周期。[TC-007 补测](../evidence/20261223-win10-t008/TC-007/steps.md) 在 Chrome 和 WebView2 实测 4 MiB 长行与多行。实体输入法、读屏、高 DPI、系统剪贴板实测待验证。现已显式声明 [@codemirror/language 6.13.1](https://registry.npmjs.org/@codemirror/language/6.13.1) 及 @lezer/highlight 1.2.5。两个直接依赖原已存在于本地，205 条锁定记录中非根节点均未改变，未安装或升级。上轮完整审计 2 high、4 moderate 均在测试依赖，生产审计 0，本轮仅离线复核依赖树，未重跑在线审计。另核对 [@lezer/json 1.0.3](https://registry.npmjs.org/@lezer/json/1.0.3) 和 [@lezer/highlight 1.2.5](https://registry.npmjs.org/@lezer/highlight/1.2.5)，均 MIT。Monaco 需要额外评估 worker、离线资源和包体积。

## 4. 暂不引入的候选

| 候选 | 查询版本与许可证 | 原因 |
|---|---|---|
| [Pinia](https://registry.npmjs.org/pinia/4.1.1) | 4.1.1，MIT；peer Vue ^3.5.11、@vue/devtools-api ^8.2.1、可选 TypeScript >=5.6.0 | M1 页面级组合式状态足够 |
| [Vue Router](https://registry.npmjs.org/vue-router/5.7.5) | 5.7.5，MIT；Vue 3.5 线要求 ^3.5.34，Vite 和 Pinia peer 可选 | 内部工具 ID 足以驱动视图切换，暂不做 URL 路由 |
| [Naive UI](https://registry.npmjs.org/naive-ui/2.45.3) | 2.45.3，MIT；peer Vue ^3.0.0、Node >=20 | 避免引入额外主题系统和组件包 |
| SQLite | 官方 3.55.0（2026-12-07），公共领域 | D04 仅需主题、必要设置和收藏工具 ID；优先本地配置文件 |
| [Monaco Editor](https://registry.npmjs.org/monaco-editor/0.58.0) | 0.58.0，MIT | 见第 3 节 |

SQLite 核心公共领域不代表绑定库、构建脚本和系统组件无额外许可；若后续选用，逐项收集通知。

## 5. 测试工具边界

| 工具 | 用途 | 命令/限制 |
|---|---|---|
| Go testing | Go 纯函数、Wails 后端边界、错误模型 | go test ./...；go vet ./...；不另装框架 |
| Vitest 5.1.2 | Vue/TypeScript 纯函数和组件 | 使用本地 vitest run；组件挂载另评估 DOM 环境 |
| Playwright Test 1.66.1 | 浏览器交互回归和离线检查 | 使用本地 playwright test；浏览器获取、缓存和许可单独记录 |
| Wails CLI v2 | 原生开发、打包、平台运行 | P05 按锁定版本安装，不使用 @latest 复现构建 |

编译成功不能替代 JSON 保真、系统时区 DST 歧义或 Windows/macOS 实机验收。M1 未验收前不得开发 M2 工具。

## 6. 许可证与商业边界

1. [Go](https://raw.githubusercontent.com/golang/go/go1.26.12/LICENSE) BSD-3-Clause、[Wails](https://raw.githubusercontent.com/wailsapp/wails/v2.17.3/LICENSE) 及表列 MIT/ISC 包允许商用，分发保留版权、许可与免责声明；BSD 不可擅用原作者名义背书。
2. Apache-2.0 允许商用；再分发时附许可和适用 NOTICE，标注修改并留意专利条款。Node 工具链一般不随应用分发；[Node 自带第三方声明](https://raw.githubusercontent.com/nodejs/node/v24.24.0/LICENSE) 和 [npm Artistic-2.0](https://registry.npmjs.org/npm/11.21.3) 需分别审查，修改或重新分发 npm 时另核对源码、命名和分发条件。
3. Playwright npm 包为 Apache-2.0；浏览器二进制及其依赖有独立许可，公开发布前单独审查。
4. SQLite 核心为公共领域；绑定层单独核对。
5. P02 从 lucide-static 0.468.0 的官方 tarball 解析 107 个 SVG，取内部图形生成 [icons.js](prototypes/icons.js)。SHA-512 与 npm dist.integrity 一致，未执行包代码。保留 [ISC 及 Feather MIT 通知](prototypes/LUCIDE-LICENSE.txt)，不因当前 latest 已为 1.94.0 就替换资产或版权年份。
6. D08 仅允许个人项目开发和内部验证，未经批准不得公开发布、签名、上传或创建 Release。依赖许可核查不是公开发布授权。

## 7. 官方证据、命令和局限

**查询时间**：2026-12-18 15:22（Asia/Shanghai）；PowerShell，只读网络请求，未安装包。

| 主题 | 官方来源 |
|---|---|
| Go | [Go 发行 JSON](https://go.dev/dl/?mode=json) |
| Wails 模块 | [v2 proxy](https://proxy.golang.org/github.com/wailsapp/wails/v2/@latest)、[v2.17.3 go.mod](https://proxy.golang.org/github.com/wailsapp/wails/v2/@v/v2.17.3.mod)、[v3 proxy](https://proxy.golang.org/github.com/wailsapp/wails/v3/@latest)、[README](https://github.com/wailsapp/wails/blob/master/README.md)、[Security](https://github.com/wailsapp/wails/blob/master/SECURITY.md) |
| npm 包 | [Vue](https://registry.npmjs.org/vue/3.5.48)、[TypeScript](https://registry.npmjs.org/typescript/6.0.3)、[Vite](https://registry.npmjs.org/vite/8.4.4)、[plugin-vue](https://registry.npmjs.org/@vitejs%2fplugin-vue/6.1.2)、[vue-tsc](https://registry.npmjs.org/vue-tsc/3.4.3)、[CodeMirror](https://registry.npmjs.org/@codemirror%2flang-json/6.0.2)、[Vitest](https://registry.npmjs.org/vitest/5.1.2)、[Playwright](https://registry.npmjs.org/@playwright%2ftest/1.66.1) |
| Node/npm | [Node.js release index](https://nodejs.org/dist/index.json) |
| SQLite | [发行记录](https://www.sqlite.org/chronology.html)、[Public Domain](https://www.sqlite.org/copyright.html) |
| Lucide | [lucide-static 0.468.0](https://registry.npmjs.org/lucide-static/0.468.0)、[Lucide license](https://raw.githubusercontent.com/lucide-icons/lucide/0.468.0/LICENSE)、[Feather MIT](https://raw.githubusercontent.com/feathericons/feather/main/LICENSE) |

代表性 PowerShell 查询（本阶段未执行安装）：

    Invoke-RestMethod https://proxy.golang.org/github.com/wailsapp/wails/v2/@latest
    Invoke-RestMethod https://proxy.golang.org/github.com/wailsapp/wails/v2/@v/v2.17.3.mod
    Invoke-RestMethod https://go.dev/dl/?mode=json
    Invoke-RestMethod https://nodejs.org/dist/index.json
    Invoke-RestMethod https://registry.npmjs.org/vue
    Invoke-RestMethod https://registry.npmjs.org/vite
    Invoke-RestMethod https://registry.npmjs.org/@vitejs%2fplugin-vue
    Invoke-RestMethod https://registry.npmjs.org/vue-tsc
    Invoke-RestMethod https://registry.npmjs.org/@codemirror%2flang-json
    Invoke-RestMethod https://registry.npmjs.org/vitest
    Invoke-RestMethod https://registry.npmjs.org/@playwright%2ftest

失败与局限：

- GitHub Releases API 的 v2.17.3 路径返回 404；不声明有发布附件。[Git 标签](https://api.github.com/repos/wailsapp/wails/git/ref/tags/v2.17.3) 解引用至 [提交](https://api.github.com/repos/wailsapp/wails/git/tags/fb3eee548d8daf45cc8e312d154d99f248001f94) `124c216ad1f6cffddd778a28a01d04d4177c8f89`，与 Go proxy 返回的 Origin.Hash 一致。
- npm 简写路径 typescript/6 与 @types/node/24 返回 404；改查完整 registry 元数据，筛选得到 TypeScript 6.0.3 和 @types/node 24.19.5。后者仅作候选，未写入推荐依赖。
- 本表只作来源与兼容声明核验。环境盘点和专项探针另记；依赖安装、完整测试、原生 WebView、签名和双平台实机均不据本表判为通过。

## 8. 下一步和降级

1. P05 获授权后先复查维护期、安全公告和锁定值，验证启动、SFC 类型检查与构建，必要时申请下载；编辑器与测试工具在对应授权任务引入。
2. 类型检查失败时，根据日志申请回退到 [TypeScript 5.9.3](https://registry.npmjs.org/typescript/5.9.3)，复验并记录，禁止静默降级。
3. Vite 8/Vitest 5 环境检查失败时，不使用未核对 latest；选择与 Node 24 和 peer 范围相容的已核对补丁。
4. CodeMirror 若无法准确呈现原文、语法高亮或满足可访问性，才评估 Monaco；不是自动引入许可。
5. Wails v2 平台构建或依赖生命周期不满足 P03 时暂停初始化，重新评估 v3；代码阶段不得混用 v2/v3 API。
