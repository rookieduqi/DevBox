# P03 技术验证记录

此目录仅包含 P03 的最小标准库隔离探针，不属于正式应用包或测试套件。探针不导入项目模块、不安装依赖、不写项目配置，目标是记录 Go 标准库 JSON 和 time 包的已观察行为。

执行前使用本机 Go，关闭模块和自动工具链：

    $env:GOENV=$env:GOPROXY=$env:GOSUMDB=$env:GO111MODULE='off'
    $env:GOTOOLCHAIN='local'
    gofmt -l docs/verification/testdata/probe_test.go
    go test -v -count=1 docs/verification/testdata/probe_test.go

结果与限制见 [TECH_RISKS.md](../TECH_RISKS.md)。探针通过不代表 Wails、前端、原生平台或最终工具实现已验证。
