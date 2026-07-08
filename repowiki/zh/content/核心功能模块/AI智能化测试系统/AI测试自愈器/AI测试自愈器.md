# AI测试自愈器

<cite>
**本文档引用的文件**
- [src/agents/test-healer.js](file://src/agents/test-healer.js)
- [.opencode/prompts/playwright-test-healer.md](file://.opencode/prompts/playwright-test-healer.md)
- [src/recorder/captcha.js](file://src/recorder/captcha.js)
- [playwright.config.ts](file://playwright.config.ts)
- [package.json](file://package.json)
- [src/ollama/client.js](file://src/ollama/client.js)
- [src/runner/index.js](file://src/runner/index.js)
- [tests/fixtures/global-setup.js](file://tests/fixtures/global-setup.js)
- [tests/UC-ZH-08-01-会议管理-增删改查.spec.ts](file://tests/UC-ZH-08-01-会议管理-增删改查.spec.ts)
- [prompt-templates/verify-templates.js](file://prompt-templates/verify-templates.js)
- [src/utils/logger.js](file://src/utils/logger.js)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构概览](#架构概览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能考虑](#性能考虑)
8. [故障排除指南](#故障排除指南)
9. [结论](#结论)
10. [附录](#附录)

## 简介

AI测试自愈器是一个智能化的Playwright测试自动化解决方案，旨在解决传统测试框架在面对页面元素变化、网络波动和业务逻辑变更时的脆弱性问题。该系统通过集成AI技术，实现了测试失败的自动诊断、智能修复和持续优化。

### 主要特性

- **智能故障诊断**：基于截图视觉分析、页面ARIA结构重建和控制台日志解读
- **自愈建议生成**：从失败信息收集到定位器修复建议、代码优化方案的完整流程
- **多模态AI分析**：支持本地Ollama模型和云端DeepSeek模型
- **验证码识别集成**：内置OCR识别能力处理动态验证码
- **多浏览器兼容**：支持Chromium、Firefox、WebKit浏览器
- **智能重试机制**：基于失败原因的自适应重试策略

## 项目结构

该项目采用模块化的架构设计，主要分为以下几个核心模块：

```mermaid
graph TB
subgraph "核心模块"
Runner[测试执行器]
Healer[TestHealerAgent]
Ollama[AI客户端]
Captcha[验证码识别]
end
subgraph "配置层"
Config[Playwright配置]
Env[环境变量]
Templates[Prompt模板]
end
subgraph "测试层"
Tests[测试用例]
Reports[报告生成]
Fixtures[全局设置]
end
subgraph "工具层"
Utils[工具函数]
Logger[日志系统]
end
Runner --> Healer
Healer --> Ollama
Healer --> Captcha
Runner --> Config
Runner --> Tests
Runner --> Reports
Runner --> Utils
Healer --> Logger
```

**图表来源**
- [src/runner/index.js:649-763](file://src/runner/index.js#L649-L763)
- [src/agents/test-healer.js:17-329](file://src/agents/test-healer.js#L17-L329)
- [src/ollama/client.js:15-533](file://src/ollama/client.js#L15-L533)

**章节来源**
- [package.json:1-56](file://package.json#L1-L56)
- [playwright.config.ts:1-90](file://playwright.config.ts#L1-L90)

## 核心组件

### TestHealerAgent - 故障诊断与修复核心

TestHealerAgent是整个自愈系统的核心组件，负责测试失败的智能诊断和自动修复。

#### 主要功能模块

1. **页面上下文捕获**：截取失败时的页面截图、捕获ARIA结构快照、读取控制台日志
2. **智能诊断分析**：结合多种信息源进行根因分析
3. **修复建议生成**：基于AI分析生成具体的修复方案
4. **代码自动修复**：直接修改测试代码文件

#### 诊断流程

```mermaid
flowchart TD
Start([开始诊断]) --> Capture[捕获页面上下文]
Capture --> Vision{视觉分析可用?}
Vision --> |是| VisionAnalyze[AI视觉分析]
Vision --> |否| TextAnalyze[文本诊断]
VisionAnalyze --> Combine[融合分析结果]
TextAnalyze --> Combine
Combine --> RootCause[确定根本原因]
RootCause --> Suggest[生成修复建议]
Suggest --> Fix[执行代码修复]
Fix --> End([诊断完成])
```

**图表来源**
- [src/agents/test-healer.js:75-206](file://src/agents/test-healer.js#L75-L206)

**章节来源**
- [src/agents/test-healer.js:17-329](file://src/agents/test-healer.js#L17-L329)

### AI客户端 - 多模态模型支持

AI客户端模块提供了对本地Ollama和云端DeepSeek模型的支持，实现了统一的AI服务接口。

#### 模型支持

| 模式 | 模型 | 功能 |
|------|------|------|
| 本地Ollama | qwen2.5-coder:32b | 文本生成、代码修复 |
| 本地Ollama | llama3.2-vision:latest | 图像识别、视觉分析 |
| 云端DeepSeek | deepseek-v4-flash | 文本生成 |
| 云端DeepSeek | deepseek-v4-pro | 多模态视觉分析 |

**章节来源**
- [src/ollama/client.js:15-533](file://src/ollama/client.js#L15-L533)

### 验证码识别模块

验证码识别模块提供了双重识别机制，确保在各种复杂场景下的识别准确性。

#### 识别策略

```mermaid
flowchart TD
Start([开始识别]) --> CheckImage{图像文件存在?}
CheckImage --> |否| Error[抛出错误]
CheckImage --> |是| TryVision[尝试Ollama Vision]
TryVision --> VisionSuccess{识别成功?}
VisionSuccess --> |是| ReturnVision[返回视觉识别结果]
VisionSuccess --> |否| TryTesseract[尝试Tesseract.js]
TryTesseract --> TesseractSuccess{识别成功?}
TesseractSuccess --> |是| ReturnTesseract[返回OCR识别结果]
TesseractSuccess --> |否| Warn[记录警告]
ReturnVision --> End([识别完成])
ReturnTesseract --> End
Warn --> End
Error --> End
```

**图表来源**
- [src/recorder/captcha.js:63-88](file://src/recorder/captcha.js#L63-L88)

**章节来源**
- [src/recorder/captcha.js:12-109](file://src/recorder/captcha.js#L12-L109)

## 架构概览

### 整体架构设计

```mermaid
graph TB
subgraph "用户交互层"
CLI[命令行界面]
WebUI[Web界面]
end
subgraph "执行管理层"
TestRunner[测试执行器]
AutoRepair[自动修复器]
RetryMechanism[重试机制]
end
subgraph "AI智能层"
HealerAgent[TestHealerAgent]
VisionAI[视觉AI模型]
TextAI[文本AI模型]
OCR[OCR识别]
end
subgraph "数据存储层"
TestFiles[测试文件]
Screenshots[截图缓存]
Reports[测试报告]
Logs[日志系统]
end
subgraph "外部服务层"
Browser[浏览器引擎]
Ollama[本地AI服务]
DeepSeek[云端AI服务]
AppServer[应用服务器]
end
CLI --> TestRunner
WebUI --> TestRunner
TestRunner --> HealerAgent
TestRunner --> AutoRepair
TestRunner --> RetryMechanism
HealerAgent --> VisionAI
HealerAgent --> TextAI
HealerAgent --> OCR
AutoRepair --> TestFiles
AutoRepair --> Screenshots
TestRunner --> Reports
TestRunner --> Logs
TestRunner --> Browser
VisionAI --> Ollama
TextAI --> Ollama
VisionAI --> DeepSeek
TextAI --> DeepSeek
Browser --> AppServer
```

**图表来源**
- [src/runner/index.js:649-763](file://src/runner/index.js#L649-L763)
- [src/agents/test-healer.js:17-329](file://src/agents/test-healer.js#L17-L329)
- [src/ollama/client.js:15-533](file://src/ollama/client.js#L15-L533)

### 数据流架构

```mermaid
sequenceDiagram
participant User as 用户
participant Runner as 测试执行器
participant Healer as TestHealerAgent
participant AI as AI客户端
participant Browser as 浏览器
participant FS as 文件系统
User->>Runner : 执行测试
Runner->>Browser : 启动浏览器实例
Browser-->>Runner : 测试执行结果
Runner->>Runner : 检测测试失败
Runner->>Healer : 调用诊断接口
Healer->>Browser : 截取失败截图
Healer->>Browser : 捕获ARIA结构
Healer->>Browser : 读取控制台日志
Healer->>AI : 发送分析请求
AI-->>Healer : 返回诊断结果
Healer->>FS : 生成修复建议
Healer->>FS : 写入修复代码
Healer-->>Runner : 返回修复结果
Runner->>Runner : 验证修复效果
Runner-->>User : 输出最终结果
```

**图表来源**
- [src/runner/index.js:108-309](file://src/runner/index.js#L108-L309)
- [src/agents/test-healer.js:214-241](file://src/agents/test-healer.js#L214-L241)

## 详细组件分析

### TestHealerAgent 详细分析

#### 页面上下文捕获机制

TestHealerAgent实现了多层次的页面状态捕获，确保诊断的全面性和准确性。

##### 截图捕获流程

```mermaid
flowchart TD
Start([开始截图]) --> CheckPath{检查截图路径}
CheckPath --> |存在| CreateDir[创建目录]
CheckPath --> |不存在| CreateDir
CreateDir --> TakeScreenshot[截取完整页面]
TakeScreenshot --> SavePath[保存截图路径]
SavePath --> LogSuccess[记录成功日志]
LogSuccess --> End([截图完成])
CheckPath --> |异常| LogError[记录错误日志]
LogError --> End
```

**图表来源**
- [src/agents/test-healer.js:27-67](file://src/agents/test-healer.js#L27-L67)

##### ARIA结构快照捕获

ARIA快照提供了页面语义结构的完整描述，是AI分析的重要数据源。

**章节来源**
- [src/agents/test-healer.js:27-67](file://src/agents/test-healer.js#L27-L67)

#### 智能诊断算法

TestHealerAgent采用了多维度的诊断算法，结合视觉分析、文本分析和历史经验。

##### 根本原因分类

| 原因类别 | 概率 | 诊断特征 | 修复策略 |
|----------|------|----------|----------|
| 定位器失效 | 最高 | 元素查找失败、选择器变更 | 更新语义化定位器 |
| 等待不足 | 高 | 页面未完全加载、超时错误 | 增加等待策略 |
| 元素遮挡 | 中 | Modal覆盖、交互失败 | 使用force或first() |
| iframe上下文 | 中 | 元素在iframe内 | 切换iframe上下文 |
| 认证过期 | 中 | 登录状态失效 | 重新捕获auth.json |
| 网络超时 | 中 | 请求响应慢 | 增加timeout |
| 测试数据冲突 | 高 | 业务校验失败 | 更换唯一测试数据 |
| 权限不足 | 低 | 操作被拒绝 | 切换账号或检查角色 |
| 前置条件未满足 | 低 | 缺少关联数据 | 添加前置步骤 |

**章节来源**
- [src/agents/test-healer.js:100-126](file://src/agents/test-healer.js#L100-L126)

#### 修复建议生成流程

```mermaid
flowchart TD
Diagnosis[AI诊断结果] --> ParseRootCause[解析根本原因]
ParseRootCause --> CheckType{检查原因类型}
CheckType --> |定位器失效| LocatorFix[生成定位器修复]
CheckType --> |等待不足| WaitFix[生成等待策略修复]
CheckType --> |元素遮挡| OverlayFix[生成遮挡处理修复]
CheckType --> |认证过期| AuthFix[生成认证修复]
CheckType --> |测试数据冲突| DataFix[生成数据修复]
LocatorFix --> CodeGen[代码生成]
WaitFix --> CodeGen
OverlayFix --> CodeGen
AuthFix --> CodeGen
DataFix --> CodeGen
CodeGen --> Validate[代码验证]
Validate --> WriteFile[写入文件]
WriteFile --> Verify[验证修复]
Verify --> Success[修复成功]
Verify --> Failure[修复失败]
Failure --> Retry[重试修复]
Retry --> Verify
```

**图表来源**
- [src/agents/test-healer.js:249-277](file://src/agents/test-healer.js#L249-L277)

**章节来源**
- [src/agents/test-healer.js:208-277](file://src/agents/test-healer.js#L208-L277)

### AI客户端详细分析

#### 模式切换机制

AI客户端实现了灵活的模式切换，支持本地和云端两种部署方式。

##### 模式检测流程

```mermaid
flowchart TD
Start([AI客户端初始化]) --> CheckEnv{检查环境变量}
CheckEnv --> |CLOUD_AI_ENABLED=true| CloudMode[云端模式]
CheckEnv --> |其他| LocalMode[本地模式]
CloudMode --> InitCloud[初始化云端配置]
LocalMode --> InitLocal[初始化本地配置]
InitCloud --> HealthCheck[健康检查]
InitLocal --> HealthCheck
HealthCheck --> CheckModels{检查模型可用性}
CheckModels --> |模型存在| Ready[AI服务就绪]
CheckModels --> |模型缺失| ModelWarning[模型警告]
Ready --> End([AI客户端就绪])
ModelWarning --> End
```

**图表来源**
- [src/ollama/client.js:16-29](file://src/ollama/client.js#L16-L29)

##### 统一接口设计

AI客户端提供了统一的接口，屏蔽了不同模型之间的差异。

**章节来源**
- [src/ollama/client.js:362-410](file://src/ollama/client.js#L362-L410)

### 测试执行器详细分析

#### 自动修复流水线

测试执行器实现了完整的自动修复流水线，包括多轮迭代和验证机制。

##### 修复流程

```mermaid
sequenceDiagram
participant Test as 测试用例
participant Runner as 测试执行器
participant Healer as TestHealerAgent
participant AI as AI客户端
participant FS as 文件系统
Test->>Runner : 执行失败
Runner->>Runner : 捕获失败信息
Runner->>Healer : 调用诊断
Healer->>AI : 发送分析请求
AI-->>Healer : 返回诊断结果
Healer->>FS : 生成修复建议
Healer->>FS : 写入修复代码
loop 最多3轮
Runner->>Runner : 重新执行测试
alt 修复成功
Runner->>Runner : 验证通过
Runner-->>Test : 测试通过
else 修复失败
Runner->>Runner : 记录历史
Runner->>Healer : 下一轮诊断
Healer->>AI : 发送分析请求
AI-->>Healer : 返回新诊断
Healer->>FS : 生成新修复
end
end
```

**图表来源**
- [src/runner/index.js:110-309](file://src/runner/index.js#L110-L309)

##### 修复历史管理

测试执行器维护了完整的修复历史，避免重复无效的修复尝试。

**章节来源**
- [src/runner/index.js:110-309](file://src/runner/index.js#L110-L309)

## 依赖关系分析

### 外部依赖

项目使用了多个关键的外部依赖库：

| 依赖库 | 版本 | 用途 |
|--------|------|------|
| playwright | ^1.60.0 | 浏览器自动化和测试框架 |
| tesseract.js | ^6.0.1 | OCR识别引擎 |
| dotenv | ^16.4.7 | 环境变量管理 |
| fast-xml-parser | ^5.9.3 | XML解析 |
| xlsx | ^0.18.5 | Excel文件处理 |

### 内部模块依赖

```mermaid
graph LR
subgraph "外部依赖"
Playwright[playwright]
Tesseract[tesseract.js]
Dotenv[dotenv]
end
subgraph "内部模块"
TestHealer[test-healer.js]
OllamaClient[ollama/client.js]
Captcha[captcha.js]
Runner[runner/index.js]
Logger[utils/logger.js]
end
TestHealer --> OllamaClient
TestHealer --> Playwright
Captcha --> Tesseract
Captcha --> OllamaClient
Runner --> TestHealer
Runner --> Logger
Runner --> Playwright
OllamaClient --> Dotenv
```

**图表来源**
- [package.json:39-54](file://package.json#L39-L54)
- [src/agents/test-healer.js:12-15](file://src/agents/test-healer.js#L12-L15)

**章节来源**
- [package.json:1-56](file://package.json#L1-L56)

## 性能考虑

### AI模型性能优化

系统在AI模型使用方面采用了多项优化策略：

1. **模型选择优化**：根据任务类型选择合适的模型
2. **超时配置**：针对不同任务设置合理的超时时间
3. **缓存机制**：复用AI服务连接和模型加载

### 内存管理

测试执行器实现了智能的内存管理策略：

- **文件备份管理**：自动清理旧的备份文件
- **日志轮转**：防止日志文件过大
- **临时文件清理**：及时删除临时配置文件

### 并发控制

系统支持多浏览器并发执行，提高了测试效率：

- **并行测试**：支持完全并行执行
- **工作进程**：根据CI环境自动调整工作进程数
- **重试策略**：智能的重试机制减少失败率

## 故障排除指南

### 常见问题及解决方案

#### AI服务不可用

**问题症状**：
- AI诊断功能降级为手动模式
- 无法生成修复建议

**解决方案**：
1. 检查Ollama服务是否启动
2. 验证AI模型是否正确拉取
3. 确认网络连接正常

#### 验证码识别失败

**问题症状**：
- 验证码识别准确率低
- OCR识别结果为空

**解决方案**：
1. 确保验证码图片清晰可见
2. 检查图像预处理效果
3. 调整识别参数

#### 浏览器兼容性问题

**问题症状**：
- 某些浏览器测试失败
- 元素定位不一致

**解决方案**：
1. 检查浏览器版本兼容性
2. 验证设备配置
3. 调整等待策略

**章节来源**
- [src/runner/index.js:313-324](file://src/runner/index.js#L313-L324)
- [src/recorder/captcha.js:63-88](file://src/recorder/captcha.js#L63-L88)

### 调试技巧

#### 日志分析

系统提供了详细的日志记录功能，便于问题诊断：

1. **AI交互日志**：记录完整的prompt和response
2. **错误追踪**：详细记录错误发生的位置和原因
3. **性能监控**：跟踪各个组件的执行时间和资源使用

#### 诊断工具

测试执行器提供了多种诊断工具：

- **元素选择器分析**：帮助识别最佳的定位器
- **页面结构可视化**：展示ARIA结构和元素层次
- **网络请求监控**：跟踪页面加载和API调用

**章节来源**
- [src/utils/logger.js:75-97](file://src/utils/logger.js#L75-L97)

## 结论

AI测试自愈器通过智能化的技术手段，显著提升了测试自动化的可靠性和效率。其核心优势包括：

1. **智能诊断能力**：能够准确识别测试失败的根本原因
2. **自动修复机制**：实现从诊断到修复的完整自动化流程
3. **多模态AI支持**：支持本地和云端AI模型
4. **全面的兼容性**：支持多种浏览器和复杂的业务场景
5. **强大的扩展性**：模块化设计便于功能扩展和定制

该系统特别适合大型项目的测试自动化，能够有效减少测试维护成本，提高测试稳定性。随着AI技术的不断发展，系统的智能化水平还将持续提升。

## 附录

### 配置选项详解

#### 环境变量配置

| 变量名 | 默认值 | 说明 |
|--------|--------|------|
| BASE_URL | http://172.16.21.242:8080/caic/#/caic-web/login | 应用基础URL |
| AUTH_STORAGE_PATH | ./auth.json | 认证状态文件路径 |
| OLLAMA_HOST | http://localhost:11434 | Ollama服务地址 |
| OLLAMA_MODEL | qwen2.5-coder:32b | 默认AI模型 |
| CLOUD_AI_ENABLED | false | 是否启用云端AI |
| DEEPSEEK_API_KEY | 空 | DeepSeek API密钥 |
| LOG_LEVEL | DEBUG | 日志级别 |

**章节来源**
- [playwright.config.ts:37-51](file://playwright.config.ts#L37-L51)
- [src/ollama/client.js:16-28](file://src/ollama/client.js#L16-L28)

### 使用示例

#### 基本使用流程

1. **安装依赖**：`npm install`
2. **启动Ollama**：确保本地AI服务可用
3. **运行测试**：`npm test`
4. **查看报告**：`npm run report`

#### 高级配置

```bash
# 设置云端AI
export CLOUD_AI_ENABLED=true
export DEEPSEEK_API_KEY=your_api_key

# 设置日志级别
export LOG_LEVEL=WARN

# 设置浏览器参数
export BASE_URL=http://localhost:8080
```

**章节来源**
- [package.json:6-28](file://package.json#L6-L28)
- [playwright.config.ts:5-6](file://playwright.config.ts#L5-L6)