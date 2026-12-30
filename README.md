# DevBox

DevBox 是一个本地优先的 Windows 桌面开发工具箱，使用 Wails、Go、Vue 3、TypeScript 和 CodeMirror 6 构建。应用不依赖远程服务处理工具输入，适合本地开发和内部验证。

> 当前状态：开发版。尚未发布稳定版本或签名安装包。

## 功能

当前开发版包含：

- JSON 格式化、压缩和校验
- Unix 时间戳与日期时间转换
- Base64 与 URL 组件编码/解码
- MD5、SHA-256 和 UUID v4
- ECMAScript 正则表达式测试
- 两栏文本差异比较，支持增删改、换行差异、复制、清空和取消
- 统一搜索、收藏、最近使用、浅色/深色主题和侧栏布局

工具输入和输出只在当前会话中处理。应用不会将正文、结果或剪贴板内容写入配置文件，也不包含遥测、自动更新或远程数据传输功能。

## 下载与运行

正式构建发布后会放在 [GitHub Releases](https://github.com/rookieduqi/DevBox/releases)。当前仓库暂未提供稳定 Release。

运行 Windows x64 构建需要：

- Windows WebView2 Runtime
- Windows x64 系统

最终用户不需要安装 Go、Node.js 或 Wails。Windows 11 和 macOS 尚未完成独立平台验收。

## 开发环境

开发和构建需要：

- Go 1.26.12
- Node.js 24 LTS 和 npm
- Wails CLI v2.17.3
- PowerShell 7+
- Windows WebView2 Runtime

项目脚本使用项目本地缓存和工具，不会在普通检查、测试或构建时隐式联网安装依赖。依赖准备、版本固定和平台限制见 [`go.mod`](go.mod)、[`wails.json`](wails.json) 及 [`scripts/`](scripts/)。

## 本地开发

在仓库根目录打开 PowerShell，准备好上述工具和 `frontend/node_modules` 后执行：

```powershell
# 开发模式
pwsh -NoProfile -File scripts/dev.ps1

# 代码检查、类型检查和前端构建
pwsh -NoProfile -File scripts/check.ps1

# 单元测试
pwsh -NoProfile -File scripts/test.ps1

# 完整验证并生成 Windows 生产构建
pwsh -NoProfile -File scripts/verify.ps1
```

依赖准备必须显式执行。项目不会自动下载依赖；请根据目标环境准备 Go 1.26.12、Wails v2.17.3，并在前端目录执行锁定版本的 `npm ci`。

## 构建

仅生成 Windows 生产程序：

```powershell
pwsh -NoProfile -File scripts/build.ps1
```

产物位于：

```text
build/bin/DevBox.exe
```

生产构建使用 `wails build -webview2 error`。如果目标电脑缺少 WebView2，程序会明确失败，不会自行下载运行时。

## 项目结构

```text
frontend/       Vue 3、TypeScript、CodeMirror 页面和公共组件
internal/       Go 工具逻辑、配置、目录和异步任务
cmd/            工程辅助命令
scripts/        开发、测试、检查和构建脚本
tests/          自动化测试和 Windows 验收脚本
docs/           产品、架构和开发文档
```

前端资源在生产构建时嵌入 Go 应用，最终生成单个桌面程序，不需要单独部署前端服务器或后端服务。

## 平台状态

- Windows x64：当前主要开发和验证平台
- Windows 11：尚未完成独立验收
- macOS：尚未完成独立构建和验收

请不要将“构建成功”理解为目标平台已经验收通过。

## 许可证

项目许可证尚未确定。许可证明确发布前，请勿将本仓库代码作为可再分发的开源软件使用。
