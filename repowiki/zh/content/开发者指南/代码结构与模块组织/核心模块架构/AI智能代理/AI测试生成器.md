# AI测试生成器

<cite>
**本文档引用的文件**
- [test-generator.js](file://src/agents/test-generator.js)
- [client.js](file://src/ollama/client.js)
- [PromptTemplateManager.js](file://prompt-templates/PromptTemplateManager.js)
- [index.json](file://prompt-templates/index.json)
- [login-test.md](file://prompt-templates/login-test.md)
- [table-test.md](file://prompt-templates/table-test.md)
- [workflow-test.md](file://prompt-templates/workflow-test.md)
- [playwright.config.ts](file://playwright.config.ts)
- [package.json](file://package.json)
- [logger.js](file://src/utils/logger.js)
- [README.md](file://README.md)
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
AI测试生成器是一个基于Playwright和Ollama的智能化测试脚本生成系统。该项目的核心是TestGeneratorAgent类，它能够将自然语言描述转换为高质量的Playwright测试脚本，支持ARIA快照页面结构分析、提示词工程设计、零Token模式下的精确步骤记录生成机制，以及定位器修复建议功能。

该系统采用双层引擎架构：
- **标准模式**：基于自然语言描述生成测试脚本，利用ARIA快照理解页面结构
- **零Token模式**：直接从精确的操作步骤记录生成脚本，无需AI推理参与
- **定位器修复模式**：分析失败定位器并提供修复建议

## 项目结构
项目采用模块化设计，主要包含以下核心模块：

```mermaid
graph TB
subgraph "核心模块"
TG[TestGeneratorAgent]
OC[OllamaClient]
PTM[PromptTemplateManager]
LG[Logger]
end
subgraph "模板系统"
IDX[index.json]
LT[login-test.md]
TT[table-test.md]
WT[workflow-test.md]
end
subgraph "配置系统"
PC[playwright.config.ts]
PJ[package.json]
end
TG --> OC
TG --> PTM
TG --> LG
PTM --> IDX
PTM --> LT
PTM --> TT
PTM --> WT
TG --> PC
OC --> PJ
```

**图表来源**
- [test-generator.js:1-781](file://src/agents/test-generator.js#L1-L781)
- [client.js:1-533](file://src/ollama/client.js#L1-L533)
- [PromptTemplateManager.js:1-359](file://prompt-templates/PromptTemplateManager.js#L1-L359)

**章节来源**
- [README.md:567-624](file://README.md#L567-L624)
- [package.json:1-56](file://package.json#L1-L56)

## 核心组件
TestGeneratorAgent是整个系统的核心，负责以下关键功能：

### 主要职责
1. **页面结构抓取**：使用Playwright的ARIA快照功能获取页面可访问性树
2. **自然语言到测试脚本转换**：构建系统提示和用户提示，调用AI生成测试代码
3. **零Token模式**：直接从精确步骤生成测试脚本，无需AI参与
4. **定位器修复**：分析失败定位器并提供修复建议
5. **模板管理**：集成PromptTemplateManager进行模板渲染

### 关键方法
- `generate()`: 标准测试脚本生成入口
- `generateFromRecordedSteps()`: 零Token模式生成
- `suggestLocatorFix()`: 定位器修复建议
- `capturePageStructure()`: ARIA快照页面结构抓取

**章节来源**
- [test-generator.js:12-157](file://src/agents/test-generator.js#L12-L157)
- [test-generator.js:562-656](file://src/agents/test-generator.js#L562-L656)
- [test-generator.js:693-745](file://src/agents/test-generator.js#L693-L745)

## 架构概览
系统采用分层架构设计，各组件职责明确：

```mermaid
graph TB
subgraph "用户接口层"
UI[命令行界面]
API[API接口]
end
subgraph "业务逻辑层"
TGA[TestGeneratorAgent]
THA[TestHealerAgent]
PLA[TestPlannerAgent]
end
subgraph "AI服务层"
OLC[OllamaClient]
DSC[DeepSeekClient]
end
subgraph "数据存储层"
FS[文件系统]
EL[元素库]
LOG[日志系统]
end
UI --> TGA
API --> TGA
TGA --> OLC
TGA --> DSC
TGA --> FS
TGA --> EL
TGA --> LOG
THA --> OLC
THA --> DSC
THA --> FS
```

**图表来源**
- [test-generator.js:1-781](file://src/agents/test-generator.js#L1-L781)
- [client.js:15-343](file://src/ollama/client.js#L15-L343)

## 详细组件分析

### TestGeneratorAgent类分析

#### 类结构设计
```mermaid
classDiagram
class TestGeneratorAgent {
-OllamaClient ollama
+constructor()
+generate(description, options) Promise~object~
+generateFromRecordedSteps(steps, options) Promise~string~
+suggestLocatorFix(failedLocator, pageSnapshot) Promise~Array~
+capturePageStructure(url) Promise~object~
-_parseScript(raw) object
-_filterPOOutput(script) string
-_sanitizePlaceholders(script, envData) string
-_isApiTestCase(tc) boolean
-_extractStepValues(steps) Array
}
class OllamaClient {
-string host
-string defaultModel
-string visionModel
-number timeout
-boolean cloudEnabled
+constructor(options)
+generate(prompt, options) Promise~object~
+checkHealth() Promise~object~
+ping() Promise~boolean~
}
class PromptTemplateManager {
-string templateDir
-object registry
-object templates
-string systemPrompt
+constructor(options)
+render(templateId, vars, options) string
+suggestTemplate(description) object
+getAllTemplates() Array
}
TestGeneratorAgent --> OllamaClient : "使用"
TestGeneratorAgent --> PromptTemplateManager : "集成"
```

**图表来源**
- [test-generator.js:12-781](file://src/agents/test-generator.js#L12-L781)
- [client.js:15-533](file://src/ollama/client.js#L15-L533)
- [PromptTemplateManager.js:76-359](file://prompt-templates/PromptTemplateManager.js#L76-L359)

#### generate()方法工作流程
generate()方法实现了完整的测试脚本生成流程：

```mermaid
sequenceDiagram
participant U as 用户
participant TGA as TestGeneratorAgent
participant OC as OllamaClient
participant PW as Playwright
U->>TGA : 调用 generate(description, options)
TGA->>TGA : 检查URL参数
alt 有URL
TGA->>PW : 启动浏览器实例
PW-->>TGA : 返回页面实例
TGA->>PW : goto(url) + waitForLoadState()
TGA->>PW : page.locator('body').ariaSnapshot({boxes : true})
PW-->>TGA : 返回ARIA快照
TGA->>TGA : 构建系统提示
end
TGA->>TGA : 组装用户提示
TGA->>OC : generate(prompt, {system, temperature, maxTokens})
OC-->>TGA : 返回AI响应
TGA->>TGA : _parseScript() 解析响应
TGA->>TGA : _filterPOOutput() 过滤PO输出
TGA-->>U : 返回 {script, raw, snapshot}
```

**图表来源**
- [test-generator.js:69-157](file://src/agents/test-generator.js#L69-L157)
- [test-generator.js:140-144](file://src/agents/test-generator.js#L140-L144)

#### 零Token模式实现
零Token模式是TestGeneratorAgent的核心创新，直接从精确的操作步骤生成测试脚本：

```mermaid
flowchart TD
Start([开始零Token生成]) --> CheckAI["检查useAI标志<br/>和步骤有效性"]
CheckAI --> |需要AI| AIPath["降级到AI模式<br/>_generateFromStepsWithAI()"]
CheckAI --> |直接生成| BuildScript["构建测试脚本"]
BuildScript --> AddImports["添加import语句"]
AddImports --> AddTestBlock["添加test块"]
AddTestBlock --> CheckURL{"是否有URL?"}
CheckURL --> |是| AddGoto["添加page.goto()和waitForLoadState()"]
CheckURL --> |否| ProcessSteps["处理操作步骤"]
AddGoto --> ProcessSteps
ProcessSteps --> SwitchAction{"switch(action)"}
SwitchAction --> |navigate| NavStep["生成page.goto()"]
SwitchAction --> |click| ClickStep["生成.click()"]
SwitchAction --> |fill| FillStep["生成.fill()"]
SwitchAction --> |press| PressStep["生成.press()"]
SwitchAction --> |selectOption| SelectStep["生成.selectOption()"]
SwitchAction --> |check| CheckStep["生成.check()"]
SwitchAction --> |hover| HoverStep["生成.hover()"]
SwitchAction --> |waitForUrl| WaitUrlStep["生成.waitForURL()"]
SwitchAction --> |waitForTimeout| WaitStep["生成.waitForTimeout()"]
SwitchAction --> |expectVisible| ExpectVis["生成expect().toBeVisible()"]
SwitchAction --> |expectHidden| ExpectHidden["生成expect().toBeHidden()"]
SwitchAction --> |expectText| ExpectText["生成expect().toHaveText()"]
SwitchAction --> |expectUrl| ExpectUrl["生成expect().toHaveURL()"]
SwitchAction --> |其他| DefaultAI["降级到AI模式"]
NavStep --> NextStep["下一个步骤"]
ClickStep --> NextStep
FillStep --> NextStep
PressStep --> NextStep
SelectStep --> NextStep
CheckStep --> NextStep
HoverStep --> NextStep
WaitUrlStep --> NextStep
WaitStep --> NextStep
ExpectVis --> NextStep
ExpectHidden --> NextStep
ExpectText --> NextStep
ExpectUrl --> NextStep
DefaultAI --> End([结束])
NextStep --> |还有步骤| SwitchAction
NextStep --> |无步骤| End
```

**图表来源**
- [test-generator.js:574-656](file://src/agents/test-generator.js#L574-L656)
- [test-generator.js:662-691](file://src/agents/test-generator.js#L662-L691)

#### 定位器修复建议功能
定位器修复建议功能通过分析ARIA快照提供智能修复方案：

```mermaid
sequenceDiagram
participant U as 用户
participant TGA as TestGeneratorAgent
participant OC as OllamaClient
participant PW as Playwright
U->>TGA : 调用 suggestLocatorFix(failedLocator, pageSnapshot)
alt pageSnapshot是URL
TGA->>PW : 启动浏览器抓取ARIA快照
PW-->>TGA : 返回快照
TGA->>TGA : 设置snapshot为快照内容
else 已有快照
TGA->>TGA : 使用现有快照
end
TGA->>TGA : 构建修复建议提示
TGA->>OC : generate(prompt, {system, temperature, maxTokens})
OC-->>TGA : 返回JSON数组
TGA->>TGA : _parseLocatorSuggestions() 解析结果
TGA-->>U : 返回修复建议数组
Note over TGA,OC : 建议格式 : [{locator, confidence, reason}]
```

**图表来源**
- [test-generator.js:704-745](file://src/agents/test-generator.js#L704-L745)
- [test-generator.js:750-777](file://src/agents/test-generator.js#L750-L777)

### PromptTemplateManager分析
PromptTemplateManager提供了强大的模板渲染能力：

#### 模板系统架构
```mermaid
graph TB
subgraph "模板注册表"
IDX[index.json]
IDX --> T1[login-test.md]
IDX --> T2[table-test.md]
IDX --> T3[workflow-test.md]
end
subgraph "模板管理器"
PTM[PromptTemplateManager]
PTM --> REG[registry]
PTM --> TMPL[templates]
PTM --> SYS[systemPrompt]
end
subgraph "渲染流程"
PTM --> COND[条件区块处理]
PTM --> EACH[循环处理]
PTM --> VAR[变量替换]
PTM --> BUILD[构建完整Prompt]
end
IDX --> PTM
T1 --> PTM
T2 --> PTM
T3 --> PTM
```

**图表来源**
- [PromptTemplateManager.js:76-359](file://prompt-templates/PromptTemplateManager.js#L76-L359)
- [index.json:1-105](file://prompt-templates/index.json#L1-L105)

#### 模板匹配算法
模板匹配基于关键词权重计算：

| 模板标签 | 关键词 | 权重 |
|---------|--------|------|
| 登录 | 登录, login, 认证, auth, 登出, logout | 3 |
| 菜单 | 菜单, 导航, menu, 侧边栏, tree, 左侧 | 3 |
| 表格 | 表格, table, 列表, 分页, grid, datatable | 3 |
| 表单 | 表单, form, 新增, 编辑, 添加, 填写 | 3 |
| 查询 | 查询, 搜索, 筛选, search, filter, 条件 | 3 |
| iframe | iframe, 内嵌, 子页面, frame | 3 |

**章节来源**
- [PromptTemplateManager.js:296-329](file://prompt-templates/PromptTemplateManager.js#L296-L329)

### OllamaClient分析
OllamaClient提供了统一的AI服务接口，支持本地Ollama和云端DeepSeek两种模式：

#### 模式切换机制
```mermaid
flowchart TD
Start([AI请求]) --> CheckMode{"检查CLOUD_AI_ENABLED"}
CheckMode --> |false| LocalOllama["本地Ollama模式"]
CheckMode --> |true| CloudDeepSeek["云端DeepSeek模式"]
LocalOllama --> OllamaAPI["/api/generate"]
CloudDeepSeek --> DeepSeekAPI["/chat/completions"]
OllamaAPI --> ParseResp["解析响应"]
DeepSeekAPI --> ParseResp
ParseResp --> LogAI["记录AI交互"]
LogAI --> Return([返回结果])
```

**图表来源**
- [client.js:15-343](file://src/ollama/client.js#L15-L343)

#### 健康检查机制
OllamaClient提供全面的健康检查功能：

| 检查类型 | 本地模式 | 云端模式 |
|----------|----------|----------|
| 服务可用性 | GET /api/tags | POST /chat/completions |
| 模型存在性 | 检查模型列表 | 检查可用模型 |
| 响应时间 | 实际请求 | 实际请求 |
| 错误处理 | ECONNREFUSED | API错误 |

**章节来源**
- [client.js:285-343](file://src/ollama/client.js#L285-L343)

## 依赖分析

### 外部依赖关系
```mermaid
graph TB
subgraph "核心依赖"
PW[playwright ^1.60.0]
DOT[dotenv ^16.4.7]
XLSX[xlsx ^0.18.5]
end
subgraph "开发依赖"
PWT[@playwright/test ^1.60.0]
ESB[esbuild ^0.28.1]
NEX[nexe ^5.0.0]
end
subgraph "运行时依赖"
ADM[adm-zip ^0.5.17]
FXP[fast-xml-parser ^5.9.3]
TES[tesseract.js ^6.0.1]
end
TG[TestGeneratorAgent] --> PW
TG --> DOT
TG --> XLSX
TG --> ADM
TG --> FXP
TG --> TES
```

**图表来源**
- [package.json:39-54](file://package.json#L39-L54)

### 内部模块依赖
TestGeneratorAgent的内部依赖关系：

```mermaid
graph LR
subgraph "TestGeneratorAgent"
TG[test-generator.js]
OC[client.js]
PTM[PromptTemplateManager]
LG[logger.js]
end
subgraph "模板系统"
IDX[index.json]
LT[login-test.md]
TT[table-test.md]
WT[workflow-test.md]
end
TG --> OC
TG --> PTM
TG --> LG
PTM --> IDX
PTM --> LT
PTM --> TT
PTM --> WT
```

**图表来源**
- [test-generator.js:6-10](file://src/agents/test-generator.js#L6-L10)
- [PromptTemplateManager.js:73-82](file://prompt-templates/PromptTemplateManager.js#L73-L82)

**章节来源**
- [package.json:1-56](file://package.json#L1-L56)

## 性能考虑

### AI调用优化
1. **温度参数控制**：默认温度0.2，确保输出稳定性和一致性
2. **Token限制**：最大8192 tokens，平衡生成质量和性能
3. **模型选择**：qwen2.5-coder:32b用于代码生成，llama3.2-vision用于视觉识别

### 页面抓取优化
1. **并发控制**：ARIA快照抓取使用独立浏览器实例，避免影响主测试执行
2. **超时设置**：30秒页面加载超时，防止长时间阻塞
3. **内存管理**：及时关闭浏览器实例，释放资源

### 模板渲染优化
1. **缓存机制**：模板注册表和模板内容加载后缓存
2. **增量渲染**：仅对变化的变量进行重新渲染
3. **条件优化**：条件区块和循环区块按需处理

## 故障排除指南

### 常见问题及解决方案

#### AI服务连接问题
**症状**：AI服务不可用或响应超时
**解决方案**：
1. 检查Ollama服务状态：`ollama serve`
2. 验证模型存在性：`ollama list`
3. 调整超时设置：`OLLAMA_TIMEOUT=120000`
4. 切换到云端模式：`CLOUD_AI_ENABLED=true`

#### 页面抓取失败
**症状**：ARIA快照获取失败
**解决方案**：
1. 检查网络连接和页面可访问性
2. 增加等待时间：`waitUntil: 'networkidle'`
3. 处理跨域iframe：跳过无法访问的iframe
4. 验证Playwright版本：>=1.60.0

#### 定位器失效
**症状**：测试执行时报定位器错误
**解决方案**：
1. 使用定位器修复建议功能
2. 检查元素库中的修复经验
3. 手动更新定位器并重新执行
4. 使用元素排查工具重新选取

#### 模板匹配问题
**症状**：模板匹配度不高或不匹配
**解决方案**：
1. 检查描述关键词是否包含模板标签
2. 手动指定模板ID
3. 调整模板关键词权重
4. 创建自定义模板

**章节来源**
- [test-generator.js:54-59](file://src/agents/test-generator.js#L54-L59)
- [client.js:312-342](file://src/ollama/client.js#L312-L342)

## 结论
AI测试生成器通过TestGeneratorAgent实现了从自然语言到测试脚本的智能转换，具有以下优势：

1. **多模式支持**：标准模式、零Token模式、定位器修复模式满足不同场景需求
2. **智能页面理解**：利用ARIA快照深度理解页面结构和交互元素
3. **模板化设计**：灵活的模板系统支持多种测试场景
4. **AI服务集成**：支持本地Ollama和云端DeepSeek两种模式
5. **错误处理完善**：提供全面的错误检测和修复建议

该系统为WebUI自动化测试提供了高效的解决方案，显著降低了测试脚本编写成本，提高了测试维护效率。

## 附录

### API使用示例

#### 基本测试脚本生成
```javascript
const TestGeneratorAgent = require('./src/agents/test-generator');

const agent = new TestGeneratorAgent();
const result = await agent.generate(
  "用户登录系统，输入用户名admin，密码123456，点击登录按钮",
  { url: "https://example.com/login" }
);
console.log(result.script);
```

#### 零Token模式生成
```javascript
const steps = [
  { action: "navigate", value: "https://example.com/login" },
  { action: "fill", locator: "page.getByRole('textbox', { name: '用户名' })", value: "admin" },
  { action: "fill", locator: "page.getByRole('textbox', { name: '密码' })", value: "123456" },
  { action: "click", locator: "page.getByRole('button', { name: '登录' })" }
];

const script = await agent.generateFromRecordedSteps(steps, {
  url: "https://example.com/login",
  useAI: false,
  testName: "用户登录测试"
});
```

#### 定位器修复建议
```javascript
const suggestions = await agent.suggestLocatorFix(
  "page.getByText('登录按钮')",
  "https://example.com/login"
);

suggestions.forEach(suggestion => {
  console.log(`建议: ${suggestion.locator}`);
  console.log(`置信度: ${suggestion.confidence}`);
  console.log(`原因: ${suggestion.reason}`);
});
```

### 配置参数说明

#### TestGeneratorAgent配置
| 参数 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| url | string | null | 目标页面URL |
| auth | object | null | 认证信息 |
| outputType | string | 'auto' | 输出类型：test/po/auto |
| temperature | number | 0.2 | AI生成温度 |
| maxTokens | number | 8192 | 最大Token数 |

#### OllamaClient配置
| 环境变量 | 默认值 | 说明 |
|----------|--------|------|
| OLLAMA_HOST | http://localhost:11434 | Ollama服务地址 |
| OLLAMA_MODEL | qwen2.5-coder:32b | 代码生成模型 |
| OLLAMA_VISION_MODEL | llama3.2-vision:latest | 视觉识别模型 |
| CLOUD_AI_ENABLED | false | 是否启用云端AI |
| DEEPSEEK_API_KEY | - | DeepSeek API密钥 |
| LOG_LEVEL | DEBUG | 日志级别 |

**章节来源**
- [test-generator.js:69-70](file://src/agents/test-generator.js#L69-L70)
- [client.js:16-29](file://src/ollama/client.js#L16-L29)
- [README.md:630-673](file://README.md#L630-L673)