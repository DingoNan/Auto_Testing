# AI测试生成器

<cite>
**本文档引用的文件**
- [src/agents/test-generator.js](file://src/agents/test-generator.js)
- [src/ollama/client.js](file://src/ollama/client.js)
- [prompt-templates/PromptTemplateManager.js](file://prompt-templates/PromptTemplateManager.js)
- [prompt-templates/index.json](file://prompt-templates/index.json)
- [prompt-templates/login-test.md](file://prompt-templates/login-test.md)
- [prompt-templates/form-test.md](file://prompt-templates/form-test.md)
- [prompt-templates/table-test.md](file://prompt-templates/table-test.md)
- [prompt-templates/iframe-test.md](file://prompt-templates/iframe-test.md)
- [prompt-templates/workflow-test.md](file://prompt-templates/workflow-test.md)
- [prompt-templates/search-filter-test.md](file://prompt-templates/search-filter-test.md)
- [prompt-templates/api-test.md](file://prompt-templates/api-test.md)
- [playwright.config.ts](file://playwright.config.ts)
- [package.json](file://package.json)
- [config/default.json](file://config/default.json)
- [README.md](file://README.md)
- [tests/UC-CQ-03-01-每日出勤-调整考勤.spec.ts](file://tests/UC-CQ-03-01-每日出勤-调整考勤.spec.ts)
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
AI测试生成器是一个基于Playwright 1.60+和Ollama AI的智能化WebUI测试工具套件。该系统能够将自然语言需求转换为高质量的Playwright测试脚本，支持ARIA快照页面结构感知、测试类型自动识别、零Token精确记录生成等先进功能。

系统采用双层引擎架构：既可以通过AI进行智能脚本生成，也支持零Token的精确记录转换，确保在不同场景下都能提供最优的测试生成体验。

## 项目结构
该项目采用模块化的组织方式，主要包含以下核心模块：

```mermaid
graph TB
subgraph "核心模块"
TG[TestGeneratorAgent<br/>测试生成器]
PTM[PromptTemplateManager<br/>提示模板管理器]
OC[OllamaClient<br/>AI客户端]
end
subgraph "模板系统"
IDX[index.json<br/>模板注册表]
LT[登录模板]
FT[表单模板]
TT[表格模板]
IT[iframe模板]
WT[工作流模板]
ST[查询模板]
AT[API模板]
end
subgraph "配置系统"
PC[playwright.config.ts<br/>Playwright配置]
PJ[package.json<br/>项目配置]
CF[default.json<br/>应用配置]
end
subgraph "测试系统"
TS[测试脚本<br/>*.spec.ts]
ER[执行报告<br/>HTML/JSON]
end
TG --> OC
TG --> PTM
PTM --> IDX
PTM --> LT
PTM --> FT
PTM --> TT
PTM --> IT
PTM --> WT
PTM --> ST
PTM --> AT
PC --> TS
PJ --> TG
CF --> TG
```

**图表来源**
- [src/agents/test-generator.js:1-781](file://src/agents/test-generator.js#L1-L781)
- [prompt-templates/PromptTemplateManager.js:1-359](file://prompt-templates/PromptTemplateManager.js#L1-L359)
- [playwright.config.ts:1-90](file://playwright.config.ts#L1-L90)

**章节来源**
- [README.md:567-624](file://README.md#L567-L624)
- [package.json:1-56](file://package.json#L1-L56)

## 核心组件
AI测试生成器由三个核心组件构成，每个组件都承担着特定的职责：

### TestGeneratorAgent - 主要生成器
TestGeneratorAgent是系统的核心组件，负责将自然语言需求转换为Playwright测试脚本。它具备以下关键功能：
- ARIA快照页面结构捕获
- 自然语言到测试脚本的转换
- 测试类型自动识别
- 零Token精确记录生成
- AI降级模式支持

### PromptTemplateManager - 模板管理器
PromptTemplateManager负责管理各种测试场景的模板，支持：
- 模板注册表管理
- 动态模板渲染
- 自动模板匹配
- 条件区块处理
- 变量替换系统

### OllamaClient - AI客户端
OllamaClient提供AI服务接口，支持：
- 本地Ollama模式
- 云端DeepSeek模式
- 健康状态检查
- 流式和非流式生成
- 视觉模型识别

**章节来源**
- [src/agents/test-generator.js:12-15](file://src/agents/test-generator.js#L12-L15)
- [prompt-templates/PromptTemplateManager.js:76-82](file://prompt-templates/PromptTemplateManager.js#L76-L82)
- [src/ollama/client.js:15-29](file://src/ollama/client.js#L15-L29)

## 架构概览
系统采用分层架构设计，确保各个组件之间的松耦合和高内聚：

```mermaid
graph TD
subgraph "用户界面层"
UI[命令行界面]
REC[录制器]
RUN[执行器]
end
subgraph "业务逻辑层"
TG[TestGeneratorAgent]
TH[TestHealerAgent]
TP[TestPlannerAgent]
end
subgraph "AI服务层"
OC[OllamaClient]
AI[本地AI模型]
DC[云端AI服务]
end
subgraph "数据存储层"
FS[文件系统]
EL[元素库]
LOG[日志系统]
end
UI --> TG
REC --> TG
RUN --> TH
TG --> OC
TH --> OC
OC --> AI
OC --> DC
TG --> FS
TH --> FS
TG --> EL
TH --> EL
TG --> LOG
TH --> LOG
```

**图表来源**
- [README.md:327-386](file://README.md#L327-L386)
- [src/agents/test-generator.js:1-781](file://src/agents/test-generator.js#L1-L781)
- [src/ollama/client.js:1-533](file://src/ollama/client.js#L1-L533)

## 详细组件分析

### TestGeneratorAgent - 核心生成器

#### 页面ARIA快照捕获机制
TestGeneratorAgent实现了先进的页面结构分析功能，通过Playwright 1.60+的ariaSnapshot功能获取详细的ARIA可访问性树：

```mermaid
sequenceDiagram
participant User as 用户
participant Agent as TestGeneratorAgent
participant Browser as Playwright浏览器
participant Page as 目标页面
participant Snapshot as ARIA快照
User->>Agent : 调用capturePageStructure(url)
Agent->>Browser : 启动无头浏览器
Browser->>Page : 打开目标URL
Page->>Page : 等待DOM加载完成
Agent->>Page : 获取页面标题
Agent->>Page : 创建body定位器
Page->>Snapshot : 生成ARIA快照(含boxes)
Agent->>Agent : 捕获iframe内部结构
Agent->>Agent : 返回快照数据
Agent-->>User : 返回ARIA快照
```

**图表来源**
- [src/agents/test-generator.js:22-60](file://src/agents/test-generator.js#L22-L60)

ARIA快照捕获的关键特性包括：
- **空间位置信息**：通过boxes参数获取元素的bounding box坐标
- **iframe内容检测**：自动检测并捕获iframe内部的页面结构
- **跨域处理**：对跨域iframe进行异常处理
- **数据截断**：限制快照长度防止内存溢出

#### 自然语言到测试脚本转换流程
系统支持多种输入方式的自然语言到测试脚本转换：

```mermaid
flowchart TD
Start([开始]) --> Input{输入类型}
Input --> |URL+描述| Capture["捕获页面结构<br/>ariaSnapshot()"]
Input --> |结构化用例| Parse["解析结构化用例"]
Input --> |精确记录| Record["读取精确操作记录"]
Capture --> BuildPrompt["构建完整Prompt"]
Parse --> BuildPrompt
Record --> BuildPrompt
BuildPrompt --> AI["AI生成脚本<br/>OllamaClient.generate()"]
AI --> PostProcess["后处理<br/>占位符清理+类型识别"]
PostProcess --> Validate{"验证通过?"}
Validate --> |是| Save["保存测试脚本"]
Validate --> |否| Retry["AI重试生成"]
Retry --> Validate
Save --> End([结束])
```

**图表来源**
- [src/agents/test-generator.js:69-157](file://src/agents/test-generator.js#L69-L157)
- [src/agents/test-generator.js:264-475](file://src/agents/test-generator.js#L264-L475)

#### 测试类型识别算法
系统实现了智能的测试类型识别算法，能够准确区分API测试和UI测试：

```mermaid
flowchart TD
TestCase[测试用例] --> Extract["提取步骤关键词"]
Extract --> APICheck{"包含API关键词?"}
APICheck --> |是| APITest["标记为API测试"]
APICheck --> |否| UICheck{"包含UI操作关键词?"}
UICheck --> |是| UITest["标记为UI测试"]
UICheck --> |否| Default["默认UI测试"]
APITest --> APIRules["API测试规则集"]
UITest --> UIRules["UI测试规则集"]
Default --> UIRules
APIRules --> GenerateAPI["生成API测试脚本"]
UIRules --> GenerateUI["生成UI测试脚本"]
```

**图表来源**
- [src/agents/test-generator.js:162-191](file://src/agents/test-generator.js#L162-L191)

测试类型识别的关键算法：
- **API关键词检测**：POST、GET、PUT、DELETE、API、http://、https://、token、Bearer
- **UI操作关键词检测**：打开浏览器、点击、输入、选择、页面跳转等
- **智能决策逻辑**：UI关键词优先级高于API关键词

#### 零Token精确记录生成
系统支持零Token的精确记录生成模式，直接将已知的操作序列转换为可运行的测试脚本：

```mermaid
sequenceDiagram
participant User as 用户
participant Agent as TestGeneratorAgent
participant Steps as 操作步骤
participant Script as 测试脚本
User->>Agent : generateFromRecordedSteps(steps, options)
Agent->>Steps : 验证步骤完整性
Steps->>Agent : 返回步骤验证结果
alt 步骤完整且包含定位器
Agent->>Agent : 直接生成代码
Agent->>Script : 生成Playwright脚本
else 步骤不完整或无定位器
Agent->>Agent : 降级到AI模式
Agent->>Agent : _generateFromStepsWithAI()
end
Agent-->>User : 返回测试脚本
```

**图表来源**
- [src/agents/test-generator.js:574-656](file://src/agents/test-generator.js#L574-L656)
- [src/agents/test-generator.js:662-691](file://src/agents/test-generator.js#L662-L691)

零Token模式的关键特性：
- **直接代码生成**：无需AI推理，直接转换为TypeScript代码
- **定位器优先**：优先使用已提供的定位器表达式
- **降级机制**：当步骤不完整时自动降级到AI模式
- **测试名称支持**：可自定义测试脚本名称

#### AI降级模式
当零Token模式无法满足需求时，系统提供AI降级模式：

```mermaid
flowchart TD
Start([AI降级开始]) --> CheckSteps{"步骤完整?"}
CheckSteps --> |是| CheckLocators{"包含定位器?"}
CheckSteps --> |否| AI["AI生成模式"]
CheckLocators --> |是| Direct["直接生成"]
CheckLocators --> |否| AI
AI --> StrictRules["严格约束规则"]
StrictRules --> NoModify["禁止修改定位器"]
StrictRules --> NoDataChange["禁止修改测试数据"]
StrictRules --> NoFiction["禁止添加虚构元素"]
Direct --> AddComments["添加注释和断言"]
NoModify --> AddComments
NoDataChange --> AddComments
NoFiction --> AddComments
AddComments --> End([生成完成])
```

**图表来源**
- [src/agents/test-generator.js:662-691](file://src/agents/test-generator.js#L662-L691)

AI降级模式的约束规则：
- **禁止修改定位器**：严格使用提供的定位器表达式
- **禁止修改测试数据**：测试数据必须原样使用
- **禁止添加虚构元素**：只能使用页面中存在的元素
- **智能补充**：根据步骤描述合理补充缺失的定位器

#### 测试数据提取和占位符清理机制
系统实现了智能的测试数据提取和占位符清理功能：

```mermaid
flowchart TD
Steps[测试步骤] --> ExtractValues["提取字面值"]
ExtractValues --> FilterValues["过滤无效值"]
FilterValues --> TestData["生成测试数据列表"]
TestData --> PlaceholderCheck{"包含占位符?"}
PlaceholderCheck --> |否| CleanScript["直接使用"]
PlaceholderCheck --> |是| ReplaceData["替换真实数据"]
ReplaceData --> PatternMatch["匹配占位符模式"]
PatternMatch --> ReplaceReal["替换为真实数据"]
ReplaceReal --> WarnUser["发出警告"]
CleanScript --> FinalScript["最终脚本"]
WarnUser --> FinalScript
```

**图表来源**
- [src/agents/test-generator.js:197-217](file://src/agents/test-generator.js#L197-L217)
- [src/agents/test-generator.js:223-256](file://src/agents/test-generator.js#L223-L256)

占位符清理的关键算法：
- **占位符模式识别**：your_username、your_password、placeholder等
- **真实数据替换**：使用环境数据中的真实凭据
- **智能警告机制**：检测到占位符时发出警告
- **数据验证**：确保替换的数据格式正确

**章节来源**
- [src/agents/test-generator.js:17-60](file://src/agents/test-generator.js#L17-L60)
- [src/agents/test-generator.js:162-191](file://src/agents/test-generator.js#L162-L191)
- [src/agents/test-generator.js:574-691](file://src/agents/test-generator.js#L574-L691)

### PromptTemplateManager - 模板管理器

#### 模板系统架构
PromptTemplateManager实现了完整的模板管理系统，支持多种模板类型和复杂的渲染逻辑：

```mermaid
classDiagram
class PromptTemplateManager {
+constructor(options)
+init() Promise
+loadRegistry() Promise
+loadAllTemplates() Promise
+render(templateId, vars, options) string
+suggestTemplate(description) object
+searchTemplates(keyword) Array
+getAllTemplates() Array
+getSystemPrompt(customPrompt) string
-_processConditionalBlocks(content, vars) string
-_processEachBlocks(content, vars) string
-_processVariables(content, vars) string
-_resolveVar(varPath, vars) any
-_calcMatchScore(template, desc) number
-_buildPrompt(templateId, content, vars, options) object
}
class TemplateRegistry {
+version string
+description string
+project string
+defaultSystemPrompt string
+templates TemplateMeta[]
}
class TemplateMeta {
+id string
+name string
+description string
+tags string[]
+category string
+file string
}
PromptTemplateManager --> TemplateRegistry : uses
TemplateRegistry --> TemplateMeta : contains
```

**图表来源**
- [prompt-templates/PromptTemplateManager.js:76-359](file://prompt-templates/PromptTemplateManager.js#L76-L359)

#### 模板渲染引擎
模板渲染引擎支持复杂的模板语法和动态内容注入：

| 模板语法 | 用途 | 示例 |
|---------|------|------|
| `{{variable}}` | 变量替换 | `{{username}}` |
| `{{{multiline}}}` | 多行文本注入 | `{{{pageStructure}}}` |
| `{{#if condition}}...{{/if}}` | 条件显示 | `{{#if hasUsername}}...{{/if}}` |
| `{{#unless condition}}...{{/unless}}` | 条件否定 | `{{#unless testData}}...{{/unless}}` |
| `{{#each items}}...{{/each}}` | 循环遍历 | `{{#each formFields}}...{{/each}}` |

#### 智能模板匹配
系统实现了基于关键词的智能模板匹配算法：

```mermaid
flowchart TD
Description[测试需求描述] --> Keywords["提取关键词"]
Keywords --> ScoreCalc["计算匹配分数"]
ScoreCalc --> Template1["登录模板<br/>score=3"]
ScoreCalc --> Template2["表单模板<br/>score=2"]
ScoreCalc --> Template3["表格模板<br/>score=1"]
Template1 --> BestMatch["最佳匹配模板"]
Template2 --> BestMatch
Template3 --> BestMatch
BestMatch --> Render["渲染模板"]
```

**图表来源**
- [prompt-templates/PromptTemplateManager.js:296-329](file://prompt-templates/PromptTemplateManager.js#L296-L329)

模板匹配的关键算法：
- **权重分配**：匹配到模板标签权重最高(3)，模板名称次之(2)，普通匹配(1)
- **关键词映射**：登录(login/auth)、表格(table/grid)、表单(form)等
- **智能排序**：按匹配分数降序排列

**章节来源**
- [prompt-templates/PromptTemplateManager.js:1-359](file://prompt-templates/PromptTemplateManager.js#L1-L359)
- [prompt-templates/index.json:1-105](file://prompt-templates/index.json#L1-L105)

### OllamaClient - AI客户端

#### 多模式AI服务支持
OllamaClient提供了灵活的AI服务接口，支持本地和云端两种模式：

```mermaid
graph LR
subgraph "本地模式"
OL[Ollama服务]
LM[本地模型]
VV[Vision模型]
end
subgraph "云端模式"
DS[DeepSeek API]
DM[云端模型]
DV[云端Vision模型]
end
subgraph "统一接口"
OC[OllamaClient]
GEN[generate]
GENS[generateStream]
VSN[vision]
end
OC --> OL
OC --> DS
OC --> GEN
OC --> GENS
OC --> VSN
OL --> LM
OL --> VV
DS --> DM
DS --> DV
```

**图表来源**
- [src/ollama/client.js:15-29](file://src/ollama/client.js#L15-L29)
- [src/ollama/client.js:362-410](file://src/ollama/client.js#L362-L410)

#### 健康状态检查
系统提供了全面的AI服务健康状态检查机制：

```mermaid
flowchart TD
Check[AI服务检查] --> Mode{检查模式}
Mode --> |本地| LocalCheck["检查Ollama服务"]
Mode --> |云端| CloudCheck["检查DeepSeek API"]
LocalCheck --> ListModels["获取模型列表"]
ListModels --> ModelCheck{"模型存在?"}
ModelCheck --> |是| Available["服务可用"]
ModelCheck --> |否| NotAvailable["服务不可用"]
CloudCheck --> PingAPI["发送Ping请求"]
PingAPI --> APIResponse{"API响应正常?"}
APIResponse --> |是| Available
APIResponse --> |否| NotAvailable
Available --> HealthReport["生成健康报告"]
NotAvailable --> HealthReport
```

**图表来源**
- [src/ollama/client.js:285-343](file://src/ollama/client.js#L285-L343)

健康检查的关键指标：
- **服务可用性**：检查Ollama服务或DeepSeek API的连通性
- **模型存在性**：验证指定模型是否已下载
- **模型匹配度**：检查默认模型与可用模型的匹配情况
- **详细状态信息**：提供具体的错误信息和解决方案

**章节来源**
- [src/ollama/client.js:1-533](file://src/ollama/client.js#L1-L533)

## 依赖分析

### 外部依赖关系
系统的主要外部依赖包括：

```mermaid
graph TB
subgraph "核心依赖"
PW[Playwright 1.60+]
OL[Ollama]
DS[DeepSeek API]
end
subgraph "工具依赖"
XLSX[XLSX]
TESS[Tesseract.js]
ADM[AdmZip]
DOTENV[dotenv]
end
subgraph "开发依赖"
ESBUILD[esbuild]
NEXE[nexe]
TYPES[node-types]
end
TG[TestGeneratorAgent] --> PW
TG --> OL
TG --> DS
PTM[PromptTemplateManager] --> XLSX
PTM --> DOTENV
CAP[CaptchaRecognizer] --> TESS
CAP --> XLSX
BUILD[构建工具] --> ESBUILD
BUILD --> NEXE
DEV[开发工具] --> TYPES
```

**图表来源**
- [package.json:39-54](file://package.json#L39-L54)

### 内部模块依赖
系统内部模块之间的依赖关系如下：

```mermaid
graph TD
TG[TestGeneratorAgent] --> OC[OllamaClient]
TG --> PTM[PromptTemplateManager]
TG --> LOG[Logger]
PTM --> FS[文件系统]
PTM --> PATH[路径处理]
OC --> HTTP[HTTP客户端]
OC --> HTTPS[HTTPS客户端]
OC --> LOG
TG --> FS
TG --> PATH
TG --> UTIL[工具函数]
subgraph "配置依赖"
PC[playwright.config.ts]
PJ[package.json]
CF[config/default.json]
end
TG --> PC
TG --> PJ
TG --> CF
```

**图表来源**
- [src/agents/test-generator.js:6-10](file://src/agents/test-generator.js#L6-L10)
- [prompt-templates/PromptTemplateManager.js:73-75](file://prompt-templates/PromptTemplateManager.js#L73-L75)
- [src/ollama/client.js:9-13](file://src/ollama/client.js#L9-L13)

**章节来源**
- [package.json:1-56](file://package.json#L1-L56)
- [playwright.config.ts:1-90](file://playwright.config.ts#L1-L90)
- [config/default.json:1-46](file://config/default.json#L1-L46)

## 性能考虑

### ARIA快照性能优化
系统在ARIA快照捕获方面采用了多项性能优化措施：

- **异步处理**：使用async/await确保非阻塞的快照捕获
- **内存管理**：及时关闭浏览器实例释放内存
- **数据截断**：限制快照长度防止内存溢出
- **并发控制**：避免同时进行多个快照捕获操作

### AI生成性能优化
AI生成过程的性能优化包括：

- **温度控制**：使用较低的温度值(0.2)提高生成稳定性
- **Token限制**：设置合理的最大Token数量(8192)
- **超时处理**：设置适当的请求超时时间(120秒)
- **模型选择**：根据任务复杂度选择合适的AI模型

### 模板渲染性能优化
模板渲染系统的性能优化措施：

- **缓存机制**：缓存已加载的模板文件
- **增量渲染**：只渲染发生变化的部分
- **变量解析优化**：使用高效的变量解析算法
- **条件处理优化**：优化条件区块的处理逻辑

## 故障排除指南

### 常见问题及解决方案

#### AI服务连接问题
**问题症状**：AI生成失败，提示服务不可用
**可能原因**：
- Ollama服务未启动
- DeepSeek API密钥配置错误
- 网络连接问题

**解决方案**：
```javascript
// 检查AI服务健康状态
const health = await ollama.checkHealth();
console.log(health.message);

// 重启AI服务
// 本地模式：确保Ollama服务已启动
// 云端模式：检查API密钥配置
```

#### ARIA快照捕获失败
**问题症状**：页面结构分析失败
**可能原因**：
- 页面加载超时
- 跨域iframe访问受限
- Playwright版本不兼容

**解决方案**：
```javascript
// 增加等待时间
await page.waitForLoadState('networkidle', { timeout: 60000 });

// 检查iframe访问权限
// 跨域iframe可能无法访问，需要特殊处理
```

#### 模板渲染错误
**问题症状**：模板渲染失败或输出格式错误
**可能原因**：
- 模板文件损坏
- 变量名拼写错误
- 模板语法错误

**解决方案**：
```javascript
// 验证模板文件
const templateFiles = fs.readdirSync(templateDir);
console.log('可用模板:', templateFiles);

// 检查变量绑定
console.log('绑定变量:', vars);
```

#### 测试脚本生成异常
**问题症状**：生成的测试脚本无法运行
**可能原因**：
- 占位符清理失败
- 定位器失效
- 断言条件错误

**解决方案**：
```javascript
// 检查生成的脚本
console.log('生成的脚本:', generatedScript);

// 验证定位器有效性
const locator = page.locator('your_locator');
await locator.first().waitFor();

// 重新生成脚本
const retryScript = await agent.generate(description, options);
```

**章节来源**
- [src/ollama/client.js:285-343](file://src/ollama/client.js#L285-L343)
- [src/agents/test-generator.js:532-557](file://src/agents/test-generator.js#L532-L557)

## 结论
AI测试生成器是一个功能强大、架构清晰的智能化测试工具。通过结合ARIA快照页面分析、智能模板系统和AI生成技术，该系统能够高效地将自然语言需求转换为高质量的测试脚本。

系统的主要优势包括：
- **多模式支持**：既支持AI智能生成，也支持零Token精确记录
- **智能识别**：自动识别测试类型，提供相应的生成策略
- **模板化设计**：完善的模板系统支持多种测试场景
- **健壮性保障**：多层次的错误处理和降级机制
- **性能优化**：针对不同场景的性能优化措施

未来的发展方向包括：
- 增强AI模型的准确性
- 扩展更多测试场景模板
- 优化性能和用户体验
- 加强与其他测试工具的集成

## 附录

### 实际使用案例

#### 登录测试场景
系统能够自动生成完整的登录测试脚本，包括用户名、密码输入和验证码处理：

```mermaid
sequenceDiagram
participant User as 用户
participant Agent as TestGeneratorAgent
participant Template as 登录模板
participant AI as AI模型
participant Script as 测试脚本
User->>Agent : 描述登录需求
Agent->>Template : 选择登录模板
Template->>AI : 渲染模板内容
AI->>Script : 生成测试脚本
Script->>User : 返回可运行脚本
```

**图表来源**
- [prompt-templates/login-test.md:1-55](file://prompt-templates/login-test.md#L1-L55)

#### 表单测试场景
系统支持复杂的表单测试场景，包括新增、编辑、校验等功能：

```mermaid
flowchart TD
FormTest[表单测试] --> AddFlow["新增流程"]
FormTest --> EditFlow["编辑流程"]
FormTest --> Validation["表单校验"]
FormTest --> Cascade["级联选择"]
AddFlow --> FillForm["填写表单"]
AddFlow --> SubmitForm["提交表单"]
AddFlow --> VerifySuccess["验证成功"]
EditFlow --> SelectRow["选择行"]
EditFlow --> EditForm["编辑表单"]
EditFlow --> SaveChanges["保存更改"]
EditFlow --> VerifyUpdate["验证更新"]
Validation --> RequiredFields["必填字段校验"]
Validation --> SpecialChars["特殊字符校验"]
Validation --> LengthLimit["长度限制校验"]
Cascade --> Level1["一级选择"]
Cascade --> Level2["二级选择"]
Cascade --> Level3["三级选择"]
```

**图表来源**
- [prompt-templates/form-test.md:1-63](file://prompt-templates/form-test.md#L1-L63)

#### 表格测试场景
系统能够处理复杂的表格测试场景，包括分页、排序、筛选等功能：

```mermaid
sequenceDiagram
participant User as 用户
participant Agent as TestGeneratorAgent
participant TableTemplate as 表格模板
participant AI as AI模型
participant TestScript as 测试脚本
User->>Agent : 描述表格测试需求
Agent->>TableTemplate : 选择表格模板
TableTemplate->>AI : 渲染表格测试步骤
AI->>TestScript : 生成分页测试脚本
AI->>TestScript : 生成排序测试脚本
AI->>TestScript : 生成筛选测试脚本
TestScript->>User : 返回完整测试脚本
```

**图表来源**
- [prompt-templates/table-test.md:1-59](file://prompt-templates/table-test.md#L1-L59)

#### iframe测试场景
系统专门处理iframe相关的测试场景，提供iframe上下文切换和元素定位：

```mermaid
flowchart TD
IframeTest[iframe测试] --> Navigate["导航到父页面"]
Navigate --> WaitIframe["等待iframe加载"]
WaitIframe --> SwitchContext["切换到iframe上下文"]
SwitchContext --> LocateElements["在iframe中定位元素"]
LocateElements --> PerformActions["执行操作"]
PerformActions --> ReturnToParent["返回父页面"]
ReturnToParent --> ContinueTesting["继续测试流程"]
WaitIframe --> CheckVisibility["检查iframe可见性"]
CheckVisibility --> ErrorHandling["错误处理"]
ErrorHandling --> RetryLoading["重试加载"]
ErrorHandling --> AlternativeLocator["使用替代定位器"]
```

**图表来源**
- [prompt-templates/iframe-test.md:1-66](file://prompt-templates/iframe-test.md#L1-L66)

### 配置参考

#### 环境变量配置
系统支持丰富的环境变量配置：

| 环境变量 | 说明 | 默认值 |
|---------|------|--------|
| `BASE_URL` | 被测系统基础URL | `http://172.16.21.242:8080/caic/#/caic-web/login` |
| `AUTH_STORAGE_PATH` | 认证文件路径 | `./auth.json` |
| `TEST_USERNAME` | 降级登录账号 | `admin` |
| `TEST_PASSWORD` | 降级登录密码 | `1` |
| `OLLAMA_HOST` | Ollama服务地址 | `http://localhost:11434` |
| `OLLAMA_MODEL` | 代码生成模型 | `qwen2.5-coder:32b` |
| `OLLAMA_VISION_MODEL` | 视觉验证码模型 | `llama3.2-vision:latest` |
| `LOG_LEVEL` | 日志级别 | `DEBUG` |

#### Playwright配置
系统使用Playwright 1.60+的最新特性：

| 配置项 | 值 | 说明 |
|-------|-----|------|
| 浏览器 | Chromium/Firefox/WebKit | 多浏览器支持 |
| 认证复用 | `storageState: './auth.json'` | 登录态复用 |
| 失败采集 | trace + screenshot + video | 全量采集 |
| 测试超时 | 120s | 单个测试超时 |
| 操作超时 | 30s | 操作超时 |
| 断言超时 | 15s | 断言超时 |
| 全局重试 | 1次(CI下2次) | 失败重试 |
| 视图尺寸 | 1920x1080 | 默认视口 |

**章节来源**
- [README.md:630-673](file://README.md#L630-L673)
- [playwright.config.ts:1-90](file://playwright.config.ts#L1-L90)
- [config/default.json:1-46](file://config/default.json#L1-L46)