# AI测试自愈器

<cite>
**本文档引用的文件**
- [src/agents/test-healer.js](file://src/agents/test-healer.js)
- [src/ollama/client.js](file://src/ollama/client.js)
- [src/utils/logger.js](file://src/utils/logger.js)
- [src/reporter/custom-reporter.js](file://src/reporter/custom-reporter.js)
- [prompt-templates/PromptTemplateManager.js](file://prompt-templates/PromptTemplateManager.js)
- [prompt-templates/index.json](file://prompt-templates/index.json)
- [prompt-templates/login-test.md](file://prompt-templates/login-test.md)
- [prompt-templates/form-test.md](file://prompt-templates/form-test.md)
- [playwright.config.ts](file://playwright.config.ts)
- [package.json](file://package.json)
- [tests/UC-ZH-08-01-会议管理-增删改查.spec.ts](file://tests/UC-ZH-08-01-会议管理-增删改查.spec.ts)
- [tests/fixtures/global-setup.js](file://tests/fixtures/global-setup.js)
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
本项目是一个基于Playwright的AI测试自愈器，能够在测试失败时自动捕获页面上下文（截图、ARIA结构、控制台日志），结合本地或云端LLM进行失败诊断与修复建议生成，并可直接输出可执行的修复代码。其核心能力包括：
- 失败上下文采集：截图、ARIA快照、控制台日志
- AI诊断：结合视觉分析与文本分析，给出根因与修复建议
- 修复建议生成：定位器修复、页面元素重建、操作步骤重排等策略
- 与Ollama/DeepSeek集成：本地或云端模型无缝切换
- 与Playwright报告系统集成：失败根因分类与报告生成

## 项目结构
项目采用模块化组织，主要目录与职责如下：
- src/agents：测试自愈Agent实现（TestHealerAgent）
- src/ollama：AI客户端封装（本地Ollama与云端DeepSeek）
- src/reporter：自定义Playwright Reporter，负责失败根因分类与报告生成
- prompt-templates：Prompt模板体系，支持模板注册、渲染与自动匹配
- tests：测试用例集合
- scripts：构建与脚本工具
- config：默认配置
- playback-reports：测试回放报告输出目录

```mermaid
graph TB
subgraph "测试执行层"
PW["Playwright 测试框架"]
CR["自定义 Reporter"]
end
subgraph "AI诊断层"
TH["TestHealerAgent<br/>失败诊断与修复"]
OC["OllamaClient<br/>本地/云端AI服务"]
PTM["PromptTemplateManager<br/>模板渲染"]
end
subgraph "工具与基础设施"
LG["Logger<br/>日志与AI交互记录"]
FS["文件系统<br/>截图/报告/日志"]
end
PW --> CR
CR --> TH
TH --> OC
TH --> PTM
TH --> LG
OC --> LG
CR --> FS
TH --> FS
```

图表来源
- [src/agents/test-healer.js:1-329](file://src/agents/test-healer.js#L1-L329)
- [src/ollama/client.js:1-533](file://src/ollama/client.js#L1-L533)
- [src/reporter/custom-reporter.js:1-424](file://src/reporter/custom-reporter.js#L1-L424)
- [prompt-templates/PromptTemplateManager.js:1-359](file://prompt-templates/PromptTemplateManager.js#L1-L359)
- [src/utils/logger.js:1-101](file://src/utils/logger.js#L1-L101)

章节来源
- [playwright.config.ts:1-90](file://playwright.config.ts#L1-L90)
- [package.json:1-56](file://package.json#L1-L56)

## 核心组件
- TestHealerAgent：失败诊断与修复的核心Agent，负责采集页面上下文、调用AI进行诊断、生成修复建议与代码。
- OllamaClient：统一的AI服务客户端，支持本地Ollama与云端DeepSeek，提供健康检查、模型列表、文本/视觉生成等能力。
- PromptTemplateManager：Prompt模板管理器，支持模板注册、渲染、条件区块、循环、变量注入与自动匹配。
- CustomReporter：自定义Playwright Reporter，负责失败根因分类、步骤级明细采集与报告生成。
- Logger：统一日志模块，支持日志级别、文件轮转、AI交互详情记录。

章节来源
- [src/agents/test-healer.js:17-329](file://src/agents/test-healer.js#L17-L329)
- [src/ollama/client.js:15-533](file://src/ollama/client.js#L15-L533)
- [prompt-templates/PromptTemplateManager.js:76-359](file://prompt-templates/PromptTemplateManager.js#L76-L359)
- [src/reporter/custom-reporter.js:17-424](file://src/reporter/custom-reporter.js#L17-L424)
- [src/utils/logger.js:11-101](file://src/utils/logger.js#L11-L101)

## 架构总览
AI测试自愈器的整体工作流如下：
- 测试执行阶段：Playwright执行测试，Reporter记录步骤与失败信息
- 失败检测阶段：Reporter分析失败根因并生成报告
- 诊断阶段：TestHealerAgent采集页面上下文（截图、ARIA快照、控制台日志），调用OllamaClient进行AI诊断
- 修复建议阶段：根据诊断结果生成修复建议与代码
- 应用阶段：将修复建议应用于测试代码或页面元素重建

```mermaid
sequenceDiagram
participant T as "测试用例"
participant R as "CustomReporter"
participant H as "TestHealerAgent"
participant O as "OllamaClient"
participant L as "Logger"
T->>R : 执行测试并记录步骤
R-->>T : 失败根因分类与报告
T->>H : 触发失败诊断
H->>H : capturePageContext()<br/>截图/ARIA/控制台
H->>O : generate()/vision()<br/>AI诊断
O-->>H : 诊断结果
H->>H : suggestFix()/suggestLocator()<br/>生成修复建议
H-->>T : 返回诊断与修复建议
O->>L : 记录AI交互详情
```

图表来源
- [src/reporter/custom-reporter.js:17-424](file://src/reporter/custom-reporter.js#L17-L424)
- [src/agents/test-healer.js:27-241](file://src/agents/test-healer.js#L27-L241)
- [src/ollama/client.js:362-410](file://src/ollama/client.js#L362-L410)
- [src/utils/logger.js:75-97](file://src/utils/logger.js#L75-L97)

## 详细组件分析

### TestHealerAgent 类分析
TestHealerAgent是自愈器的核心，负责失败诊断与修复建议生成。其关键方法包括：
- capturePageContext：采集失败时刻的截图、ARIA快照与控制台日志
- diagnose：综合截图视觉分析、ARIA结构、控制台日志与错误信息进行AI诊断
- autoFix：自动修复流水线，串联上下文采集、诊断与修复代码生成
- suggestFix：基于诊断结果生成修复后的测试代码
- suggestLocator：针对定位器失效场景生成新的语义化定位器

```mermaid
classDiagram
class TestHealerAgent {
+constructor()
+capturePageContext(page) object
+diagnose(failureInfo, pageContext) object
+autoFix(page, failureInfo) object
+suggestFix(currentCode, diagnosis) string
+suggestLocator(currentSelector, pageHtml) string
-_parseDiagnosis(raw) object
}
class OllamaClient {
+generate(prompt, options) object
+vision(imageBase64, prompt) object
+checkHealth() object
+ping() boolean
}
TestHealerAgent --> OllamaClient : "调用AI服务"
```

图表来源
- [src/agents/test-healer.js:17-329](file://src/agents/test-healer.js#L17-L329)
- [src/ollama/client.js:15-533](file://src/ollama/client.js#L15-L533)

章节来源
- [src/agents/test-healer.js:27-241](file://src/agents/test-healer.js#L27-L241)
- [src/agents/test-healer.js:249-301](file://src/agents/test-healer.js#L249-L301)
- [src/agents/test-healer.js:308-325](file://src/agents/test-healer.js#L308-L325)

### OllamaClient 类分析
OllamaClient提供统一的AI服务访问接口，支持本地Ollama与云端DeepSeek两种模式：
- 本地模式：通过HTTP请求调用Ollama API，支持文本生成与视觉识别
- 云端模式：通过OpenAI兼容接口调用DeepSeek API，支持文本与视觉生成
- 健康检查：提供ping与checkHealth方法，便于快速判断AI服务可用性
- 日志记录：通过Logger记录AI交互详情，便于调试与审计

```mermaid
classDiagram
class OllamaClient {
+constructor(options)
+_isCloudMode() boolean
+_modeLabel() string
+generate(prompt, options) object
+vision(imageBase64, prompt) object
+generateStream(prompt, onChunk, options) object
+ping() boolean
+checkHealth() object
+listModels() array
}
```

图表来源
- [src/ollama/client.js:15-533](file://src/ollama/client.js#L15-L533)

章节来源
- [src/ollama/client.js:362-410](file://src/ollama/client.js#L362-L410)
- [src/ollama/client.js:255-343](file://src/ollama/client.js#L255-L343)

### PromptTemplateManager 类分析
PromptTemplateManager负责模板的加载、渲染与匹配：
- 模板注册：通过index.json注册模板元信息
- 模板渲染：支持变量替换、条件区块、循环与多行注入
- 自动匹配：根据测试描述关键词自动推荐最佳模板
- 系统Prompt：支持自定义系统Prompt与默认系统Prompt

```mermaid
classDiagram
class PromptTemplateManager {
+constructor(options)
+init() PromptTemplateManager
+loadRegistry() void
+loadAllTemplates() void
+render(templateId, vars, options) string
+suggestTemplate(description) object
+searchTemplates(keyword) array
+getAllTemplates() array
+getSystemPrompt(customPrompt) string
}
```

图表来源
- [prompt-templates/PromptTemplateManager.js:76-359](file://prompt-templates/PromptTemplateManager.js#L76-L359)

章节来源
- [prompt-templates/PromptTemplateManager.js:96-124](file://prompt-templates/PromptTemplateManager.js#L96-L124)
- [prompt-templates/PromptTemplateManager.js:137-156](file://prompt-templates/PromptTemplateManager.js#L137-L156)
- [prompt-templates/PromptTemplateManager.js:163-174](file://prompt-templates/PromptTemplateManager.js#L163-L174)

### CustomReporter 类分析
CustomReporter扩展Playwright Reporter，提供失败根因分类与报告生成：
- 步骤级明细：捕获每个pw:api步骤的状态与耗时
- 失败根因分析：对错误消息进行分类（超时、定位器失败、导航错误、iframe、网络、断言、其他）
- 报告生成：生成summary.json与steps.json，支持多批次合并

```mermaid
flowchart TD
Start(["测试开始"]) --> StepBegin["步骤开始<br/>记录步骤信息"]
StepBegin --> StepEnd["步骤结束<br/>统计状态与耗时"]
StepEnd --> TestEnd["测试结束<br/>收集附件与错误信息"]
TestEnd --> FailureAnalysis["失败根因分析<br/>分类统计"]
FailureAnalysis --> WriteFiles["写入summary.json/steps.json"]
WriteFiles --> End(["完成"])
```

图表来源
- [src/reporter/custom-reporter.js:55-190](file://src/reporter/custom-reporter.js#L55-L190)
- [src/reporter/custom-reporter.js:382-421](file://src/reporter/custom-reporter.js#L382-L421)

章节来源
- [src/reporter/custom-reporter.js:17-424](file://src/reporter/custom-reporter.js#L17-L424)

### Logger 类分析
Logger提供统一的日志管理能力：
- 日志级别：支持DEBUG/INFO/WARN/ERROR
- 文件轮转：按大小轮转日志文件
- AI交互记录：在DEBUG级别记录AI交互详情（prompt/response）

章节来源
- [src/utils/logger.js:11-101](file://src/utils/logger.js#L11-L101)

## 依赖关系分析
- TestHealerAgent依赖OllamaClient进行AI服务调用
- TestHealerAgent依赖Playwright的page对象进行截图与ARIA快照采集
- CustomReporter依赖Playwright Reporter API进行步骤与失败信息采集
- PromptTemplateManager与TestHealerAgent协作，将项目上下文注入诊断Prompt
- Logger贯穿AI服务调用与测试执行过程，提供日志与AI交互记录

```mermaid
graph LR
TH["TestHealerAgent"] --> OC["OllamaClient"]
TH --> PW["Playwright Page"]
CR["CustomReporter"] --> PW
TH --> PTM["PromptTemplateManager"]
TH --> LG["Logger"]
OC --> LG
```

图表来源
- [src/agents/test-healer.js:17-329](file://src/agents/test-healer.js#L17-L329)
- [src/ollama/client.js:15-533](file://src/ollama/client.js#L15-L533)
- [src/reporter/custom-reporter.js:17-424](file://src/reporter/custom-reporter.js#L17-L424)
- [prompt-templates/PromptTemplateManager.js:76-359](file://prompt-templates/PromptTemplateManager.js#L76-L359)
- [src/utils/logger.js:11-101](file://src/utils/logger.js#L11-L101)

## 性能考量
- 截图与ARIA快照：在失败时进行全页截图与ARIA快照，建议控制截图尺寸与快照长度，避免过大文件影响性能
- AI调用：合理设置temperature与maxTokens，避免过长的响应时间；在云端模式下注意网络延迟
- 日志轮转：默认10MB轮转，建议根据CI环境调整日志大小阈值
- 失败根因分类：对大量失败步骤进行聚合统计，避免重复计算

## 故障排除指南
- Ollama服务不可用
  - 检查Ollama服务是否启动，模型是否已拉取
  - 使用checkHealth方法获取详细状态信息
- 云端AI不可用
  - 检查DEEPSEEK_API_KEY与DEEPSEEK_API_BASE配置
  - 使用ping方法验证API连通性
- 认证状态异常
  - 检查auth.json是否存在且有效
  - 使用global-setup进行认证状态检查
- 日志与AI交互
  - 设置LOG_LEVEL为DEBUG以记录AI交互详情
  - 查看logs目录下的日志文件

章节来源
- [src/ollama/client.js:285-343](file://src/ollama/client.js#L285-L343)
- [src/ollama/client.js:255-279](file://src/ollama/client.js#L255-L279)
- [tests/fixtures/global-setup.js:13-62](file://tests/fixtures/global-setup.js#L13-L62)
- [src/utils/logger.js:75-97](file://src/utils/logger.js#L75-L97)

## 结论
AI测试自愈器通过将Playwright的测试执行与AI诊断相结合，实现了从失败检测到修复建议的自动化闭环。其核心优势在于：
- 多维度失败上下文采集（截图、ARIA结构、控制台日志）
- 基于本地Ollama与云端DeepSeek的灵活AI服务集成
- 可视化与文本诊断的融合，提升根因定位准确性
- 与Playwright报告系统的深度集成，便于持续改进

## 附录

### API使用示例
- 失败检测触发
  - 通过Playwright测试执行，Reporter自动记录失败信息
  - 参考：[src/reporter/custom-reporter.js:17-424](file://src/reporter/custom-reporter.js#L17-L424)
- 诊断分析执行
  - 调用TestHealerAgent.autoFix，传入page与failureInfo
  - 参考：[src/agents/test-healer.js:214-241](file://src/agents/test-healer.js#L214-L241)
- 修复建议应用
  - 使用suggestFix生成修复后的测试代码
  - 参考：[src/agents/test-healer.js:249-277](file://src/agents/test-healer.js#L249-L277)

### 与Ollama服务的集成方式
- 本地模式
  - 配置OLLAMA_HOST与OLLAMA_MODEL，默认http://localhost:11434与qwen2.5-coder:32b
  - 使用checkHealth确认模型可用
  - 参考：[src/ollama/client.js:16-29](file://src/ollama/client.js#L16-L29)、[src/ollama/client.js:285-343](file://src/ollama/client.js#L285-L343)
- 云端模式
  - 设置CLOUD_AI_ENABLED=true，配置DEEPSEEK_API_KEY与DEEPSEEK_API_BASE
  - 使用checkHealth与ping验证服务可用性
  - 参考：[src/ollama/client.js:24-28](file://src/ollama/client.js#L24-L28)、[src/ollama/client.js:255-279](file://src/ollama/client.js#L255-L279)

### 最佳实践
- 在测试配置中开启screenshot、video、trace，便于失败时回放
  - 参考：[playwright.config.ts:45-48](file://playwright.config.ts#L45-L48)
- 使用语义化定位器（getByRole/getByText/getByTestId），减少定位器失效风险
  - 参考：[src/agents/test-healer.js:120-126](file://src/agents/test-healer.js#L120-L126)
- 合理设置等待策略（waitForURL/waitForSelector），避免等待不足导致的失败
  - 参考：[src/agents/test-healer.js:123-124](file://src/agents/test-healer.js#L123-L124)
- 对于测试数据冲突（如“编码重复”、“名称已存在”），建议使用含时间戳的唯一值
  - 参考：[src/agents/test-healer.js:125](file://src/agents/test-healer.js#L125)