# 测试执行API

<cite>
**本文档引用的文件**
- [src/runner/index.js](file://src/runner/index.js)
- [scripts/run-tests.js](file://scripts/run-tests.js)
- [playwright.config.ts](file://playwright.config.ts)
- [package.json](file://package.json)
- [src/utils/logger.js](file://src/utils/logger.js)
- [tests/UC-ZH-08-01-会议管理-增删改查.spec.ts](file://tests/UC-ZH-08-01-会议管理-增删改查.spec.ts)
- [tests/fixtures/global-setup.js](file://tests/fixtures/global-setup.js)
- [tests/fixtures/global-teardown.js](file://tests/fixtures/global-teardown.js)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能考量](#性能考量)
8. [故障排除指南](#故障排除指南)
9. [结论](#结论)
10. [附录](#附录)

## 简介
本文件面向自动化测试执行场景，聚焦于批量测试执行API的runTestBatch()方法，提供完整的实现说明、参数与返回值结构、异常处理机制、工作流程（临时配置文件创建、Playwright进程启动、输出收集与清理）、实际使用示例、错误码说明与常见问题解决方案。该API位于测试执行器主模块中，负责将一组测试文件封装为临时Playwright配置，并通过子进程调用Playwright CLI执行测试，同时收集标准输出/错误输出并进行日志记录与清理。

## 项目结构
该仓库采用“模块化+脚手架”的组织方式：
- src/runner/index.js：测试执行器主入口，包含runTestBatch()、批量调度、报告合并、后处理（AI诊断/元素排查/报告菜单）等核心逻辑
- scripts/run-tests.js：自动化批量执行脚本，适合CI或无人值守场景
- playwright.config.ts：Playwright全局配置（超时、并行、重试、报告器、多浏览器项目等）
- tests/：测试用例目录，按功能域划分的.spec.ts/.spec.js文件
- tests/fixtures/global-setup.js & global-teardown.js：全局认证状态与收尾逻辑
- src/utils/logger.js：统一日志工具，支持级别控制、文件轮转与控制台输出
- package.json：脚本命令与依赖声明

```mermaid
graph TB
subgraph "执行器"
R["src/runner/index.js<br/>runTestBatch()/批量调度"]
L["src/utils/logger.js<br/>日志工具"]
end
subgraph "脚本"
S["scripts/run-tests.js<br/>自动化批量执行"]
end
subgraph "配置"
P["playwright.config.ts<br/>全局配置"]
PKG["package.json<br/>脚本与依赖"]
end
subgraph "测试用例"
T1["tests/UC-ZH-08-01-会议管理-增删改查.spec.ts"]
G1["tests/fixtures/global-setup.js"]
G2["tests/fixtures/global-teardown.js"]
end
R --> L
S --> R
R --> P
R --> T1
R --> G1
R --> G2
PKG --> R
PKG --> S
```

图表来源
- [src/runner/index.js:1-1418](file://src/runner/index.js#L1-L1418)
- [scripts/run-tests.js:1-101](file://scripts/run-tests.js#L1-L101)
- [playwright.config.ts:1-90](file://playwright.config.ts#L1-L90)
- [package.json:1-56](file://package.json#L1-L56)
- [tests/UC-ZH-08-01-会议管理-增删改查.spec.ts:1-200](file://tests/UC-ZH-08-01-会议管理-增删改查.spec.ts#L1-L200)
- [tests/fixtures/global-setup.js:1-63](file://tests/fixtures/global-setup.js#L1-L63)
- [tests/fixtures/global-teardown.js:1-21](file://tests/fixtures/global-teardown.js#L1-L21)

章节来源
- [src/runner/index.js:1-1418](file://src/runner/index.js#L1-L1418)
- [scripts/run-tests.js:1-101](file://scripts/run-tests.js#L1-L101)
- [playwright.config.ts:1-90](file://playwright.config.ts#L1-L90)
- [package.json:1-56](file://package.json#L1-L56)

## 核心组件
- runTestBatch()：批量测试执行的核心API，负责创建临时配置、启动Playwright子进程、收集输出、清理临时文件并返回结果
- createTempConfig()：动态生成临时Playwright配置文件，解决Windows中文文件名参数传递问题
- 批量调度与合并：将测试文件分批执行，合并blob报告为统一HTML报告
- 后处理：失败提取、AI诊断、元素排查、报告生成与菜单

章节来源
- [src/runner/index.js:453-508](file://src/runner/index.js#L453-L508)
- [src/runner/index.js:378-449](file://src/runner/index.js#L378-L449)
- [src/runner/index.js:744-824](file://src/runner/index.js#L744-L824)

## 架构总览
runTestBatch()在执行流程中的位置如下：

```mermaid
sequenceDiagram
participant Caller as "调用方"
participant Runner as "runTestBatch()"
participant TempCfg as "临时配置文件"
participant Child as "Playwright子进程(npx)"
participant FS as "文件系统"
participant Log as "日志工具"
Caller->>Runner : 传入参数(files, baseDir, browser, isHeaded, logFilePath, batchInfo, runName, batchIndex)
Runner->>TempCfg : createTempConfig(baseDir, files, runName, batchIndex)
Runner->>Log : 记录执行文件与配置
Runner->>Child : spawn(cmd.exe /c npx playwright test --config ... [--headed] --project=...)
Child-->>Runner : stdout/stderr流式输出
Runner->>Log : 过滤并记录输出
Child-->>Runner : close(code)
Runner->>FS : 删除临时配置文件
Runner-->>Caller : 返回{code, testOutput}
```

图表来源
- [src/runner/index.js:463-508](file://src/runner/index.js#L463-L508)
- [src/runner/index.js:387-449](file://src/runner/index.js#L387-L449)

## 详细组件分析

### runTestBatch()方法详解
- 方法签名与职责
  - 名称：runTestBatch
  - 参数：
    - files: string[] - 要执行的测试文件名数组
    - baseDir: string - 项目根目录
    - browser: string - 浏览器项目名称（如chromium/firefox/webkit）
    - isHeaded: boolean - 是否以带界面模式执行
    - logFilePath: string - 日志文件路径
    - batchInfo: object | null - 批次信息（current/total），用于日志标签
    - runName: string - 会话运行名称（用于报告目录命名）
    - batchIndex: number - 当前批次索引（用于blob输出目录）
  - 返回值：Promise<{code: number, testOutput: string}>
    - code: number - Playwright进程退出码（0表示成功）
    - testOutput: string - 标准输出与错误输出的聚合文本（已过滤NPM警告、去除ANSI颜色）

- 实现要点
  - 临时配置生成：调用createTempConfig()创建临时配置文件，确保测试文件匹配规则与报告输出目录符合批次需求
  - 子进程启动：使用Windows cmd.exe /c包装npx命令，避免中文文件名参数传递问题；根据isHeaded追加--headed；--project由browser参数指定
  - 输出收集：监听stdout/stderr，过滤NPM警告，去除ANSI颜色，累积到testOutput并同步写入日志
  - 结束清理：子进程close回调中删除临时配置文件，resolve最终结果

- 异常处理机制
  - 子进程输出过滤：filterNpmWarnings()屏蔽无关NPM警告，stripAnsiCodes()去除颜色码，保证日志可读性
  - 临时文件清理：无论执行成功与否，close回调中均尝试删除临时配置文件，避免磁盘占用
  - 日志记录：统一通过logToFile()写入日志文件，便于问题追踪

- 性能与可靠性
  - 通过分批执行（MAX_BATCH=5）降低单次执行压力
  - 使用spawn而非exec，避免阻塞与内存问题
  - Windows平台使用cmd.exe包装npx，规避PATH与编码问题

章节来源
- [src/runner/index.js:453-508](file://src/runner/index.js#L453-L508)
- [src/runner/index.js:82-89](file://src/runner/index.js#L82-L89)
- [src/runner/index.js:710-733](file://src/runner/index.js#L710-L733)

### createTempConfig()临时配置生成
- 作用：为当前批次生成临时Playwright配置JS文件，解决Windows中文文件名参数传递问题
- 关键点：
  - testMatch基于files数组生成匹配规则，确保只运行选定文件
  - reporter配置包含list、自定义播放回放报告与blob报告，blob输出目录按batchIndex或runName区分
  - use配置包含超时、视口、截图/视频/Trace、storageState、launchOptions等
  - projects定义多浏览器项目（chromium/firefox/webkit）

章节来源
- [src/runner/index.js:378-449](file://src/runner/index.js#L378-L449)

### 批量执行与报告合并
- 分批策略：将测试文件按MAX_BATCH=5分组，逐批执行
- 批次信息：batchInfo用于日志标签，batchIndex用于blob输出目录层级
- 报告合并：执行完成后扫描blob-reports目录，将多个批次的blob zip合并为统一HTML报告

章节来源
- [src/runner/index.js:710-733](file://src/runner/index.js#L710-L733)
- [src/runner/index.js:767-824](file://src/runner/index.js#L767-L824)

### API调用示例
- 交互式执行器调用
  - 在主流程中，对每个批次调用runTestBatch()，传入baseDir、browser、isHeaded、logFilePath、batchInfo、runName、batchIndex
  - 示例路径：[src/runner/index.js:755](file://src/runner/index.js#L755)

- 自动化脚本调用
  - scripts/run-tests.js通过spawn直接调用npx playwright test，适合CI场景
  - 示例路径：[scripts/run-tests.js:36-52](file://scripts/run-tests.js#L36-L52)

- 直接调用Playwright CLI
  - package.json中提供常用脚本：test、test:headed、test:ui、test:debug等
  - 示例路径：[package.json:6-28](file://package.json#L6-L28)

章节来源
- [src/runner/index.js:749-758](file://src/runner/index.js#L749-L758)
- [scripts/run-tests.js:23-94](file://scripts/run-tests.js#L23-L94)
- [package.json:6-28](file://package.json#L6-L28)

### 错误码与状态语义
- 退出码（code）
  - 0：测试执行成功
  - 非0：测试执行失败（具体含义取决于Playwright CLI与测试用例）
- 失败信息提取
  - 从playback-reports的summary.json提取失败用例详情（标题、错误、附件等）
  - 若无法解析summary.json，则通过正则从testOutput提取失败条目
- 日志级别
  - INFO/WARN/ERROR/DEBUG：通过logToFile()统一记录，便于问题定位

章节来源
- [src/runner/index.js:872-925](file://src/runner/index.js#L872-L925)
- [src/runner/index.js:72-81](file://src/runner/index.js#L72-L81)

### 工作流程图（runTestBatch）
```mermaid
flowchart TD
Start(["进入 runTestBatch"]) --> CreateCfg["创建临时配置文件"]
CreateCfg --> BuildArgs["构建Playwright CLI参数<br/>--config + --headed? + --project"]
BuildArgs --> Spawn["spawn 子进程执行 npx"]
Spawn --> CollectOut["监听 stdout/stderr<br/>过滤NPM警告/去ANSI颜色"]
CollectOut --> WaitClose["等待子进程 close"]
WaitClose --> Cleanup["删除临时配置文件"]
Cleanup --> Return["返回 {code, testOutput}"]
```

图表来源
- [src/runner/index.js:463-508](file://src/runner/index.js#L463-L508)

## 依赖关系分析
- 模块耦合
  - runTestBatch()依赖createTempConfig()生成配置、依赖logToFile()记录日志、依赖filterNpmWarnings()/stripAnsiCodes()处理输出
  - 主流程（main）依赖runTestBatch()进行分批执行，并在完成后进行报告合并与后处理
- 外部依赖
  - Playwright CLI：通过npx调用，支持多浏览器项目与报告器
  - Node child_process：spawn用于执行外部命令，避免阻塞事件循环
  - 文件系统：临时配置文件、日志文件、blob报告目录的读写

```mermaid
graph LR
A["src/runner/index.js"] --> B["playwright.config.ts"]
A --> C["src/utils/logger.js"]
A --> D["tests/ fixtures"]
E["scripts/run-tests.js"] --> A
F["package.json"] --> A
F --> E
```

图表来源
- [src/runner/index.js:1-1418](file://src/runner/index.js#L1-L1418)
- [playwright.config.ts:1-90](file://playwright.config.ts#L1-L90)
- [src/utils/logger.js:1-100](file://src/utils/logger.js#L1-L100)
- [scripts/run-tests.js:1-101](file://scripts/run-tests.js#L1-L101)
- [package.json:1-56](file://package.json#L1-L56)

章节来源
- [src/runner/index.js:1-1418](file://src/runner/index.js#L1-L1418)
- [playwright.config.ts:1-90](file://playwright.config.ts#L1-L90)
- [src/utils/logger.js:1-100](file://src/utils/logger.js#L1-L100)
- [scripts/run-tests.js:1-101](file://scripts/run-tests.js#L1-L101)
- [package.json:1-56](file://package.json#L1-L56)

## 性能考量
- 并行与重试
  - 全局配置启用fullyParallel与retries，提升执行效率与稳定性
- 批次控制
  - MAX_BATCH=5，避免单次执行过多文件导致资源紧张
- 输出处理
  - 流式收集stdout/stderr，避免一次性缓冲大量文本
- Windows兼容
  - 使用cmd.exe包装npx，规避PATH与编码问题，减少失败重试

章节来源
- [playwright.config.ts:15-21](file://playwright.config.ts#L15-L21)
- [src/runner/index.js:710-733](file://src/runner/index.js#L710-L733)
- [src/runner/index.js:479-480](file://src/runner/index.js#L479-L480)

## 故障排除指南
- 常见问题与解决方案
  - 测试用例为空或未发现：检查tests目录是否存在.spec文件，或确认文件命名规范
    - 参考：[src/runner/index.js:696-699](file://src/runner/index.js#L696-L699)
  - Windows中文文件名参数问题：runTestBatch()通过临时配置文件规避，确保CLI参数为ASCII
    - 参考：[src/runner/index.js:387-388](file://src/runner/index.js#L387-L388)
  - NPM警告噪音：filterNpmWarnings()已屏蔽无关警告，日志更清晰
    - 参考：[src/runner/index.js:83-85](file://src/runner/index.js#L83-L85)
  - 临时配置文件未清理：close回调中已尝试删除，若失败不影响整体流程
    - 参考：[src/runner/index.js:502-506](file://src/runner/index.js#L502-L506)
  - 报告合并失败：若未找到blob zip，会记录警告并跳过合并
    - 参考：[src/runner/index.js:812-822](file://src/runner/index.js#L812-L822)
  - 认证状态缺失：global-setup会提示捕获auth.json或降级登录
    - 参考：[tests/fixtures/global-setup.js:23-34](file://tests/fixtures/global-setup.js#L23-L34)

- 错误码说明
  - 0：成功
  - 非0：失败（具体含义由Playwright CLI与测试用例决定）
  - 失败信息提取：优先从playback-reports/summary.json读取，其次从testOutput正则提取

章节来源
- [src/runner/index.js:872-925](file://src/runner/index.js#L872-L925)
- [tests/fixtures/global-setup.js:23-34](file://tests/fixtures/global-setup.js#L23-L34)

## 结论
runTestBatch()提供了稳定、可控的批量测试执行能力，通过临时配置文件、子进程隔离与输出过滤，确保在不同平台与环境下的一致行为。配合分批执行、报告合并与后处理流程，能够满足复杂项目的自动化测试需求。建议在生产环境中结合日志与报告进行持续监控，并根据业务特性调整批次大小与并发策略。

## 附录
- 关键实现路径
  - runTestBatch(): [src/runner/index.js:463-508](file://src/runner/index.js#L463-L508)
  - createTempConfig(): [src/runner/index.js:387-449](file://src/runner/index.js#L387-L449)
  - 批量调度与合并：[src/runner/index.js:710-824](file://src/runner/index.js#L710-L824)
  - 自动化脚本：[scripts/run-tests.js:23-94](file://scripts/run-tests.js#L23-L94)
  - Playwright配置：[playwright.config.ts:1-90](file://playwright.config.ts#L1-L90)
  - 日志工具：[src/utils/logger.js:72-73](file://src/utils/logger.js#L72-L73)