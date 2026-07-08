# AI智能代理

<cite>
**本文档引用的文件**
- [src/agents/test-generator.js](file://src/agents/test-generator.js)
- [src/agents/test-healer.js](file://src/agents/test-healer.js)
- [src/ollama/client.js](file://src/ollama/client.js)
- [prompt-templates/PromptTemplateManager.js](file://prompt-templates/PromptTemplateManager.js)
- [prompt-templates/index.json](file://prompt-templates/index.json)
- [prompt-templates/login-test.md](file://prompt-templates/login-test.md)
- [prompt-templates/table-test.md](file://prompt-templates/table-test.md)
- [.opencode/prompts/playwright-test-generator.md](file://.opencode/prompts/playwright-test-generator.md)
- [.opencode/prompts/playwright-test-healer.md](file://.opencode/prompts/playwright-test-healer.md)
- [config/default.json](file://config/default.json)
- [package.json](file://package.json)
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
本项目提供一套基于本地 Ollama 与云端 DeepSeek 的 AI 智能代理模块，围绕 Playwright 测试自动化构建两大核心能力：
- AI 测试生成器：将自然语言需求或结构化测试用例转化为高质量的 Playwright TypeScript 测试脚本或 Page Object 类，支持 ARIA 快照感知、定位器优化与代码后处理。
- AI 测试自愈器：在测试失败时自动捕获页面上下文（截图、ARIA 快照、控制台日志），进行多模态诊断与修复建议生成，支持定位器修复与代码修复。

系统同时提供 Prompt 模板体系，便于按业务场景快速匹配与渲染模板，提升生成质量与一致性。

## 项目结构
项目采用“功能模块 + 工具类 + 配置”的组织方式，关键目录与文件如下：
- agents：AI 代理模块（测试生成器、测试自愈器）
- ollama：AI 客户端封装（本地 Ollama 与云端 DeepSeek）
- prompt-templates：Prompt 模板注册与渲染引擎
- config：全局配置（日志级别、AI 默认参数、目录结构等）
- .opencode/prompts：外部集成提示词（兼容旧版本工作流）
- tests：生成的测试脚本输出目录
- logs：失败截图等日志输出目录

```mermaid
graph TB
subgraph "AI代理层"
TG["测试生成器<br/>src/agents/test-generator.js"]
TH["测试自愈器<br/>src/agents/test-healer.js"]
end
subgraph "AI客户端"
OC["Ollama 客户端<br/>src/ollama/client.js"]
end
subgraph "模板系统"
PTM["PromptTemplateManager<br/>prompt-templates/PromptTemplateManager.js"]
IDX["模板注册表<br/>prompt-templates/index.json"]
end
subgraph "配置与脚本"
CFG["默认配置<br/>config/default.json"]
PKG["包配置<br/>package.json"]
end
TG --> OC
TH --> OC
TG --> PTM
PTM --> IDX
TG --> CFG
TH --> CFG
OC --> CFG
```

**图表来源**
- [src/agents/test-generator.js:12-15](file://src/agents/test-generator.js#L12-L15)
- [src/agents/test-healer.js:17-20](file://src/agents/test-healer.js#L17-L20)
- [src/ollama/client.js:15-29](file://src/ollama/client.js#L15-L29)
- [prompt-templates/PromptTemplateManager.js:76-82](file://prompt-templates/PromptTemplateManager.js#L76-L82)
- [prompt-templates/index.json:1-105](file://prompt-templates/index.json#L1-L105)
- [config/default.json:1-46](file://config/default.json#L1-L46)

**章节来源**
- [src/agents/test-generator.js:1-781](file://src/agents/test-generator.js#L1-L781)
- [src/agents/test-healer.js:1-329](file://src/agents/test-healer.js#L1-L329)
- [src/ollama/client.js:1-533](file://src/ollama/client.js#L1-L533)
- [prompt-templates/PromptTemplateManager.js:1-359](file://prompt-templates/PromptTemplateManager.js#L1-L359)
- [prompt-templates/index.json:1-105](file://prompt-templates/index.json#L1-L105)
- [config/default.json:1-46](file://config/default.json#L1-L46)
- [package.json:1-56](file://package.json#L1-L56)

## 核心组件
- 测试生成器（TestGeneratorAgent）
  - 功能：自然语言需求 → Playwright 测试脚本；结构化用例 → 测试脚本；零 Token 模式直译；定位器修复建议；API/UI 类型自动判定与约束。
  - 关键点：ARIA 快照抓取、System Prompt 工程、模板匹配、占位符清理、后处理校验与重试。
- 测试自愈器（TestHealerAgent）
  - 功能：失败截图 + ARIA 快照 + 控制台日志 → 根因诊断 → 修复建议 → 代码修复。
  - 关键点：本地视觉分析（非云模式）、多源上下文融合、结构化解析、定位器建议。
- AI 客户端（OllamaClient）
  - 功能：统一本地 Ollama 与云端 DeepSeek 的调用接口，支持健康检查、模型列表、文本/视觉生成、流式生成。
  - 关键点：模式切换、错误处理、超时控制、日志记录。
- Prompt 模板管理器（PromptTemplateManager）
  - 功能：模板加载、变量替换、条件/循环渲染、模板推荐、系统 Prompt 注入。
  - 关键点：注册表驱动、关键词匹配、上下文注入。

**章节来源**
- [src/agents/test-generator.js:12-15](file://src/agents/test-generator.js#L12-L15)
- [src/agents/test-healer.js:17-20](file://src/agents/test-healer.js#L17-L20)
- [src/ollama/client.js:15-29](file://src/ollama/client.js#L15-L29)
- [prompt-templates/PromptTemplateManager.js:76-82](file://prompt-templates/PromptTemplateManager.js#L76-L82)

## 架构总览
AI 代理模块整体架构由“代理层 + AI 客户端 + 模板系统 + 配置”构成，测试生成器与测试自愈器均通过 OllamaClient 调用本地或云端模型，生成的提示词可注入 ARIA 快照、页面结构、控制台日志等上下文信息，确保生成结果与实际页面高度契合。

```mermaid
graph TB
subgraph "应用入口"
RUN["Playwright Runner<br/>tests/*.spec.ts"]
end
subgraph "AI代理层"
TG["TestGeneratorAgent"]
TH["TestHealerAgent"]
end
subgraph "AI客户端"
OC["OllamaClient"]
MODE{"模式选择<br/>本地/云端"}
OLLAMA["Ollama 服务"]
DEEPSEEK["DeepSeek 云API"]
end
subgraph "模板系统"
PTM["PromptTemplateManager"]
TPL["模板文件(.md)"]
end
RUN --> TG
RUN --> TH
TG --> OC
TH --> OC
OC --> MODE
MODE --> OLLAMA
MODE --> DEEPSEEK
TG --> PTM
PTM --> TPL
```

**图表来源**
- [src/agents/test-generator.js:12-15](file://src/agents/test-generator.js#L12-L15)
- [src/agents/test-healer.js:17-20](file://src/agents/test-healer.js#L17-L20)
- [src/ollama/client.js:15-29](file://src/ollama/client.js#L15-L29)
- [prompt-templates/PromptTemplateManager.js:76-82](file://prompt-templates/PromptTemplateManager.js#L76-L82)

## 详细组件分析

### 测试生成器（TestGeneratorAgent）
- 页面结构抓取与 ARIA 快照
  - 使用 Chromium 无头浏览器访问目标 URL，等待网络空闲，获取页面标题与 ARIA 快照（含 bounding box 坐标），并遍历 iframe 子帧抓取内部结构。
  - 作用：为 AI 提供精确的元素层级、角色、文本与空间位置信息，指导语义化定位器生成。
- 提示词工程与模板匹配
  - 构建 System Prompt：明确输出类型（测试脚本/PO 类）、定位器优先级、严格约束与输出规范。
  - 构建 User Prompt：注入测试需求、URL、页面标题、ARIA 快照、iframe 内部结构、认证信息等。
  - 模板匹配：根据描述关键词自动推荐模板（登录/表格/表单/查询/iframe/工作流/上传/权限/API/弹窗/报表），并渲染模板内容。
- 代码生成与后处理
  - 调用 OllamaClient.generate 生成代码，解析代码块，过滤 PO 类中的测试脚本片段，清理占位符数据，必要时进行二次校验与重试。
  - 零 Token 模式：当步骤具备明确定位器时，直接转换为 Playwright 代码，避免 Token 消耗。
  - 定位器修复建议：在定位器失败时，结合 ARIA 快照输出候选修复列表。
- API/UI 类型判定
  - 通过关键词识别 API 测试与 UI 测试，强制约束生成规则，防止混合风格代码。

```mermaid
sequenceDiagram
participant U as "用户/调用方"
participant TG as "TestGeneratorAgent"
participant CH as "Chromium"
participant OC as "OllamaClient"
U->>TG : 生成测试(需求/用例, 选项)
alt 需要页面结构
TG->>CH : 启动浏览器/访问URL/等待网络空闲
CH-->>TG : 页面标题 + ARIA 快照 + iframe 快照
end
TG->>OC : generate(提示词, system, 参数)
OC-->>TG : LLM响应(代码)
TG->>TG : 解析/过滤/清理/校验
TG-->>U : {script, filePath, snapshot}
```

**图表来源**
- [src/agents/test-generator.js:22-60](file://src/agents/test-generator.js#L22-L60)
- [src/agents/test-generator.js:140-157](file://src/agents/test-generator.js#L140-L157)
- [src/ollama/client.js:362-388](file://src/ollama/client.js#L362-L388)

**章节来源**
- [src/agents/test-generator.js:12-15](file://src/agents/test-generator.js#L12-L15)
- [src/agents/test-generator.js:22-60](file://src/agents/test-generator.js#L22-L60)
- [src/agents/test-generator.js:69-157](file://src/agents/test-generator.js#L69-L157)
- [src/agents/test-generator.js:264-475](file://src/agents/test-generator.js#L264-L475)
- [src/agents/test-generator.js:574-691](file://src/agents/test-generator.js#L574-L691)
- [src/agents/test-generator.js:704-777](file://src/agents/test-generator.js#L704-L777)
- [prompt-templates/PromptTemplateManager.js:162-174](file://prompt-templates/PromptTemplateManager.js#L162-L174)

### 测试自愈器（TestHealerAgent）
- 失败上下文捕获
  - 截图：保存全页截图至 logs/failure_*.png。
  - ARIA 快照：实时获取页面 ARIA 结构，辅助定位器与元素可见性分析。
  - 控制台日志：提取最近若干条日志，辅助错误定位。
- 诊断与修复建议
  - 本地模式支持视觉分析：对失败截图进行 OCR/视觉理解，识别错误提示、弹窗、列表页等。
  - 综合诊断：结合错误消息、截图视觉分析、ARIA 快照、控制台日志、DOM 片段与测试源码，输出“根本原因、修复方案、置信度”。
  - 修复代码生成：基于诊断结果生成修复后的完整测试代码。
- 定位器修复建议
  - 在定位器失败时，结合 ARIA 快照输出候选修复列表，按置信度排序。

```mermaid
sequenceDiagram
participant P as "Playwright Page"
participant TH as "TestHealerAgent"
participant FS as "文件系统"
participant OC as "OllamaClient"
P->>TH : autoFix(失败信息)
TH->>FS : 截图保存
TH->>P : ariaSnapshot()
TH->>TH : capturePageContext()
TH->>OC : generate(综合诊断提示)
OC-->>TH : 诊断结果(原因/建议/置信度)
TH->>OC : suggestFix(当前代码, 诊断)
OC-->>TH : 修复代码
TH-->>P : 返回诊断/修复/上下文
```

**图表来源**
- [src/agents/test-healer.js:27-67](file://src/agents/test-healer.js#L27-L67)
- [src/agents/test-healer.js:75-206](file://src/agents/test-healer.js#L75-L206)
- [src/agents/test-healer.js:214-241](file://src/agents/test-healer.js#L214-L241)
- [src/agents/test-healer.js:249-277](file://src/agents/test-healer.js#L249-L277)
- [src/agents/test-healer.js:285-301](file://src/agents/test-healer.js#L285-L301)

**章节来源**
- [src/agents/test-healer.js:17-20](file://src/agents/test-healer.js#L17-L20)
- [src/agents/test-healer.js:27-67](file://src/agents/test-healer.js#L27-L67)
- [src/agents/test-healer.js:75-206](file://src/agents/test-healer.js#L75-L206)
- [src/agents/test-healer.js:214-241](file://src/agents/test-healer.js#L214-L241)
- [src/agents/test-healer.js:249-301](file://src/agents/test-healer.js#L249-L301)

### AI 客户端（OllamaClient）
- 模式切换
  - 本地 Ollama：通过 HTTP 请求调用 /api/generate 与 /api/tags，支持健康检查与模型列表。
  - 云端 DeepSeek：OpenAI 兼容格式，支持 chat/completions 与 vision。
- 统一接口
  - generate/generateStream/vision/ping/checkHealth/listModels，屏蔽底层差异。
- 错误处理与日志
  - 统一错误包装、超时处理、AI 交互日志记录，便于调试与审计。

```mermaid
classDiagram
class OllamaClient {
+host
+defaultModel
+visionModel
+timeout
+cloudEnabled
+deepseekApiKey
+deepseekBaseUrl
+deepseekModel
+deepseekVisionModel
+_isCloudMode()
+_modeLabel()
+generate(prompt, options)
+generateStream(prompt, onChunk, options)
+vision(imageBase64, prompt)
+ping()
+checkHealth()
+listModels()
}
```

**图表来源**
- [src/ollama/client.js:15-29](file://src/ollama/client.js#L15-L29)
- [src/ollama/client.js:362-388](file://src/ollama/client.js#L362-L388)
- [src/ollama/client.js:418-529](file://src/ollama/client.js#L418-L529)

**章节来源**
- [src/ollama/client.js:15-29](file://src/ollama/client.js#L15-L29)
- [src/ollama/client.js:255-343](file://src/ollama/client.js#L255-L343)
- [src/ollama/client.js:362-388](file://src/ollama/client.js#L362-L388)
- [src/ollama/client.js:395-410](file://src/ollama/client.js#L395-L410)
- [src/ollama/client.js:418-529](file://src/ollama/client.js#L418-L529)

### Prompt 模板管理器（PromptTemplateManager）
- 模板加载与渲染
  - 从 prompt-templates/index.json 加载注册表，逐个读取模板文件，支持变量替换、条件区块、循环渲染。
- 模板推荐
  - 基于描述关键词计算匹配度，返回最高分模板元信息，便于测试生成器自动选择。
- 系统 Prompt 注入
  - 将模板内容与系统 Prompt 组合，形成最终提示词，保证生成风格与项目背景一致。

```mermaid
flowchart TD
Start(["初始化"]) --> LoadRegistry["加载注册表(index.json)"]
LoadRegistry --> LoadTemplates["加载模板文件(.md)"]
LoadTemplates --> Render["渲染模板(render)"]
Render --> Suggest["模板推荐(suggestTemplate)"]
Render --> BuildPrompt["构建完整Prompt(_buildPrompt)"]
Suggest --> End(["完成"])
BuildPrompt --> End
```

**图表来源**
- [prompt-templates/PromptTemplateManager.js:87-104](file://prompt-templates/PromptTemplateManager.js#L87-L104)
- [prompt-templates/PromptTemplateManager.js:109-124](file://prompt-templates/PromptTemplateManager.js#L109-L124)
- [prompt-templates/PromptTemplateManager.js:137-156](file://prompt-templates/PromptTemplateManager.js#L137-L156)
- [prompt-templates/PromptTemplateManager.js:162-174](file://prompt-templates/PromptTemplateManager.js#L162-L174)
- [prompt-templates/PromptTemplateManager.js:334-355](file://prompt-templates/PromptTemplateManager.js#L334-L355)

**章节来源**
- [prompt-templates/PromptTemplateManager.js:76-82](file://prompt-templates/PromptTemplateManager.js#L76-L82)
- [prompt-templates/PromptTemplateManager.js:87-124](file://prompt-templates/PromptTemplateManager.js#L87-L124)
- [prompt-templates/PromptTemplateManager.js:137-174](file://prompt-templates/PromptTemplateManager.js#L137-L174)
- [prompt-templates/PromptTemplateManager.js:334-355](file://prompt-templates/PromptTemplateManager.js#L334-L355)
- [prompt-templates/index.json:1-105](file://prompt-templates/index.json#L1-L105)

## 依赖关系分析
- 组件耦合
  - TestGeneratorAgent 依赖 OllamaClient、Playwright（浏览器与 ARIA 快照）、Logger；可选依赖 PromptTemplateManager。
  - TestHealerAgent 依赖 OllamaClient、Playwright（截图与 ariaSnapshot）、文件系统。
  - OllamaClient 依赖 Node 内置 http/https，面向 Agent 提供统一接口。
- 外部依赖
  - Playwright：浏览器自动化与 ARIA 快照。
  - dotenv：环境变量（如 CLOUD_AI_ENABLED、DEEPSEEK_*、OLLAMA_*）。
  - tesseract.js：可选 OCR（验证码识别等）。

```mermaid
graph LR
TG["TestGeneratorAgent"] --> OC["OllamaClient"]
TG --> PW["Playwright"]
TG --> PTM["PromptTemplateManager"]
TH["TestHealerAgent"] --> OC
TH --> PW
OC --> HTTP["Node http/https"]
OC --> ENV["dotenv 环境变量"]
```

**图表来源**
- [src/agents/test-generator.js:6-10](file://src/agents/test-generator.js#L6-L10)
- [src/agents/test-healer.js:12-16](file://src/agents/test-healer.js#L12-L16)
- [src/ollama/client.js:9-13](file://src/ollama/client.js#L9-L13)
- [package.json:41-45](file://package.json#L41-L45)

**章节来源**
- [src/agents/test-generator.js:6-10](file://src/agents/test-generator.js#L6-L10)
- [src/agents/test-healer.js:12-16](file://src/agents/test-healer.js#L12-L16)
- [src/ollama/client.js:9-13](file://src/ollama/client.js#L9-L13)
- [package.json:41-45](file://package.json#L41-L45)

## 性能考量
- 生成性能
  - 降低 temperature 与 maxTokens 可提升稳定性与速度；零 Token 模式适合已有定位器的步骤直译。
  - Prompt 模板可显著减少重复提示词构造成本，提高生成效率。
- 资源占用
  - Chromium 启动与页面加载会消耗内存与 CPU，建议在 CI/CD 中复用浏览器实例或限制并发。
  - 视觉分析（OCR/视觉模型）仅在本地模式可用，云端模式不支持，避免不必要的资源开销。
- 稳定性
  - 建议开启 AI 交互日志与健康检查，及时发现模型不可用或超时问题。
  - 对于长文本生成，优先使用流式接口 generateStream，提升用户体验与可观测性。

[本节为通用性能建议，不直接分析具体文件]

## 故障排除指南
- AI 服务不可用
  - 使用 OllamaClient.checkHealth() 或 ping() 检查服务状态；若本地模式，确认 Ollama 服务已启动且模型已拉取；若云端模式，检查 API Key 与网络连通性。
- 生成代码不符合预期
  - 检查 System Prompt 与模板是否正确注入页面结构与约束；必要时调整 temperature 与 maxTokens。
  - 若生成了 API 风格代码但应为 UI 测试，使用后校验与重试逻辑，或在提示词中强调“禁止使用 page.request.*”。
- 定位器失效
  - 使用 suggestLocatorFix 或 suggestLocator 获取候选修复；结合 ARIA 快照与 iframe 结构分析，优先使用 getByRole/getByText 等语义化定位器。
- 失败诊断不准确
  - 确保截图、ARIA 快照与控制台日志已正确捕获；在本地模式下启用视觉分析，优先以视觉结果为主。
- 日志与配置
  - 检查 config/default.json 中 logging.level 与 ai.timeout 设置；确保 logs 目录可写。

**章节来源**
- [src/ollama/client.js:285-343](file://src/ollama/client.js#L285-L343)
- [src/ollama/client.js:255-279](file://src/ollama/client.js#L255-L279)
- [src/agents/test-generator.js:438-458](file://src/agents/test-generator.js#L438-L458)
- [src/agents/test-healer.js:78-98](file://src/agents/test-healer.js#L78-L98)
- [config/default.json:15-24](file://config/default.json#L15-L24)

## 结论
本 AI 智能代理模块通过“测试生成器 + 测试自愈器 + Prompt 模板 + AI 客户端”的协同，实现了从自然语言到可执行测试脚本的高效转化与从失败到修复建议的闭环治理。其核心优势在于：
- 借助 ARIA 快照与模板体系，生成高质量、可维护的 Playwright 代码；
- 本地/云端双模式切换，兼顾隐私与算力；
- 失败诊断与修复建议的多模态融合，显著降低回归测试维护成本。

[本节为总结性内容，不直接分析具体文件]

## 附录

### 配置选项与环境变量
- AI 客户端配置
  - OLLAMA_HOST/Ollama 模式主机地址
  - OLLAMA_MODEL/Ollama 默认模型
  - OLLAMA_VISION_MODEL/Ollama 视觉模型
  - CLOUD_AI_ENABLED=true 启用云端 DeepSeek
  - DEEPSEEK_API_KEY/DEEPSEEK_API_BASE/DEEPSEEK_MODEL/DEEPSEEK_VISION_MODEL 云端相关
- 项目配置
  - config/default.json：日志级别、AI 默认参数、目录结构、录制与运行时配置等
- 包脚本
  - package.json：常用脚本（启动、录制、测试、报告、构建等）

**章节来源**
- [src/ollama/client.js:16-29](file://src/ollama/client.js#L16-L29)
- [config/default.json:1-46](file://config/default.json#L1-L46)
- [package.json:6-28](file://package.json#L6-L28)

### Prompt 模板示例（节选）
- 登录/登出测试模板：login-test.md
- 数据表格测试模板：table-test.md
- 表单测试模板：form-test.md
- 条件查询/筛选测试模板：search-filter-test.md
- iframe 内嵌页面测试模板：iframe-test.md

**章节来源**
- [prompt-templates/login-test.md:1-55](file://prompt-templates/login-test.md#L1-L55)
- [prompt-templates/table-test.md:1-59](file://prompt-templates/table-test.md#L1-L59)
- [prompt-templates/form-test.md:1-63](file://prompt-templates/form-test.md#L1-L63)
- [prompt-templates/search-filter-test.md:1-61](file://prompt-templates/search-filter-test.md#L1-L61)
- [prompt-templates/iframe-test.md:1-66](file://prompt-templates/iframe-test.md#L1-L66)

### 外部集成提示词（兼容）
- playwright-test-generator.md：外部工作流提示词（兼容旧版本）
- playwright-test-healer.md：外部工作流提示词（兼容旧版本）

**章节来源**
- [.opencode/prompts/playwright-test-generator.md:1-53](file://.opencode/prompts/playwright-test-generator.md#L1-L53)
- [.opencode/prompts/playwright-test-healer.md:1-38](file://.opencode/prompts/playwright-test-healer.md#L1-L38)