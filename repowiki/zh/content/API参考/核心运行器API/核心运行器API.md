# 核心运行器API

<cite>
**本文档引用的文件**
- [src/runner/index.js](file://src/runner/index.js)
- [src/agents/test-healer.js](file://src/agents/test-healer.js)
- [src/reporter/report-generator.js](file://src/reporter/report-generator.js)
- [src/utils/logger.js](file://src/utils/logger.js)
- [playwright.config.ts](file://playwright.config.ts)
- [package.json](file://package.json)
- [config/default.json](file://config/default.json)
- [scripts/run-tests.js](file://scripts/run-tests.js)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构概览](#架构概览)
5. [详细组件分析](#详细组件分析)
6. [依赖分析](#依赖分析)
7. [性能考虑](#性能考虑)
8. [故障排除指南](#故障排除指南)
9. [结论](#结论)
10. [附录](#附录)

## 简介
本文档详细记录了核心运行器API，包括autoRepairScript()、analyzeFailure()、runTestBatch()、createTempConfig()等主要接口。这些API构成了自动化测试执行器的核心能力，支持AI智能诊断、自动修复、批量测试执行和报告生成等功能。

## 项目结构
该项目采用模块化设计，核心运行器位于src/runner/index.js，配合AI诊断Agent、报告生成器和工具类组成完整的测试执行生态系统。

```mermaid
graph TB
subgraph "核心运行器"
Runner[src/runner/index.js]
Healer[src/agents/test-healer.js]
Reporter[src/reporter/report-generator.js]
Logger[src/utils/logger.js]
end
subgraph "配置层"
Config[playwright.config.ts]
Package[package.json]
DefaultCfg[config/default.json]
end
subgraph "工具脚本"
RunTests[scripts/run-tests.js]
end
Runner --> Healer
Runner --> Reporter
Runner --> Logger
Runner --> Config
Runner --> Package
Runner --> DefaultCfg
RunTests --> Config
```

**图表来源**
- [src/runner/index.js:1-1418](file://src/runner/index.js#L1-L1418)
- [src/agents/test-healer.js:1-329](file://src/agents/test-healer.js#L1-L329)
- [playwright.config.ts:1-90](file://playwright.config.ts#L1-L90)

## 核心组件
本项目的核心组件包括：
- **测试执行器**：负责测试文件的批量执行、错误收集和后处理
- **AI诊断Agent**：提供智能故障分析和代码修复建议
- **报告生成器**：生成详细的HTML测试报告
- **日志系统**：统一的日志管理和AI交互追踪
- **配置管理**：支持多种配置方式和环境变量

**章节来源**
- [src/runner/index.js:108-361](file://src/runner/index.js#L108-L361)
- [src/agents/test-healer.js:17-329](file://src/agents/test-healer.js#L17-L329)
- [src/reporter/report-generator.js:42-111](file://src/reporter/report-generator.js#L42-L111)

## 架构概览
核心运行器采用分层架构设计，从底层的Playwright测试执行到顶层的AI智能诊断，形成了完整的测试自动化闭环。

```mermaid
sequenceDiagram
participant User as 用户
participant Runner as 测试执行器
participant Healer as AI诊断Agent
participant Browser as Playwright浏览器
participant Report as 报告生成器
User->>Runner : 启动测试执行
Runner->>Browser : 批量执行测试用例
Browser-->>Runner : 返回执行结果和错误信息
Runner->>Runner : 解析失败信息
Runner->>Healer : 调用AI诊断分析
Healer-->>Runner : 返回诊断结果和修复建议
Runner->>Runner : 执行自动修复或人工确认
Runner->>Report : 生成综合测试报告
Report-->>User : 展示详细测试结果
```

**图表来源**
- [src/runner/index.js:835-1412](file://src/runner/index.js#L835-L1412)
- [src/agents/test-healer.js:75-241](file://src/agents/test-healer.js#L75-L241)

## 详细组件分析

### autoRepairScript() - 自动修复API

autoRepairScript()是核心的AI自动修复接口，能够智能分析测试失败原因并生成修复方案。

#### 方法签名
```javascript
async function autoRepairScript(specFile, failureInfo, logFilePath, baseDir)
```

#### 参数说明
- **specFile** (`string`): 要修复的测试文件绝对路径
- **failureInfo** (`object`): 失败信息对象，包含以下属性：
  - `testName`: 测试用例名称
  - `errorMessage`: 错误消息
  - `errorLocation`: 错误位置信息
  - `screenshotPath`: 截图文件路径
  - `errorContext`: 错误上下文DOM片段
  - `domSnippet`: DOM快照内容
- **logFilePath** (`string`): 日志文件路径
- **baseDir** (`string`): 项目基础目录

#### 返回值
- **Promise<void>**: 无返回值，直接修改测试文件

#### 异常处理
- 文件读写异常：自动恢复备份文件
- AI诊断失败：记录错误日志并跳过修复
- 测试验证失败：恢复原文件并记录修复历史

#### 调用流程
```mermaid
flowchart TD
Start([开始自动修复]) --> Backup[备份原文件]
Backup --> Diagnose[AI诊断失败原因]
Diagnose --> ExtractLocator[提取失败定位器]
ExtractLocator --> TryTargetedFix{定位器替换可行?}
TryTargetedFix --> |是| TargetedFix[执行精准定位器替换]
TryTargetedFix --> |否| FullFix[执行全量代码修复]
TargetedFix --> Verify[验证修复结果]
FullFix --> Verify
Verify --> VerifyPass{验证通过?}
VerifyPass --> |是| Success[修复完成]
VerifyPass --> |否| Restore[恢复备份文件]
Restore --> NextRound{还有剩余轮次?}
NextRound --> |是| Diagnose
NextRound --> |否| MaxRounds[达到最大修复轮次]
Success --> End([结束])
MaxRounds --> End
```

**图表来源**
- [src/runner/index.js:110-309](file://src/runner/index.js#L110-L309)

**章节来源**
- [src/runner/index.js:110-309](file://src/runner/index.js#L110-L309)

### analyzeFailure() - AI诊断API

analyzeFailure()提供智能的测试失败分析能力，结合AI模型生成详细的诊断报告。

#### 方法签名
```javascript
async function analyzeFailure(failureInfo, logFilePath)
```

#### 参数说明
- **failureInfo** (`object`): 失败信息对象（同上）
- **logFilePath** (`string`): 日志文件路径

#### 返回值
- **Promise<object>**: 诊断结果对象，包含：
  - `rootCause`: 根本原因
  - `fixSuggestion`: 修复建议
  - `confidence`: 置信度
  - `raw`: 原始AI响应

#### 异常处理
- AI服务不可用：降级为手动模式
- 文件读取失败：记录警告并返回null
- 网络请求超时：重试机制和错误日志

#### 诊断流程
```mermaid
sequenceDiagram
participant Analyzer as 分析器
participant Vision as 视觉分析
participant Ollama as AI模型
participant Parser as 结果解析
Analyzer->>Vision : 截图视觉分析
Vision-->>Analyzer : 视觉结果
Analyzer->>Ollama : 组装诊断提示词
Ollama-->>Analyzer : AI诊断结果
Analyzer->>Parser : 解析标准化结果
Parser-->>Analyzer : 标准化诊断对象
```

**图表来源**
- [src/agents/test-healer.js:75-206](file://src/agents/test-healer.js#L75-L206)

**章节来源**
- [src/runner/index.js:328-361](file://src/runner/index.js#L328-L361)
- [src/agents/test-healer.js:75-206](file://src/agents/test-healer.js#L75-L206)

### runTestBatch() - 批量执行API

runTestBatch()负责批量执行测试用例，支持分批处理和进度跟踪。

#### 方法签名
```javascript
function runTestBatch(files, baseDir, browser, isHeaded, logFilePath, batchInfo, runName, batchIndex)
```

#### 参数说明
- **files** (`string[]`): 要执行的测试文件名数组
- **baseDir** (`string`): 项目基础目录
- **browser** (`string`): 浏览器类型（chromium/firefox/webkit）
- **isHeaded** (`boolean`): 是否显示浏览器界面
- **logFilePath** (`string`): 日志文件路径
- **batchInfo** (`object`, 可选): 批次信息对象
- **runName** (`string`, 可选): 运行名称
- **batchIndex** (`number`, 可选): 批次索引

#### 返回值
- **Promise<object>**: 执行结果对象
  - `code` (`number`): 退出码
  - `testOutput` (`string`): 测试输出内容

#### 性能特性
- 支持并行执行（fullyParallel: true）
- 自动重试机制（CI环境重试2次，开发环境重试1次）
- 智能批次管理（默认每批最多5个用例）

**章节来源**
- [src/runner/index.js:463-508](file://src/runner/index.js#L463-L508)

### createTempConfig() - 临时配置API

createTempConfig()动态生成Playwright临时配置文件，解决Windows平台中文文件名兼容性问题。

#### 方法签名
```javascript
function createTempConfig(baseDir, selectedFiles, runName, batchIndex)
```

#### 参数说明
- **baseDir** (`string`): 项目基础目录
- **selectedFiles** (`string[]`): 选中的测试文件名数组
- **runName** (`string`, 可选): 运行名称
- **batchIndex** (`number`, 可选): 批次索引

#### 返回值
- **string**: 临时配置文件路径

#### 配置特性
- **中文文件名支持**: 将测试文件名写入配置文件，避免CMD参数编码问题
- **多浏览器支持**: 自动配置chromium、firefox、webkit三个浏览器项目
- **报告集成**: 配置自定义报告生成器和Blob报告输出
- **认证集成**: 自动加载auth.json认证状态

**章节来源**
- [src/runner/index.js:387-449](file://src/runner/index.js#L387-L449)

## 依赖分析

### 外部依赖关系
```mermaid
graph LR
subgraph "外部库"
Playwright[playwright ^1.60.0]
Ollama[ollama-client]
Dotenv[dotenv ^16.4.7]
AdmZip[adm-zip ^0.5.17]
end
subgraph "内部模块"
Runner[src/runner/index.js]
Healer[src/agents/test-healer.js]
Reporter[src/reporter/report-generator.js]
Logger[src/utils/logger.js]
end
Runner --> Playwright
Runner --> Healer
Runner --> Reporter
Runner --> Logger
Healer --> Ollama
Runner --> Dotenv
Reporter --> AdmZip
```

**图表来源**
- [package.json:39-54](file://package.json#L39-L54)
- [src/runner/index.js:7-18](file://src/runner/index.js#L7-L18)

### 内部模块耦合
- **Runner** ↔ **Healer**: 通过TestHealerAgent类实例交互
- **Runner** ↔ **Reporter**: 通过generateReport()函数调用
- **Runner** ↔ **Logger**: 通过Logger类实例进行日志记录
- **Runner** ↔ **Config**: 通过playwright.config.ts配置文件

**章节来源**
- [package.json:1-56](file://package.json#L1-L56)
- [src/runner/index.js:12-18](file://src/runner/index.js#L12-L18)

## 性能考虑

### 执行性能优化
1. **并行执行**: fullyParallel: true启用多进程并行测试
2. **智能批次**: 最大批次大小5，平衡内存使用和执行效率
3. **缓存机制**: 自动认证状态复用，避免重复登录
4. **增量修复**: 定位器优先替换，减少全量代码修改

### 内存管理
- **临时文件清理**: 执行完成后自动删除临时配置文件
- **日志轮转**: 10MB自动轮转，防止日志文件过大
- **资源释放**: 浏览器实例在使用后及时关闭

### 网络性能
- **AI请求优化**: 本地Ollama模型，减少网络延迟
- **批量报告合并**: 使用execSync合并多个blob报告
- **并发控制**: workers: process.env.CI ? 1 : '50%'根据环境调整

## 故障排除指南

### 常见错误码对照表

| 错误码 | 错误类型 | 可能原因 | 解决方案 |
|--------|----------|----------|----------|
| 0 | 成功 | 测试执行成功 | 无需处理 |
| 1 | 一般失败 | 测试用例失败 | 检查测试逻辑和页面元素 |
| 2 | 配置错误 | Playwright配置问题 | 检查playwright.config.ts |
| 3 | AI服务不可用 | Ollama服务未启动 | 启动Ollama服务 |
| 4 | 文件不存在 | 测试文件或配置缺失 | 检查文件路径和权限 |
| 5 | 超时错误 | 网络或页面加载超时 | 增加等待时间或检查网络 |

### 错误诊断流程
```mermaid
flowchart TD
ErrorDetected[检测到错误] --> CheckType{错误类型}
CheckType --> |配置错误| CheckConfig[检查配置文件]
CheckType --> |AI服务错误| CheckAI[检查AI服务]
CheckType --> |文件错误| CheckFile[检查文件路径]
CheckType --> |超时错误| CheckNetwork[检查网络连接]
CheckConfig --> FixConfig[修正配置]
CheckAI --> StartOllama[启动Ollama服务]
CheckFile --> FixPath[修正文件路径]
CheckNetwork --> FixNetwork[检查网络设置]
FixConfig --> Retry[重试执行]
StartOllama --> Retry
FixPath --> Retry
FixNetwork --> Retry
Retry --> Success{执行成功?}
Success --> |是| Complete[完成]
Success --> |否| LogError[记录详细错误]
LogError --> ManualFix[手动修复]
```

### 调试技巧
1. **启用详细日志**: 设置LOG_LEVEL=DEBUG查看AI交互详情
2. **检查临时文件**: 查看生成的临时配置文件确认参数正确
3. **验证AI模型**: 使用checkAIService()检查Ollama服务状态
4. **手动执行**: 使用createTempConfig()生成配置后手动运行Playwright

**章节来源**
- [src/utils/logger.js:11-101](file://src/utils/logger.js#L11-L101)
- [src/runner/index.js:313-324](file://src/runner/index.js#L313-L324)

## 结论
核心运行器API提供了完整的自动化测试执行解决方案，通过AI智能诊断和自动修复显著提升了测试维护效率。系统采用模块化设计，具有良好的扩展性和稳定性，适合企业级的WebUI自动化测试需求。

## 附录

### API使用示例

#### 基本测试执行
```javascript
// 批量执行测试用例
const result = await runTestBatch(
    ['test1.spec.ts', 'test2.spec.ts'],
    process.cwd(),
    'chromium',
    false,
    logFilePath,
    null,
    'my-run',
    0
);
console.log(`执行结果: ${result.code}`);
```

#### AI自动修复集成
```javascript
// 准备失败信息
const failureInfo = {
    testName: '登录测试',
    errorMessage: 'locator.click: Timeout 30000ms',
    errorLocation: 'tests/login.spec.ts:45',
    screenshotPath: 'logs/failure_123.png'
};

// 执行自动修复
await autoRepairScript(
    'tests/login.spec.ts',
    failureInfo,
    logFilePath,
    process.cwd()
);
```

#### 自定义配置生成
```javascript
// 生成临时配置文件
const configPath = createTempConfig(
    process.cwd(),
    ['*.spec.ts'],
    'custom-run-name',
    1
);

// 使用配置执行测试
const child = spawn('npx', ['playwright', 'test', '--config', path.basename(configPath)]);
```

### 环境配置建议
1. **Node.js版本**: 16.0以上
2. **Playwright浏览器**: chromium, firefox, webkit
3. **AI服务**: Ollama本地模型
4. **内存要求**: 至少4GB RAM
5. **存储空间**: 至少1GB可用空间