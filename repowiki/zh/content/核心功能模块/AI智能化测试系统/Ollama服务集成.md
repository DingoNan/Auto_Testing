# Ollama服务集成

<cite>
**本文引用的文件**
- [client.js](file://src/ollama/client.js)
- [logger.js](file://src/utils/logger.js)
- [index.js](file://src/recorder/index.js)
- [test-generator.js](file://src/agents/test-generator.js)
- [default.json](file://config/default.json)
- [package.json](file://package.json)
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
本文件面向Ollama服务集成，围绕OllamaClient的实现架构与通信机制进行深入说明，涵盖AI服务初始化配置、模型选择策略、请求参数优化；解释本地AI服务的优势与限制（性能、资源占用、离线可用性）；提供服务连接管理、错误处理与重试策略、超时配置；并给出部署指南、性能调优建议与故障排除方法，以及在开发、测试、生产环境的最佳实践。

## 项目结构
该项目采用“功能分层 + 模块化”的组织方式：
- 顶层配置：通过配置文件与环境变量统一管理AI相关参数（温度、最大Token、超时等）
- AI客户端：OllamaClient封装本地Ollama与云端DeepSeek两种模式的统一调用接口
- 工具模块：Logger提供结构化日志与AI交互日志能力
- 应用集成：多个Agent与录制器模块通过OllamaClient完成AI驱动的自动化任务

```mermaid
graph TB
subgraph "应用层"
AG["TestGeneratorAgent<br/>测试生成Agent"]
RC["Recorder Index<br/>录制器入口"]
end
subgraph "AI服务层"
OC["OllamaClient<br/>统一AI客户端"]
L["Logger<br/>日志模块"]
end
subgraph "配置层"
CFG["config/default.json<br/>默认配置"]
ENV[".env<br/>环境变量"]
end
subgraph "外部服务"
OL["Ollama 本地服务<br/>http://localhost:11434"]
DS["DeepSeek 云端API<br/>OpenAI兼容"]
end
AG --> OC
RC --> OC
OC --> L
OC --> OL
OC --> DS
CFG --> OC
ENV --> OC
```

图示来源
- [client.js:15-29](file://src/ollama/client.js#L15-L29)
- [logger.js:11-21](file://src/utils/logger.js#L11-L21)
- [default.json:20-24](file://config/default.json#L20-L24)

章节来源
- [client.js:15-29](file://src/ollama/client.js#L15-L29)
- [logger.js:11-21](file://src/utils/logger.js#L11-L21)
- [default.json:20-24](file://config/default.json#L20-L24)

## 核心组件
- OllamaClient：统一的AI服务客户端，支持本地Ollama与云端DeepSeek两种模式，提供健康检查、模型列表查询、文本生成、视觉识别、流式生成等能力
- Logger：提供结构化日志与AI交互日志，支持日志轮转与级别控制
- 配置系统：通过config/default.json与环境变量（.env）统一管理AI参数（温度、最大Token、超时）

章节来源
- [client.js:15-29](file://src/ollama/client.js#L15-L29)
- [logger.js:75-97](file://src/utils/logger.js#L75-L97)
- [default.json:20-24](file://config/default.json#L20-L24)

## 架构总览
OllamaClient以“模式切换 + 统一接口”为核心设计思想：
- 模式切换：通过环境变量决定使用本地Ollama还是云端DeepSeek
- 统一接口：对外暴露generate、vision、generateStream、checkHealth、listModels等一致方法
- 连接管理：内置超时控制、错误处理与日志记录
- 参数优化：默认温度、最大Token、超时时间均在配置与构造函数中可定制

```mermaid
classDiagram
class OllamaClient {
+constructor(options)
+ping() Promise<bool>
+checkHealth() Promise<object>
+listModels() Promise<Array>
+generate(prompt, options) Promise<object>
+vision(imageBase64, prompt) Promise<object>
+generateStream(prompt, onChunk, options) Promise<object>
-_isCloudMode() bool
-_modeLabel() string
-_parseUrl() object
-_request(method, path, body, extraHeaders) Promise<any>
-_parseDeepSeekUrl() object
-_deepseekRequest(method, path, body) Promise<any>
-_deepseekChatCompletion(prompt, options, forceVisionModel) Promise<object>
-_deepseekVision(imageBase64, prompt) Promise<object>
}
class Logger {
+logAI(prompt, response, model) void
+debug(msg, extra) void
+info(msg, extra) void
+warn(msg, extra) void
+error(msg, extra) void
}
OllamaClient --> Logger : "使用"
```

图示来源
- [client.js:15-530](file://src/ollama/client.js#L15-L530)
- [logger.js:11-97](file://src/utils/logger.js#L11-L97)

## 详细组件分析

### OllamaClient实现与通信机制
- 初始化与配置
  - 本地Ollama：主机地址、默认模型、视觉模型、超时时间
  - 云端DeepSeek：开关、API Key、基础URL、模型与视觉模型
  - 通过构造函数参数、环境变量与默认值组合，形成灵活的配置链路
- 模式判断与标签
  - 通过环境变量判断当前模式，并提供模式标签用于日志与错误信息
- 本地Ollama通信
  - URL解析：自动补全协议与端口，区分http/https
  - 通用请求：统一处理超时、错误、JSON解析与非JSON回包
- 云端DeepSeek通信
  - URL解析：解析基础路径，拼接相对路径
  - 请求头：携带Authorization Bearer Token
  - OpenAI兼容响应：对choices结构进行解析
- 统一对外接口
  - ping：快速探测服务可用性
  - checkHealth：全面健康检查，返回可用性、模型存在性与消息
  - listModels：列出可用模型
  - generate：文本生成（非流式）
  - vision：视觉识别（图片+提示词）
  - generateStream：流式生成（适用于长文本）

```mermaid
sequenceDiagram
participant Caller as "调用方"
participant Client as "OllamaClient"
participant Local as "Ollama 本地服务"
participant Cloud as "DeepSeek 云端API"
Caller->>Client : generate(prompt, options)
alt 本地模式
Client->>Local : POST /api/generate
Local-->>Client : JSON响应或流式数据
Client-->>Caller : {response}
else 云端模式
Client->>Cloud : POST /chat/completions
Cloud-->>Client : OpenAI格式响应
Client-->>Caller : {response}
end
```

图示来源
- [client.js:362-388](file://src/ollama/client.js#L362-L388)
- [client.js:418-529](file://src/ollama/client.js#L418-L529)

章节来源
- [client.js:15-29](file://src/ollama/client.js#L15-L29)
- [client.js:31-43](file://src/ollama/client.js#L31-L43)
- [client.js:47-109](file://src/ollama/client.js#L47-L109)
- [client.js:116-174](file://src/ollama/client.js#L116-L174)
- [client.js:255-343](file://src/ollama/client.js#L255-L343)
- [client.js:357-410](file://src/ollama/client.js#L357-L410)
- [client.js:418-529](file://src/ollama/client.js#L418-L529)

### Logger日志与AI交互记录
- 结构化日志：支持DEBUG/INFO/WARN/ERROR级别，控制台输出与文件落盘
- AI交互日志：在DEBUG级别下记录prompt、response与模型信息，便于调试与审计
- 日志轮转：按大小自动轮转，避免日志文件过大

```mermaid
flowchart TD
Start(["开始"]) --> LevelCheck["检查日志级别"]
LevelCheck --> |低于阈值| Skip["跳过写入"]
LevelCheck --> |达到或高于| Rotate["检查文件大小并轮转"]
Rotate --> Write["追加写入日志文件"]
Write --> Console["控制台输出"]
Console --> End(["结束"])
Skip --> End
```

图示来源
- [logger.js:44-68](file://src/utils/logger.js#L44-L68)
- [logger.js:75-97](file://src/utils/logger.js#L75-L97)

章节来源
- [logger.js:11-21](file://src/utils/logger.js#L11-L21)
- [logger.js:75-97](file://src/utils/logger.js#L75-L97)

### 应用集成点与使用示例
- TestGeneratorAgent：在生成测试脚本时调用OllamaClient进行自然语言到代码的转换
- Recorder Index：在需求解析与用例生成过程中，使用OllamaClient并具备超时与备用模型重试策略
- JSON修复器：对AI返回的非标准JSON进行多级修复，提升鲁棒性

```mermaid
sequenceDiagram
participant RG as "Recorder Index"
participant OC as "OllamaClient"
participant AI as "AI服务"
RG->>OC : generate(userPrompt, {temperature, maxTokens, model})
OC->>AI : 发送请求本地或云端
AI-->>OC : 返回响应
OC-->>RG : {response}
RG->>RG : JSON修复与结果解析
```

图示来源
- [index.js:890-924](file://src/recorder/index.js#L890-L924)
- [index.js:998-1027](file://src/recorder/index.js#L998-L1027)

章节来源
- [test-generator.js:12-15](file://src/agents/test-generator.js#L12-L15)
- [test-generator.js:140-144](file://src/agents/test-generator.js#L140-L144)
- [index.js:890-924](file://src/recorder/index.js#L890-L924)
- [index.js:998-1027](file://src/recorder/index.js#L998-L1027)

## 依赖关系分析
- OllamaClient依赖Logger进行日志记录
- 应用层（Agent与Recorder）通过OllamaClient间接依赖外部AI服务
- 配置层通过config/default.json与环境变量影响OllamaClient行为
- 项目使用Playwright进行UI自动化，与AI服务协同工作

```mermaid
graph LR
PG["package.json<br/>依赖声明"] --> PW["@playwright/test"]
PG --> OT["其他工具依赖"]
CFG["config/default.json"] --> OC["OllamaClient"]
ENV[".env"] --> OC
AG["TestGeneratorAgent"] --> OC
RC["Recorder Index"] --> OC
OC --> L["Logger"]
OC --> OL["Ollama 本地服务"]
OC --> DS["DeepSeek 云端API"]
```

图示来源
- [package.json:39-46](file://package.json#L39-L46)
- [default.json:20-24](file://config/default.json#L20-L24)
- [client.js:15-29](file://src/ollama/client.js#L15-L29)

章节来源
- [package.json:39-46](file://package.json#L39-L46)
- [default.json:20-24](file://config/default.json#L20-L24)
- [client.js:15-29](file://src/ollama/client.js#L15-L29)

## 性能考量
- 模型选择策略
  - 默认模型与视觉模型分别针对文本与多模态场景
  - 在录制器中提供“主模型+备用模型”的双策略，主模型超时后自动降级备用模型
- 请求参数优化
  - 默认温度较低（适合确定性输出），最大Token较大（适合长文本）
  - 超时时间可按模型规模动态调整（如大模型增加至180秒）
- 连接与流式处理
  - 流式生成减少首字延迟，适合长文本
  - 统一的超时与错误处理保障稳定性
- 资源占用与离线可用性
  - 本地Ollama完全离线，资源占用取决于模型大小与硬件性能
  - 云端DeepSeek需网络与配额，响应速度受网络与API限速影响

章节来源
- [client.js:18-21](file://src/ollama/client.js#L18-L21)
- [client.js:24-28](file://src/ollama/client.js#L24-L28)
- [index.js:900-914](file://src/recorder/index.js#L900-L914)
- [default.json:20-24](file://config/default.json#L20-L24)

## 故障排除指南
- 健康检查与可用性
  - 使用ping与checkHealth快速判断服务状态与模型是否存在
  - 本地模式下若无模型，会提示先拉取模型
- 错误处理与超时
  - 统一的超时处理与错误回调，错误信息包含模式标签与具体原因
  - 云端模式对非JSON响应进行兜底提示
- 重试策略
  - 录制器在主模型超时后自动尝试备用模型，提升成功率
- 日志定位
  - 开启DEBUG级别可查看AI交互详情，便于问题排查

章节来源
- [client.js:255-343](file://src/ollama/client.js#L255-L343)
- [client.js:66-109](file://src/ollama/client.js#L66-L109)
- [client.js:129-174](file://src/ollama/client.js#L129-L174)
- [index.js:1022-1027](file://src/recorder/index.js#L1022-L1027)
- [logger.js:75-97](file://src/utils/logger.js#L75-L97)

## 结论
OllamaClient通过“模式切换 + 统一接口 + 结构化日志 + 健康检查”的设计，实现了对本地Ollama与云端DeepSeek的无缝集成。结合合理的模型选择策略、请求参数优化与重试机制，能够在不同环境下稳定地支撑AI驱动的自动化任务。建议在生产环境优先确保本地模型可用与网络连通性，同时通过配置与日志完善监控与排障能力。

## 附录

### 环境变量与配置要点
- 模式切换：CLOUD_AI_ENABLED=true启用云端DeepSeek，否则使用本地Ollama
- 本地Ollama：OLLAMA_HOST、OLLAMA_MODEL、OLLAMA_VISION_MODEL
- 云端DeepSeek：DEEPSEEK_API_KEY、DEEPSEEK_API_BASE、DEEPSEEK_MODEL、DEEPSEEK_VISION_MODEL
- 备用模型：OLLAMA_FALLBACK_MODEL（录制器中使用）
- 日志与AI参数：LOG_LEVEL、LOG_MAX_SIZE、AI相关参数由config/default.json与环境变量共同决定

章节来源
- [client.js:18-28](file://src/ollama/client.js#L18-L28)
- [index.js:904](file://src/recorder/index.js#L904)
- [default.json:15-24](file://config/default.json#L15-L24)

### 部署与最佳实践
- 开发环境
  - 本地Ollama：确保Ollama服务运行，先拉取默认模型
  - 云端模式：配置DEEPSEEK_API_KEY与DEEPSEEK_API_BASE
  - 日志级别：DEBUG便于问题定位
- 测试环境
  - 使用较小的温度与适中的最大Token，保证输出稳定
  - 配置合理的超时时间，避免测试阻塞
- 生产环境
  - 优先使用本地Ollama以降低对外部依赖的风险
  - 配置备用模型与重试策略，提高成功率
  - 通过日志轮转与集中化日志收集，保障可观测性

章节来源
- [client.js:255-343](file://src/ollama/client.js#L255-L343)
- [index.js:900-924](file://src/recorder/index.js#L900-L924)
- [default.json:15-24](file://config/default.json#L15-L24)