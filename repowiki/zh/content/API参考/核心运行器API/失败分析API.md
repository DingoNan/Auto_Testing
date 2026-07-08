# 失败分析API

<cite>
**本文档引用的文件**
- [src/agents/test-healer.js](file://src/agents/test-healer.js)
- [src/runner/index.js](file://src/runner/index.js)
- [src/ollama/client.js](file://src/ollama/client.js)
- [playwright.config.ts](file://playwright.config.ts)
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
本文件面向“失败分析API”的使用者与维护者，系统性阐述 analyzeFailure() 方法的实现细节与使用方式。该API基于AI诊断引擎对测试失败进行根因分析、修复建议生成与置信度评估，覆盖参数结构、AI诊断流程、错误上下文处理、诊断选项配置以及完整的使用示例。读者无需深厚的编程背景，也可通过本文快速理解并正确使用该能力。

## 项目结构
围绕失败分析API的关键文件与职责如下：
- src/agents/test-healer.js：AI诊断与自动修复的核心Agent，负责页面上下文捕获、AI提示词构建、结果解析与修复建议生成。
- src/runner/index.js：测试执行后处理入口，负责提取失败信息、调用 analyzeFailure()、打印诊断结果并引导后续修复流程。
- src/ollama/client.js：AI客户端封装，支持本地Ollama与云端DeepSeek两种模式，统一generate/vision接口。
- playwright.config.ts：Playwright全局配置，确保测试执行过程中开启截图、视频、Trace等附件，为失败分析提供基础素材。

```mermaid
graph TB
Runner["Runner<br/>src/runner/index.js"] --> Healer["TestHealerAgent<br/>src/agents/test-healer.js"]
Healer --> Ollama["OllamaClient<br/>src/ollama/client.js"]
Runner --> PWConfig["Playwright配置<br/>playwright.config.ts"]
Healer --> PWConfig
```

图表来源
- [src/runner/index.js:328-361](file://src/runner/index.js#L328-L361)
- [src/agents/test-healer.js:17-20](file://src/agents/test-healer.js#L17-L20)
- [src/ollama/client.js:15-29](file://src/ollama/client.js#L15-L29)
- [playwright.config.ts:26-52](file://playwright.config.ts#L26-L52)

章节来源
- [src/runner/index.js:328-361](file://src/runner/index.js#L328-L361)
- [src/agents/test-healer.js:17-20](file://src/agents/test-healer.js#L17-L20)
- [src/ollama/client.js:15-29](file://src/ollama/client.js#L15-L29)
- [playwright.config.ts:26-52](file://playwright.config.ts#L26-L52)

## 核心组件
- analyzeFailure(failureInfo, logFilePath)：失败分析入口函数，接收失败信息对象，调用TestHealerAgent.diagnose()，输出根因、修复建议与置信度，并记录日志。
- TestHealerAgent：AI诊断Agent，负责页面上下文捕获、视觉分析（本地模式）、提示词构造、LLM调用与结果解析。
- OllamaClient：AI服务客户端，支持本地Ollama与云端DeepSeek，提供generate与vision接口及健康检查。

章节来源
- [src/runner/index.js:328-361](file://src/runner/index.js#L328-L361)
- [src/agents/test-healer.js:17-20](file://src/agents/test-healer.js#L17-L20)
- [src/ollama/client.js:15-29](file://src/ollama/client.js#L15-L29)

## 架构总览
失败分析的整体流程如下：
- Runner从测试执行产物中提取失败信息（测试名、错误消息、错误位置、截图路径、错误上下文等）。
- Runner将失败信息封装为diagnoseOptions并调用Healer.diagnose()。
- Healer根据配置决定是否启用视觉分析（本地模式才支持），并拼装提示词（含测试名、错误消息、错误位置、页面ARIA快照、控制台日志、DOM片段、测试源码等）。
- Healer通过OllamaClient调用LLM，得到结构化输出后解析为根因、修复建议与置信度。
- Runner记录诊断结果并打印到控制台与日志文件。

```mermaid
sequenceDiagram
participant Runner as "Runner<br/>src/runner/index.js"
participant Healer as "TestHealerAgent<br/>src/agents/test-healer.js"
participant Ollama as "OllamaClient<br/>src/ollama/client.js"
Runner->>Runner : "提取失败信息"
Runner->>Runner : "组装 diagnoseOptions"
Runner->>Healer : "diagnose(diagnoseOptions)"
Healer->>Healer : "可选：本地视觉分析"
Healer->>Healer : "拼装提示词含ARIA、控制台、DOM、源码"
Healer->>Ollama : "generate(prompt, options)"
Ollama-->>Healer : "LLM响应"
Healer->>Healer : "_parseDiagnosis() 解析"
Healer-->>Runner : "{rootCause, fixSuggestion, confidence}"
Runner->>Runner : "记录日志并打印结果"
```

图表来源
- [src/runner/index.js:328-361](file://src/runner/index.js#L328-L361)
- [src/agents/test-healer.js:75-206](file://src/agents/test-healer.js#L75-L206)
- [src/ollama/client.js:362-388](file://src/ollama/client.js#L362-L388)

## 详细组件分析

### analyzeFailure() 方法详解
- 入口与职责
  - 接收 failureInfo 与 logFilePath。
  - 实例化 TestHealerAgent。
  - 将 failureInfo 中的 errorContext（即错误上下文）注入为 domSnippet，以增强AI分析。
  - 调用 healer.diagnose(diagnoseOptions) 获取诊断结果。
  - 记录诊断日志并打印到控制台。
  - 返回诊断结果；若异常，记录警告并返回null。

- 参数结构（failureInfo对象）
  - testName：测试名称（字符串）
  - errorMessage：错误消息（字符串）
  - errorLocation：错误位置（字符串，格式为“文件路径:行号”或“文件路径:”）
  - screenshotPath：失败截图路径（字符串，可选）
  - errorContext：错误上下文（字符串，通常为ARIA快照与源码片段，来自error-context.md）

- 诊断选项配置
  - testName、errorMessage、errorLocation、screenshotPath、domSnippet（由errorContext注入）共同构成诊断输入。
  - Healer在诊断时还会读取页面ARIA快照、控制台日志与测试源码（若可读取），进一步丰富上下文。

- 诊断流程要点
  - 本地模式下优先启用视觉分析（基于截图），云端模式不支持视觉分析。
  - 严格区分“截图视觉分析结果优先于文本错误消息”，当视觉分析发现业务错误提示时，以视觉结果为准。
  - 若错误消息指向“找不到成功提示”且最后一步为“提交/保存/确定”，强烈怀疑服务端校验失败（如数据冲突），而非定位器问题。

- 结果解析与置信度
  - Healer内部通过正则解析LLM输出，提取“根本原因”、“修复方案”、“置信度”。
  - 默认置信度为“中等”，若LLM未明确给出，则采用该默认值。

- 修复建议生成
  - 若传入 failedCode，Healer.suggestFix() 可基于诊断结果生成修复后的完整测试代码。
  - 修复建议遵循语义化定位器（getByRole/getByText/getByTestId）与等待策略优化。

章节来源
- [src/runner/index.js:328-361](file://src/runner/index.js#L328-L361)
- [src/agents/test-healer.js:75-206](file://src/agents/test-healer.js#L75-L206)
- [src/agents/test-healer.js:308-325](file://src/agents/test-healer.js#L308-L325)

### TestHealerAgent 诊断流程
- 页面上下文捕获（capturePageContext）
  - 截图：保存全屏截图至 logs/failure_时间戳.png。
  - ARIA快照：通过page.locator('body').ariaSnapshot()获取页面ARIA结构。
  - 控制台日志：读取最近若干条控制台消息，辅助定位前端错误。

- 视觉分析（本地模式）
  - 读取失败截图并Base64编码，调用OllamaClient.vision()进行视觉识别。
  - 提示词聚焦于页面错误提示、弹窗/表单/列表页状态、业务校验错误（如“编码重复”、“名称已存在”等）。

- 提示词构造（diagnose）
  - 基础信息：测试名、错误消息、错误位置。
  - 视觉分析结果：若可用，优先加入AI视觉分析结果。
  - 页面状态：URL、ARIA快照、控制台日志。
  - DOM片段：domSnippet（ARIA结构与可见文本）。
  - 测试源码：从errorLocation解析文件路径，读取源码以提供精确修复建议。
  - 结构化输出要求：根本原因、修复方案、置信度。

- 结果解析（_parseDiagnosis）
  - 去除Markdown格式，标准化字段分隔符。
  - 使用正则提取三要素：根本原因、修复方案、置信度。

- 自动修复（autoFix/suggestFix）
  - autoFix：捕获上下文→诊断→生成修复代码（可选）。
  - suggestFix：基于诊断结果生成修复后的完整测试代码，保持原有逻辑不变，仅修复导致失败的部分。

章节来源
- [src/agents/test-healer.js:27-67](file://src/agents/test-healer.js#L27-L67)
- [src/agents/test-healer.js:75-206](file://src/agents/test-healer.js#L75-L206)
- [src/agents/test-healer.js:214-241](file://src/agents/test-healer.js#L214-L241)
- [src/agents/test-healer.js:249-277](file://src/agents/test-healer.js#L249-L277)
- [src/agents/test-healer.js:308-325](file://src/agents/test-healer.js#L308-L325)

### OllamaClient 诊断选项与模式
- 模式切换
  - 本地Ollama：默认模式，支持generate与vision。
  - 云端DeepSeek：通过CLOUD_AI_ENABLED=true启用，支持generate与vision（OpenAI兼容格式）。

- 诊断选项
  - temperature：控制随机性（默认0.2~0.3，保证输出稳定）。
  - maxTokens：限制最大输出长度（默认4096）。
  - model：默认模型（如qwen2.5-coder:32b，或DeepSeek模型）。
  - system：系统提示词（由Healer构造，指导AI按结构化格式输出）。

- 健康检查
  - checkHealth()：检查AI服务可用性、模型是否存在、默认模型匹配情况等。
  - ping()：快速探测AI服务连通性。

章节来源
- [src/ollama/client.js:15-29](file://src/ollama/client.js#L15-L29)
- [src/ollama/client.js:285-343](file://src/ollama/client.js#L285-L343)
- [src/ollama/client.js:362-388](file://src/ollama/client.js#L362-L388)
- [src/ollama/client.js:395-410](file://src/ollama/client.js#L395-L410)

### 使用示例与最佳实践
- 基本调用
  - Runner在测试执行后自动提取失败信息并调用 analyzeFailure()，无需手工干预。
  - 若需手动调用，可参考以下步骤：
    1) 准备 failureInfo 对象，包含 testName、errorMessage、errorLocation、screenshotPath、errorContext。
    2) 调用 analyzeFailure(failureInfo, logFilePath)。
    3) 读取返回的诊断结果：rootCause、fixSuggestion、confidence。
    4) 根据置信度决定是否继续自动修复或人工介入。

- 诊断结果解析
  - 根本原因：一句话说明失败的最可能原因。
  - 修复方案：具体的代码变更建议（文件、行号、修改内容）。
  - 置信度：高/中/低，用于判断建议可靠性。

- 修复建议生成
  - 若传入 failedCode，可调用 suggestFix() 获取修复后的完整测试代码。
  - 建议优先使用语义化定位器与适当等待策略，避免硬编码等待时间。

- 错误上下文处理
  - errorContext（domSnippet）通常来自error-context.md，包含ARIA快照与源码片段，显著提升AI诊断准确性。
  - Healer会从domSnippet中抽取可见文本，辅助识别业务错误提示（如“编码重复”、“名称已存在”）。

章节来源
- [src/runner/index.js:328-361](file://src/runner/index.js#L328-L361)
- [src/agents/test-healer.js:158-192](file://src/agents/test-healer.js#L158-L192)
- [src/agents/test-healer.js:249-277](file://src/agents/test-healer.js#L249-L277)

## 依赖关系分析
- Runner 依赖 TestHealerAgent 进行诊断。
- TestHealerAgent 依赖 OllamaClient 进行LLM调用与视觉分析。
- Playwright配置确保测试执行时生成截图、视频与Trace，为失败分析提供基础素材。

```mermaid
classDiagram
class Runner {
+analyzeFailure(failureInfo, logFilePath)
}
class TestHealerAgent {
+diagnose(failureInfo, pageContext)
+autoFix(page, failureInfo)
+suggestFix(currentCode, diagnosis)
-_parseDiagnosis(raw)
}
class OllamaClient {
+generate(prompt, options)
+vision(imageBase64, prompt)
+checkHealth()
+ping()
}
Runner --> TestHealerAgent : "调用"
TestHealerAgent --> OllamaClient : "使用"
```

图表来源
- [src/runner/index.js:328-361](file://src/runner/index.js#L328-L361)
- [src/agents/test-healer.js:75-206](file://src/agents/test-healer.js#L75-L206)
- [src/ollama/client.js:362-388](file://src/ollama/client.js#L362-L388)

章节来源
- [src/runner/index.js:328-361](file://src/runner/index.js#L328-L361)
- [src/agents/test-healer.js:75-206](file://src/agents/test-healer.js#L75-L206)
- [src/ollama/client.js:362-388](file://src/ollama/client.js#L362-L388)

## 性能考量
- 本地模式下的视觉分析会读取截图文件并进行Base64编码，建议确保截图路径有效且文件大小适中，避免影响诊断速度。
- Healer在诊断时会读取测试源码与ARIA快照，建议控制DOM片段长度（默认截断至3000字符以内），以平衡准确性与性能。
- OllamaClient默认temperature较低（0.2~0.3），有助于减少LLM输出波动，提高诊断稳定性。
- 若使用云端DeepSeek，网络延迟可能成为瓶颈，建议在网络稳定环境下使用。

## 故障排除指南
- AI服务不可用
  - 使用 OllamaClient.checkHealth() 检查AI服务状态与模型可用性。
  - 若为本地Ollama，确认服务已启动且默认模型已拉取。
  - 若为云端DeepSeek，确认API密钥与基础地址配置正确。

- 诊断结果为空或不准确
  - 确保 failureInfo 中包含有效的 errorContext（domSnippet）。
  - 检查截图路径是否有效，本地模式下视觉分析可显著提升准确性。
  - 确认Playwright配置已开启截图、视频与Trace，以便收集失败时的上下文素材。

- 修复建议不符合预期
  - 检查Healer的系统提示词是否被正确注入。
  - 确认failedCode参数传入正确，以便生成精确的修复代码。
  - 若置信度为“低”，建议结合人工验证与二次诊断。

章节来源
- [src/ollama/client.js:285-343](file://src/ollama/client.js#L285-L343)
- [src/agents/test-healer.js:158-192](file://src/agents/test-healer.js#L158-L192)
- [playwright.config.ts:45-48](file://playwright.config.ts#L45-L48)

## 结论
失败分析API通过结构化的参数输入、丰富的错误上下文与稳定的AI诊断流程，实现了对测试失败的高效根因定位与修复建议生成。配合本地/云端双模式的AI服务与Playwright的全量采集能力，能够在复杂场景下提供高可靠性的自动化诊断与修复支持。建议在生产环境中结合日志与人工复核，持续优化诊断提示词与修复策略。

## 附录

### 诊断选项配置清单
- testName：测试名称（字符串）
- errorMessage：错误消息（字符串）
- errorLocation：错误位置（字符串，“文件路径:行号”或“文件路径:”）
- screenshotPath：失败截图路径（字符串，可选）
- domSnippet：错误上下文（字符串，通常为ARIA快照与源码片段）

章节来源
- [src/runner/index.js:334-340](file://src/runner/index.js#L334-L340)
- [src/agents/test-healer.js:158-192](file://src/agents/test-healer.js#L158-L192)