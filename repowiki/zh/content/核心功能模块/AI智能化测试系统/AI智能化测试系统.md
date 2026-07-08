# AI智能化测试系统

<cite>
**本文档引用的文件**
- [src/agents/test-generator.js](file://src/agents/test-generator.js)
- [src/agents/test-healer.js](file://src/agents/test-healer.js)
- [src/ollama/client.js](file://src/ollama/client.js)
- [prompt-templates/PromptTemplateManager.js](file://prompt-templates/PromptTemplateManager.js)
- [prompt-templates/index.json](file://prompt-templates/index.json)
- [.opencode/prompts/playwright-test-generator.md](file://.opencode/prompts/playwright-test-generator.md)
- [.opencode/prompts/playwright-test-healer.md](file://.opencode/prompts/playwright-test-healer.md)
- [playwright.config.ts](file://playwright.config.ts)
- [config/default.json](file://config/default.json)
- [tests/UC-ZH-08-01-会议管理-增删改查.spec.ts](file://tests/UC-ZH-08-01-会议管理-增删改查.spec.ts)
- [tests/fixtures/global-setup.js](file://tests/fixtures/global-setup.js)
- [package.json](file://package.json)
- [README.md](file://README.md)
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
本项目是一个基于 Playwright 1.60+ 与本地 Ollama AI 的智能化测试系统，提供从需求描述到测试脚本生成、从测试失败到自动修复的完整闭环。系统包含两大核心 Agent：
- AI 测试生成器(TestGeneratorAgent)：通过 ARIA 快照理解页面结构，基于自然语言描述生成高质量 Playwright 测试脚本，支持模板化 Prompt、零 Token 模式与定位器修复建议。
- AI 测试自愈器(TestHealerAgent)：在测试失败时捕获页面上下文，结合截图、ARIA 结构与控制台日志进行综合诊断，输出修复建议与修复代码。

系统还提供 Prompt 模板管理器、Ollama 客户端、Playwright 配置与测试示例，形成完整的测试自动化与智能化修复体系。

## 项目结构
项目采用模块化组织，核心目录与职责如下：
- src/agents：AI Agent 实现（测试生成器、测试自愈器）
- src/ollama：Ollama 客户端封装，支持本地与云端模式
- prompt-templates：Prompt 模板注册与渲染引擎
- tests：测试用例示例与全局设置
- config：系统默认配置
- scripts：构建与运行脚本
- .opencode/prompts：外部集成提示词模板
- playwright.config.ts：Playwright 测试配置

```mermaid
graph TB
subgraph "核心模块"
TG["TestGeneratorAgent<br/>测试生成器"]
TH["TestHealerAgent<br/>测试自愈器"]
OC["OllamaClient<br/>AI 客户端"]
PTM["PromptTemplateManager<br/>模板管理器"]
end
subgraph "测试与配置"
PC["playwright.config.ts"]
CFG["config/default.json"]
TS["tests/*"]
GS["global-setup.js"]
end
subgraph "外部集成"
PROMPT_GEN[".opencode/prompts/<br/>playwright-test-generator.md"]
PROMPT_HEAL[".opencode/prompts/<br/>playwright-test-healer.md"]
end
TG --> OC
TH --> OC
TG --> PTM
TG --> PC
TH --> PC
TG --> TS
TH --> TS
PC --> TS
PC --> GS
PTM --> PROMPT_GEN
PTM --> PROMPT_HEAL
```

图表来源
- [src/agents/test-generator.js:1-781](file://src/agents/test-generator.js#L1-L781)
- [src/agents/test-healer.js:1-329](file://src/agents/test-healer.js#L1-L329)
- [src/ollama/client.js:1-533](file://src/ollama/client.js#L1-L533)
- [prompt-templates/PromptTemplateManager.js:1-359](file://prompt-templates/PromptTemplateManager.js#L1-L359)
- [playwright.config.ts:1-90](file://playwright.config.ts#L1-L90)
- [config/default.json:1-46](file://config/default.json#L1-L46)

章节来源
- [README.md:1-200](file://README.md#L1-L200)
- [package.json:1-56](file://package.json#L1-L56)

## 核心组件
- TestGeneratorAgent：负责自然语言到 Playwright 脚本的生成，支持 ARIA 快照、模板渲染、零 Token 模式、定位器修复建议与占位符清理。
- TestHealerAgent：负责测试失败后的上下文捕获、AI 诊断、修复建议与修复代码生成。
- OllamaClient：统一的 AI 客户端，支持本地 Ollama 与云端 DeepSeek 模式，提供健康检查、文本生成与视觉识别能力。
- PromptTemplateManager：模板注册与渲染引擎，支持条件区块、循环与变量注入，提供模板自动匹配与系统 Prompt 管理。
- Playwright 配置：集中管理测试目录、超时、报告、浏览器设备与认证状态复用。

章节来源
- [src/agents/test-generator.js:12-157](file://src/agents/test-generator.js#L12-L157)
- [src/agents/test-healer.js:17-67](file://src/agents/test-healer.js#L17-L67)
- [src/ollama/client.js:15-533](file://src/ollama/client.js#L15-L533)
- [prompt-templates/PromptTemplateManager.js:76-359](file://prompt-templates/PromptTemplateManager.js#L76-L359)
- [playwright.config.ts:7-89](file://playwright.config.ts#L7-L89)

## 架构总览
系统采用“Agent + 模板 + AI 客户端”的分层架构：
- 顶层：TestGeneratorAgent 与 TestHealerAgent 作为业务入口
- 中层：PromptTemplateManager 提供模板化 Prompt 生成与渲染
- 底层：OllamaClient 封装本地/云端 AI 服务，提供统一接口
- 外部：Playwright 配置与测试用例提供执行环境与示例

```mermaid
sequenceDiagram
participant User as "用户"
participant TG as "TestGeneratorAgent"
participant OC as "OllamaClient"
participant PTM as "PromptTemplateManager"
participant PW as "Playwright"
participant FS as "文件系统"
User->>TG : "输入需求描述 + URL"
TG->>PW : "捕获页面 ARIA 快照"
PW-->>TG : "返回快照与标题"
TG->>OC : "调用 generate(prompt, system)"
OC-->>TG : "返回 AI 生成的脚本"
TG->>TG : "_parseScript/_sanitizePlaceholders"
TG->>FS : "保存 .spec.ts/.po.ts"
TG-->>User : "输出可运行脚本"
```

图表来源
- [src/agents/test-generator.js:22-157](file://src/agents/test-generator.js#L22-L157)
- [src/ollama/client.js:362-388](file://src/ollama/client.js#L362-L388)

## 详细组件分析

### AI 测试生成器(TestGeneratorAgent)
TestGeneratorAgent 是系统的核心生成引擎，具备以下关键能力：
- 页面结构感知：通过 Playwright 1.60+ 的 ariaSnapshot({ boxes: true }) 抓取页面 ARIA 结构与坐标，支持 iframe 内部结构。
- Prompt 构建：根据输出类型(outputType)与页面结构动态构建 System Prompt 与用户 Prompt，严格限定定位器优先级与输出规范。
- 脚本生成：调用 OllamaClient.generate，解析 AI 响应，过滤 PO 类中的测试块，清理占位符数据。
- 零 Token 模式：当步骤记录明确时，直接转换为代码，避免不必要的 AI 调用。
- 定位器修复建议：在定位器失败时，结合 ARIA 快照输出候选修复方案。

```mermaid
classDiagram
class TestGeneratorAgent {
+constructor()
+capturePageStructure(url) Promise~Object~
+generate(description, options) Promise~Object~
+generateFromTestCase(tc, options) Promise~Object~
+saveScript(script, name, options) Promise~String~
+generateFromRecordedSteps(steps, options) Promise~String~
+suggestLocatorFix(failedLocator, pageSnapshot) Promise~Array~
-_isApiTestCase(tc) Boolean
-_extractStepValues(steps) String[]
-_sanitizePlaceholders(script, envData) String
-_parseScript(raw) Object
-_filterPOOutput(script) String
-_generateFromStepsWithAI(steps, options) Promise~String~
-_parseLocatorSuggestions(response) Object[]
}
class OllamaClient {
+generate(prompt, options) Promise~Object~
+vision(imageBase64, prompt) Promise~Object~
+checkHealth() Promise~Object~
+ping() Promise~Boolean~
}
TestGeneratorAgent --> OllamaClient : "使用"
```

图表来源
- [src/agents/test-generator.js:12-781](file://src/agents/test-generator.js#L12-L781)
- [src/ollama/client.js:15-533](file://src/ollama/client.js#L15-L533)

章节来源
- [src/agents/test-generator.js:12-781](file://src/agents/test-generator.js#L12-L781)

#### 生成流程（自然语言到脚本）
```mermaid
flowchart TD
Start(["开始"]) --> CheckURL["检查是否提供 URL"]
CheckURL --> |是| Capture["捕获页面 ARIA 快照"]
CheckURL --> |否| BuildPrompt["构建 Prompt无页面结构"]
Capture --> BuildPrompt["构建 Prompt含页面结构"]
BuildPrompt --> CallAI["调用 OllamaClient.generate"]
CallAI --> Parse["解析 AI 响应提取代码块"]
Parse --> FilterPO{"输出类型为 PO 类？"}
FilterPO --> |是| CleanPO["过滤测试块与 import"]
FilterPO --> |否| Sanitize["清理占位符数据"]
CleanPO --> Save["保存 .po.ts"]
Sanitize --> Save
Save --> End(["结束"])
```

图表来源
- [src/agents/test-generator.js:69-157](file://src/agents/test-generator.js#L69-L157)
- [src/agents/test-generator.js:480-530](file://src/agents/test-generator.js#L480-L530)

### AI 测试自愈器(TestHealerAgent)
TestHealerAgent 提供测试失败后的自动诊断与修复：
- 页面上下文捕获：截图、ARIA 快照、控制台日志。
- 综合诊断：结合错误信息、截图视觉分析、ARIA 结构与控制台日志，输出根本原因与修复建议。
- 修复代码生成：基于诊断结果生成修复后的完整代码。
- 定位器建议：针对失败定位器提供候选修复方案。

```mermaid
sequenceDiagram
participant PW as "Playwright Page"
participant TH as "TestHealerAgent"
participant OC as "OllamaClient"
participant FS as "文件系统"
PW->>TH : "测试失败事件"
TH->>PW : "截图 + ariaSnapshot + 读取控制台日志"
TH->>OC : "调用 generate(diagnosis prompt)"
OC-->>TH : "返回诊断结果"
TH->>TH : "_parseDiagnosis"
TH->>OC : "调用 generate(修复 prompt)"
OC-->>TH : "返回修复代码"
TH-->>PW : "输出修复建议与代码"
```

图表来源
- [src/agents/test-healer.js:27-241](file://src/agents/test-healer.js#L27-L241)
- [src/ollama/client.js:362-388](file://src/ollama/client.js#L362-L388)

章节来源
- [src/agents/test-healer.js:17-329](file://src/agents/test-healer.js#L17-L329)

### Prompt 模板系统
PromptTemplateManager 提供模板注册、渲染与匹配：
- 注册表(index.json)：定义模板元信息（id、name、description、tags、category、file）。
- 渲染引擎：支持条件区块({{#if}}/{{#unless}})、循环({{#each}})与变量替换({{VAR}}/{{{VAR}}})。
- 自动匹配：根据需求描述关键词计算匹配度，推荐最佳模板。
- 系统 Prompt：可注入默认系统 Prompt 与自定义系统 Prompt。

```mermaid
flowchart TD
LoadReg["加载 index.json"] --> LoadTpl["加载模板文件内容"]
Desc["输入自然语言描述"] --> Suggest["suggestTemplate(desc)"]
Suggest --> Match["计算匹配度(score)"]
Match --> Render["render(templateId, vars, options)"]
Render --> Build["构建完整 Prompt(System + User)"]
Build --> Output["返回渲染后的 Prompt"]
```

图表来源
- [prompt-templates/PromptTemplateManager.js:87-156](file://prompt-templates/PromptTemplateManager.js#L87-L156)
- [prompt-templates/index.json:1-105](file://prompt-templates/index.json#L1-L105)

章节来源
- [prompt-templates/PromptTemplateManager.js:76-359](file://prompt-templates/PromptTemplateManager.js#L76-L359)
- [prompt-templates/index.json:1-105](file://prompt-templates/index.json#L1-L105)

### Ollama 客户端集成
OllamaClient 提供统一的 AI 服务访问：
- 本地模式：调用本地 Ollama 服务，支持文本生成与视觉识别。
- 云端模式：通过 DeepSeek API（OpenAI 兼容）访问云端模型。
- 健康检查：checkHealth/ping 提供服务可用性与模型存在性检测。
- 流式生成：支持 generateStream 与 DeepSeek 流式接口。

```mermaid
classDiagram
class OllamaClient {
+host String
+defaultModel String
+visionModel String
+cloudEnabled Boolean
+generate(prompt, options) Promise~Object~
+vision(imageBase64, prompt) Promise~Object~
+generateStream(prompt, onChunk, options) Promise~Object~
+checkHealth() Promise~Object~
+ping() Promise~Boolean~
-_isCloudMode() Boolean
-_modeLabel() String
}
```

图表来源
- [src/ollama/client.js:15-533](file://src/ollama/client.js#L15-L533)

章节来源
- [src/ollama/client.js:15-533](file://src/ollama/client.js#L15-L533)

### Playwright 配置与测试示例
- playwright.config.ts：集中配置测试目录、超时、并行、重试、报告、浏览器设备与认证状态复用。
- tests/fixtures/global-setup.js：全局 Setup 检查 auth.json 存在性、有效性与降级登录策略。
- tests/UC-ZH-08-01-会议管理-增删改查.spec.ts：复杂业务流程示例，包含 iframe 操作与大量 expect 断言。

章节来源
- [playwright.config.ts:7-89](file://playwright.config.ts#L7-L89)
- [tests/fixtures/global-setup.js:13-63](file://tests/fixtures/global-setup.js#L13-L63)
- [tests/UC-ZH-08-01-会议管理-增删改查.spec.ts:1-200](file://tests/UC-ZH-08-01-会议管理-增删改查.spec.ts#L1-L200)

## 依赖关系分析
- TestGeneratorAgent 依赖 OllamaClient 进行 AI 生成，依赖 Playwright 进行页面结构捕获，依赖 PromptTemplateManager 进行模板渲染。
- TestHealerAgent 依赖 OllamaClient 进行诊断与修复生成，依赖 Playwright 进行页面上下文捕获。
- PromptTemplateManager 依赖模板注册表与模板文件，与外部提示词模板(.opencode/prompts)协同。
- Playwright 配置贯穿测试执行生命周期，与全局 Setup/Teardown 协同。

```mermaid
graph LR
TG["TestGeneratorAgent"] --> OC["OllamaClient"]
TG --> PTM["PromptTemplateManager"]
TG --> PW["Playwright"]
TH["TestHealerAgent"] --> OC
TH --> PW
PTM --> OP1[".opencode/prompts/playwright-test-generator.md"]
PTM --> OP2[".opencode/prompts/playwright-test-healer.md"]
PW --> CFG["playwright.config.ts"]
PW --> GS["global-setup.js"]
```

图表来源
- [src/agents/test-generator.js:6-15](file://src/agents/test-generator.js#L6-L15)
- [src/agents/test-healer.js:12-20](file://src/agents/test-healer.js#L12-L20)
- [prompt-templates/PromptTemplateManager.js:96-124](file://prompt-templates/PromptTemplateManager.js#L96-L124)
- [playwright.config.ts:23-24](file://playwright.config.ts#L23-L24)

章节来源
- [src/agents/test-generator.js:6-15](file://src/agents/test-generator.js#L6-L15)
- [src/agents/test-healer.js:12-20](file://src/agents/test-healer.js#L12-L20)
- [prompt-templates/PromptTemplateManager.js:96-124](file://prompt-templates/PromptTemplateManager.js#L96-L124)
- [playwright.config.ts:23-24](file://playwright.config.ts#L23-L24)

## 性能考量
- AI 调用成本：通过模板渲染与零 Token 模式降低 AI 调用次数，提高生成效率。
- 页面快照大小：限制 ARIA 快照长度，避免传输与解析开销过大。
- 并行与重试：Playwright 配置支持并行执行与重试策略，提升整体吞吐。
- 模型选择：根据任务复杂度选择合适的模型与温度参数，平衡准确性与速度。

## 故障排除指南
- AI 服务不可用：使用 OllamaClient.checkHealth() 与 ping() 检查服务状态与模型存在性。
- 认证状态异常：global-setup.js 会检查 auth.json 的存在性、大小与时效，必要时触发降级登录。
- 定位器失效：使用 TestGeneratorAgent.suggestLocatorFix() 获取候选修复方案。
- 修复建议不准确：在 TestHealerAgent 的诊断 Prompt 中加入更多上下文（截图、控制台日志、DOM 片段）以提升准确性。

章节来源
- [src/ollama/client.js:285-343](file://src/ollama/client.js#L285-L343)
- [tests/fixtures/global-setup.js:13-63](file://tests/fixtures/global-setup.js#L13-L63)
- [src/agents/test-generator.js:704-745](file://src/agents/test-generator.js#L704-L745)
- [src/agents/test-healer.js:75-206](file://src/agents/test-healer.js#L75-L206)

## 结论
本系统通过 TestGeneratorAgent 与 TestHealerAgent 的协同，实现了从需求到脚本生成与从失败到自动修复的完整闭环。Prompt 模板系统与 Ollama 客户端为 AI 驱动的测试自动化提供了强大的支撑。结合 Playwright 的强大生态与丰富的测试示例，系统能够高效、稳定地生成与维护高质量的自动化测试脚本。

## 附录
- 实际使用案例：从需求描述到测试脚本生成的完整工作流程
  1) 准备阶段：确保 Ollama 服务可用，配置环境变量(BASE_URL、AUTH_STORAGE_PATH 等)。
  2) 需求输入：提供自然语言描述与目标 URL。
  3) 页面结构捕获：TestGeneratorAgent 调用 Playwright 抓取 ARIA 快照。
  4) Prompt 构建：根据输出类型与页面结构构建 System Prompt 与用户 Prompt。
  5) AI 生成：调用 OllamaClient.generate，解析响应并清理占位符。
  6) 保存脚本：将生成的脚本保存至 tests 目录，命名规则为 {用例名}.spec.ts 或 {页面名}.po.ts。
  7) 执行与回放：使用 Playwright 执行测试，生成报告与对比报告。
  8) 失败自愈：若测试失败，TestHealerAgent 捕获上下文并生成修复建议与修复代码。

章节来源
- [README.md:121-150](file://README.md#L121-L150)
- [src/agents/test-generator.js:69-157](file://src/agents/test-generator.js#L69-L157)
- [playwright.config.ts:27-34](file://playwright.config.ts#L27-L34)