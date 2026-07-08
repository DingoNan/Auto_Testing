# 验证码识别API

<cite>
**本文档引用的文件**
- [captcha.js](file://src/recorder/captcha.js)
- [client.js](file://src/ollama/client.js)
- [index.js](file://src/recorder/index.js)
- [record-from-spec.js](file://scripts/record-from-spec.js)
- [package.json](file://package.json)
- [default.json](file://config/default.json)
- [capture-auth.js](file://src/utils/capture-auth.js)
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

验证码识别API是本自动化测试工具套件中的核心功能模块，专门用于识别网页中的验证码图片并提取其中的文字内容。该API集成了两种识别方案：基于本地Ollama服务的视觉模型识别和基于Tesseract.js的传统OCR识别，实现了智能降级机制以确保识别成功率。

该模块支持多种验证码类型，包括数字验证码、字母验证码、混合验证码等，并提供了完整的错误处理和重试机制。通过与录制器系统的深度集成，验证码识别能够在自动化测试流程中无缝工作，为复杂的WebUI测试场景提供可靠的身份验证支持。

## 项目结构

验证码识别功能主要分布在以下文件中：

```mermaid
graph TB
subgraph "验证码识别模块"
A[captcha.js<br/>核心识别逻辑]
B[client.js<br/>AI客户端封装]
end
subgraph "录制器系统"
C[index.js<br/>主录制器]
D[record-from-spec.js<br/>规格文件录制]
end
subgraph "配置系统"
E[default.json<br/>默认配置]
F[package.json<br/>依赖配置]
end
subgraph "工具模块"
G[capture-auth.js<br/>登录态捕获]
end
A --> B
C --> A
D --> A
E --> B
F --> A
G --> C
```

**图表来源**
- [captcha.js:1-109](file://src/recorder/captcha.js#L1-L109)
- [client.js:1-533](file://src/ollama/client.js#L1-L533)
- [index.js:1-1316](file://src/recorder/index.js#L1-L1316)

**章节来源**
- [captcha.js:1-109](file://src/recorder/captcha.js#L1-L109)
- [client.js:1-533](file://src/ollama/client.js#L1-L533)
- [index.js:1-1316](file://src/recorder/index.js#L1-L1316)

## 核心组件

### CaptchaRecognizer类

CaptchaRecognizer是验证码识别的核心类，提供了完整的识别功能：

- **智能识别算法**：优先使用Ollama Vision模型，失败时自动降级到Tesseract.js
- **多格式支持**：支持数字、字母、混合字符的验证码识别
- **错误处理机制**：完善的异常捕获和降级策略
- **页面集成能力**：可以直接从Playwright页面元素截图并识别

### OllamaClient类

OllamaClient作为AI服务客户端，提供了统一的接口访问：

- **双模式支持**：本地Ollama服务和云端DeepSeek API
- **健康检查**：完整的服务可用性检测机制
- **配置灵活**：支持多种环境变量配置
- **超时控制**：可配置的请求超时时间

**章节来源**
- [captcha.js:12-106](file://src/recorder/captcha.js#L12-L106)
- [client.js:15-533](file://src/ollama/client.js#L15-L533)

## 架构概览

验证码识别系统采用分层架构设计，实现了高内聚低耦合的模块化结构：

```mermaid
sequenceDiagram
participant Test as 测试脚本
participant Recorder as 录制器
participant Captcha as 验证码识别器
participant Ollama as Ollama服务
participant Tesseract as Tesseract引擎
participant FS as 文件系统
Test->>Recorder : 触发登录流程
Recorder->>Captcha : recognizeFromPage()
Captcha->>FS : 截取验证码图片
Captcha->>Ollama : vision()识别
Ollama-->>Captcha : 返回识别结果
Captcha->>Captcha : 清理和验证结果
alt 识别成功
Captcha-->>Recorder : 返回验证码文本
Recorder->>Test : 继续登录流程
else 识别失败
Captcha->>Tesseract : recognizeWithTesseract()
Tesseract-->>Captcha : 返回识别结果
Captcha->>Captcha : 清理和验证结果
alt 降级识别成功
Captcha-->>Recorder : 返回验证码文本
Recorder->>Test : 继续登录流程
else 两次识别都失败
Captcha-->>Recorder : 返回空字符串
Recorder->>Test : 降级处理
end
end
```

**图表来源**
- [captcha.js:63-105](file://src/recorder/captcha.js#L63-L105)
- [client.js:395-410](file://src/ollama/client.js#L395-L410)

## 详细组件分析

### 验证码识别流程

验证码识别采用了智能降级策略，确保在各种情况下都能获得最佳的识别效果：

```mermaid
flowchart TD
Start([开始识别]) --> CheckFile["检查图片文件是否存在"]
CheckFile --> FileExists{"文件存在?"}
FileExists --> |否| ThrowError["抛出文件不存在错误"]
FileExists --> |是| LogStart["记录识别开始"]
LogStart --> TryVision["尝试Ollama Vision识别"]
TryVision --> VisionSuccess{"识别成功?"}
VisionSuccess --> |是且长度>=2| ReturnVision["返回Ollama识别结果"]
VisionSuccess --> |否| LogFallback["记录降级信息"]
LogFallback --> TryTesseract["尝试Tesseract识别"]
TryTesseract --> TesseractSuccess{"识别成功?"}
TesseractSuccess --> |是且长度>=2| ReturnTesseract["返回Tesseract识别结果"]
TesseractSuccess --> |否| WarnFail["记录所有方式失败"]
WarnFail --> ReturnEmpty["返回空字符串"]
ReturnVision --> End([结束])
ReturnTesseract --> End
ReturnEmpty --> End
ThrowError --> End
```

**图表来源**
- [captcha.js:63-88](file://src/recorder/captcha.js#L63-L88)

### 支持的验证码类型

系统支持多种类型的验证码识别：

| 验证码类型 | 特征描述 | 识别效果 | 适用场景 |
|------------|----------|----------|----------|
| 数字验证码 | 纯数字字符(0-9) | 优秀 | 简单的数字输入框 |
| 字母验证码 | 纯字母字符(A-Z,a-z) | 优秀 | 英文环境下的验证码 |
| 混合验证码 | 数字+字母组合 | 良好 | 复杂的防爬虫验证码 |
| 混合大小写 | 大小写字母混合 | 良好 | 增强安全性的验证码 |
| 特殊字符 | 包含符号和数字 | 一般 | 复杂的图形验证码 |

### 配置参数详解

验证码识别API提供了丰富的配置选项：

#### 环境变量配置

| 配置项 | 默认值 | 描述 | 用途 |
|--------|--------|------|------|
| OLLAMA_HOST | http://localhost:11434 | Ollama服务地址 | 本地AI服务配置 |
| OLLAMA_MODEL | qwen2.5-coder:32b | 默认文本模型 | 通用AI任务 |
| OLLAMA_VISION_MODEL | llama3.2-vision:latest | 视觉识别模型 | 验证码识别专用 |
| CLOUD_AI_ENABLED | false | 云端AI开关 | 选择AI服务模式 |
| DEEPSEEK_API_KEY | 无 | DeepSeek API密钥 | 云端服务认证 |
| DEEPSEEK_MODEL | deepseek-v4-flash | 云端文本模型 | 云端AI任务 |
| DEEPSEEK_VISION_MODEL | deepseek-v4-pro | 云端视觉模型 | 云端验证码识别 |

#### 性能优化选项

| 选项 | 默认值 | 描述 | 性能影响 |
|------|--------|------|----------|
| timeout | 120000ms | 请求超时时间 | 影响识别等待时间 |
| temperature | 0.2 | AI生成随机性 | 影响识别准确性 |
| maxTokens | 4096 | 最大输出长度 | 影响识别精度 |
| enableDenoise | true | 去噪功能 | 提升脚本质量 |

**章节来源**
- [client.js:16-29](file://src/ollama/client.js#L16-L29)
- [default.json:20-24](file://config/default.json#L20-L24)
- [package.json:39-46](file://package.json#L39-L46)

### 与录制器的集成方式

验证码识别与录制器系统实现了深度集成，主要体现在以下几个方面：

#### 自动化登录流程集成

```mermaid
sequenceDiagram
participant User as 用户
participant Recorder as 录制器
participant LoginAdapter as 登录适配器
participant Captcha as 验证码识别器
participant Page as 页面对象
User->>Recorder : 开始录制
Recorder->>LoginAdapter : 检测登录页面
LoginAdapter->>Page : 自动填充已知信息
Page->>LoginAdapter : 显示验证码输入框
LoginAdapter->>Captcha : 触发验证码识别
Captcha->>Page : 截取验证码图片
Captcha->>Captcha : 执行识别算法
Captcha-->>LoginAdapter : 返回识别结果
LoginAdapter->>Page : 自动填写验证码
Page->>LoginAdapter : 完成登录流程
LoginAdapter-->>Recorder : 登录成功
Recorder->>User : 继续录制其他操作
```

**图表来源**
- [record-from-spec.js:253-269](file://scripts/record-from-spec.js#L253-L269)
- [captcha.js:97-105](file://src/recorder/captcha.js#L97-L105)

#### 回调机制设计

验证码识别API提供了灵活的回调机制：

- **识别完成回调**：识别成功后的后续处理
- **降级回调**：从Ollama降级到Tesseract时的通知
- **错误回调**：识别失败时的错误处理
- **进度回调**：识别过程中的状态更新

### 错误处理与重试机制

系统实现了多层次的错误处理和重试机制：

```mermaid
flowchart TD
Request[识别请求] --> CheckCache["检查缓存"]
CheckCache --> CacheHit{"缓存命中?"}
CacheHit --> |是| ReturnCache["返回缓存结果"]
CacheHit --> |否| TryPrimary["尝试主识别方案"]
TryPrimary --> PrimarySuccess{"主方案成功?"}
PrimarySuccess --> |是| ValidateResult["验证识别结果"]
ValidateResult --> ResultValid{"结果有效?"}
ResultValid --> |是| ReturnResult["返回识别结果"]
ResultValid --> |否| LogInvalid["记录无效结果"]
LogInvalid --> TryFallback["尝试备用方案"]
PrimarySuccess --> |否| LogPrimaryFail["记录主方案失败"]
LogPrimaryFail --> TryFallback
TryFallback --> FallbackSuccess{"备用方案成功?"}
FallbackSuccess --> |是| ValidateResult2["验证备用结果"]
ValidateResult2 --> ReturnResult
FallbackSuccess --> |否| LogFallbackFail["记录备用方案失败"]
LogFallbackFail --> ReturnError["返回错误"]
ReturnCache --> End([结束])
ReturnResult --> End
ReturnError --> End
```

**图表来源**
- [captcha.js:63-88](file://src/recorder/captcha.js#L63-L88)

## 依赖关系分析

验证码识别系统与其他模块的依赖关系如下：

```mermaid
graph TB
subgraph "核心依赖"
A[CaptchaRecognizer<br/>src/recorder/captcha.js]
B[OllamaClient<br/>src/ollama/client.js]
C[Tesseract.js<br/>第三方库]
end
subgraph "录制器集成"
D[Recorder Main<br/>src/recorder/index.js]
E[Record From Spec<br/>scripts/record-from-spec.js]
end
subgraph "配置系统"
F[Default Config<br/>config/default.json]
G[Package Dependencies<br/>package.json]
end
subgraph "工具模块"
H[Auth Capture<br/>src/utils/capture-auth.js]
end
A --> B
A --> C
D --> A
E --> A
B --> F
A --> G
H --> D
```

**图表来源**
- [captcha.js:7-10](file://src/recorder/captcha.js#L7-L10)
- [client.js:9-11](file://src/ollama/client.js#L9-L11)
- [index.js:11-15](file://src/recorder/index.js#L11-L15)

**章节来源**
- [captcha.js:7-10](file://src/recorder/captcha.js#L7-L10)
- [client.js:9-11](file://src/ollama/client.js#L9-L11)
- [index.js:11-15](file://src/recorder/index.js#L11-L15)

## 性能考虑

### 识别性能优化

验证码识别系统在性能方面采取了多项优化措施：

- **智能缓存机制**：避免重复识别相同的验证码图片
- **并发处理**：支持多个识别任务的并发执行
- **内存管理**：及时释放图片处理过程中的临时内存
- **网络优化**：合理设置超时时间和重试策略

### 资源消耗控制

系统提供了资源消耗的监控和控制机制：

- **CPU使用率监控**：防止过度占用系统资源
- **内存使用限制**：避免内存泄漏和溢出
- **磁盘空间管理**：定期清理临时文件和缓存
- **网络带宽控制**：云端模式下的流量控制

## 故障排除指南

### 常见问题及解决方案

#### Ollama服务不可用

**问题症状**：识别过程中出现连接错误或超时

**解决方案**：
1. 检查Ollama服务是否正常运行
2. 验证网络连接和防火墙设置
3. 确认模型文件已正确下载
4. 调整超时参数设置

#### Tesseract识别失败

**问题症状**：备用识别方案无法正常工作

**解决方案**：
1. 检查图片质量和清晰度
2. 验证Tesseract.js安装完整性
3. 确认图片格式支持性
4. 调整识别参数和预处理设置

#### 验证码格式不兼容

**问题症状**：识别结果为空或不准确

**解决方案**：
1. 检查验证码图片的清晰度和对比度
2. 验证验证码的字符集和格式
3. 调整识别算法的预处理步骤
4. 考虑自定义训练模型

**章节来源**
- [captcha.js:35-38](file://src/recorder/captcha.js#L35-L38)
- [captcha.js:52-55](file://src/recorder/captcha.js#L52-L55)

## 结论

验证码识别API作为自动化测试工具套件的核心功能，成功实现了以下目标：

1. **高可靠性**：通过智能降级机制确保识别成功率
2. **易集成性**：与录制器系统无缝集成，支持自动化流程
3. **灵活性**：支持多种验证码类型和识别方案
4. **可扩展性**：提供配置选项和自定义扩展接口

该API为复杂的WebUI测试场景提供了可靠的验证码识别解决方案，显著提升了自动化测试的效率和稳定性。通过持续的优化和改进，验证码识别功能将继续为用户提供更好的使用体验。

## 附录

### 使用示例

#### 基本识别使用

```javascript
const captcha = new CaptchaRecognizer();
const result = await captcha.recognize('captcha.png');
console.log('识别结果:', result);
```

#### 页面元素识别

```javascript
const result = await captcha.recognizeFromPage(page, '.captcha-image');
await page.getByPlaceholder('验证码').fill(result);
```

### 配置建议

- **生产环境**：建议启用Ollama本地模式以获得最佳性能
- **开发环境**：可考虑使用云端模式便于快速部署
- **性能优化**：根据验证码复杂度调整识别参数
- **监控设置**：建立识别成功率和性能指标监控