# 录屏录制API

<cite>
**本文档引用的文件**
- [src/runner/index.js](file://src/runner/index.js)
- [playwright.config.ts](file://playwright.config.ts)
- [src/recorder/smart-recorder.js](file://src/recorder/smart-recorder.js)
- [src/recorder/smart-recorder-inject.js](file://src/recorder/smart-recorder-inject.js)
- [scripts/record-from-spec.js](file://scripts/record-from-spec.js)
- [package.json](file://package.json)
- [README.md](file://README.md)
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
本文档详细介绍录屏录制API的实现，特别是recordScreencast()方法的技术实现。该API基于Playwright 1.59+的screencast功能，提供完整的录屏录制解决方案，包括URL输入验证、输出路径配置、视频文件生成、screencast API使用等核心功能。

录屏录制API支持多种录制模式：
- 手动操作录制：用户在浏览器中执行操作，所有操作被实时录制
- 标注显示：操作名称、元素高亮闪烁等可视化标注
- 章节标记：支持自定义章节标记和描述
- 视频转换：自动检测并转换为MP4格式

## 项目结构
该项目采用模块化架构，录屏功能主要集中在以下模块中：

```mermaid
graph TB
subgraph "录屏功能模块"
Runner[测试执行器<br/>src/runner/index.js]
Config[Playwright配置<br/>playwright.config.ts]
Recorder[智能录制器<br/>src/recorder/smart-recorder.js]
Inject[注入脚本<br/>src/recorder/smart-recorder-inject.js]
SpecRecorder[规格文件录制<br/>scripts/record-from-spec.js]
end
subgraph "外部依赖"
Playwright[Playwright 1.60+]
FFmpeg[FFmpeg]
NodeFS[Node.js FS]
end
Runner --> Playwright
Runner --> FFmpeg
Runner --> NodeFS
Recorder --> Playwright
Recorder --> NodeFS
Inject --> Playwright
SpecRecorder --> Playwright
SpecRecorder --> NodeFS
```

**图表来源**
- [src/runner/index.js:530-645](file://src/runner/index.js#L530-L645)
- [playwright.config.ts:1-90](file://playwright.config.ts#L1-L90)

**章节来源**
- [src/runner/index.js:530-645](file://src/runner/index.js#L530-L645)
- [playwright.config.ts:1-90](file://playwright.config.ts#L1-L90)

## 核心组件
录屏录制API的核心组件包括：

### recordScreencast()方法
这是录屏功能的主要入口方法，负责：
- 启动Chromium浏览器实例
- 配置浏览器上下文和页面
- 初始化screencast录制
- 处理用户交互和录制停止
- 管理视频文件转换

### Playwright配置
全局配置支持：
- 全量采集（截图/视频/Trace）
- 认证状态复用
- 多浏览器项目配置
- 视口尺寸和超时设置

### 智能录制器
提供高级录制功能：
- 框架检测和适配
- 事件拦截和录制
- 选择器生成和优化
- 跨页面持久化录制

**章节来源**
- [src/runner/index.js:530-645](file://src/runner/index.js#L530-L645)
- [playwright.config.ts:37-63](file://playwright.config.ts#L37-L63)

## 架构概览
录屏录制API采用分层架构设计，确保功能模块的清晰分离和可维护性：

```mermaid
sequenceDiagram
participant User as 用户
participant Runner as 测试执行器
participant Browser as Chromium浏览器
participant Screencast as Screencast API
participant FS as 文件系统
participant FFmpeg as FFmpeg转换器
User->>Runner : 调用recordScreencast()
Runner->>Browser : 启动浏览器实例
Runner->>Browser : 配置上下文和页面
Runner->>Screencast : 启动screencast录制
Runner->>Screencast : 显示操作标注
Runner->>Screencast : 设置章节标记
loop 用户操作
User->>Browser : 执行页面操作
Browser->>Screencast : 传输操作数据
Screencast->>FS : 写入视频文件
end
User->>Runner : 停止录制
Runner->>Screencast : 停止录制
Runner->>FS : 检查视频文件
alt 需要转换
Runner->>FFmpeg : 转换为MP4
FFmpeg->>FS : 生成MP4文件
end
Runner-->>User : 返回录制结果
```

**图表来源**
- [src/runner/index.js:530-645](file://src/runner/index.js#L530-L645)

## 详细组件分析

### recordScreencast()方法实现
recordScreencast()方法是录屏功能的核心实现，具有以下关键特性：

#### URL输入验证
- 支持HTTPS和HTTP协议
- 自动检测URL格式有效性
- 提供默认URL配置选项
- 支持环境变量配置

#### 输出路径配置
- 自动创建输出目录
- 支持相对和绝对路径
- 文件命名规则：page@{timestamp}.webm
- 视频文件大小配置：1920x1080像素

#### 视频文件生成
- 使用recordVideo选项自动录制
- 支持screencast API手动录制
- 多种录制模式可选
- 文件完整性检查

#### screencast API使用
- 启动录制：page.screencast.start()
- 操作标注：showActions()配置
- 章节标记：showChapter()方法
- 浮层显示：showOverlay()方法
- 停止录制：page.screencast.stop()

```mermaid
flowchart TD
Start([开始录制]) --> ValidateURL["验证URL输入<br/>支持HTTPS/HTTP"]
ValidateURL --> CreateOutput["创建输出目录<br/>自动路径配置"]
CreateOutput --> LaunchBrowser["启动Chromium浏览器<br/>headless=false"]
LaunchBrowser --> ConfigureContext["配置浏览器上下文<br/>视口1920x1080"]
ConfigureContext --> StartScreencast["启动screencast录制<br/>page.screencast.start()"]
StartScreencast --> ShowActions["显示操作标注<br/>右上角位置"]
ShowActions --> ShowChapter["设置章节标记<br/>开始测试章节"]
ShowChapter --> NavigatePage["导航到目标页面<br/>page.goto()"]
NavigatePage --> ShowOverlay["显示加载提示<br/>2秒显示"]
ShowOverlay --> WaitUser["等待用户操作<br/>Enter键或浏览器关闭"]
WaitUser --> StopRecording["停止录制<br/>page.screencast.stop()"]
StopRecording --> CheckFile["检查视频文件<br/>自动检测路径"]
CheckFile --> ConvertMP4{"需要转换MP4？"}
ConvertMP4 --> |是| FFmpegConvert["FFmpeg转换<br/>webm -> mp4"]
ConvertMP4 --> |否| Complete([完成])
FFmpegConvert --> Complete
```

**图表来源**
- [src/runner/index.js:530-645](file://src/runner/index.js#L530-L645)

**章节来源**
- [src/runner/index.js:530-645](file://src/runner/index.js#L530-L645)

### 智能录制器技术实现
智能录制器提供高级录制功能，支持多种UI框架：

#### 框架检测
- EasyUI框架检测
- Ant Design Vue检测
- Element UI检测
- IVIEW框架检测

#### 事件拦截机制
- 点击事件拦截
- 输入事件处理
- 导航事件跟踪
- SPA路由拦截

#### 选择器生成策略
- EasyUI专用策略
- gap-前缀Ant Design Vue策略
- 文本匹配策略
- 角色匹配策略
- 占位符匹配策略
- 标题匹配策略
- 标签匹配策略
- 表单标签策略
- ID匹配策略
- CSS路径策略

**章节来源**
- [src/recorder/smart-recorder.js:21-100](file://src/recorder/smart-recorder.js#L21-L100)
- [src/recorder/smart-recorder-inject.js:12-20](file://src/recorder/smart-recorder-inject.js#L12-L20)

### Playwright配置集成
全局Playwright配置为录屏功能提供基础支持：

#### 全量采集配置
- screenshot: 'on' - 开启截图功能
- video: 'on' - 开启视频录制
- trace: 'on' - 开启Trace记录

#### 认证状态配置
- storageState: './auth.json' - 认证文件路径
- ignoreHTTPSErrors: true - 忽略HTTPS错误

#### 浏览器启动配置
- headless: true - 默认无头模式
- viewport: { width: 1920, height: 1080 } - 视口尺寸
- actionTimeout: 30000 - 操作超时时间
- navigationTimeout: 30000 - 导航超时时间

**章节来源**
- [playwright.config.ts:37-63](file://playwright.config.ts#L37-L63)

### 视频转换工具
录屏文件管理包含完整的转换工具：

#### FFmpeg集成
- 自动检测FFmpeg可用性
- 支持webm到mp4格式转换
- 转换进度显示
- 错误处理和回退机制

#### 文件管理
- 自动检测录制文件
- 支持多种文件格式
- 文件命名规范
- 目录结构管理

**章节来源**
- [src/runner/index.js:615-633](file://src/runner/index.js#L615-L633)

## 依赖关系分析

```mermaid
graph LR
subgraph "核心依赖"
Playwright[Playwright 1.60+]
NodeFS[Node.js FS模块]
ChildProcess[Child Process]
end
subgraph "录屏功能"
RecordScreencast[recordScreencast方法]
ScreencastAPI[screencast API]
VideoConfig[视频配置]
end
subgraph "转换工具"
FFmpeg[FFmpeg]
FileManagement[文件管理]
end
subgraph "配置系统"
PlaywrightConfig[Playwright配置]
EnvConfig[环境配置]
end
RecordScreencast --> ScreencastAPI
RecordScreencast --> VideoConfig
RecordScreencast --> NodeFS
RecordScreencast --> ChildProcess
ScreencastAPI --> Playwright
VideoConfig --> Playwright
FFmpeg --> FileManagement
PlaywrightConfig --> Playwright
EnvConfig --> Playwright
```

**图表来源**
- [src/runner/index.js:530-645](file://src/runner/index.js#L530-L645)
- [package.json:39-46](file://package.json#L39-L46)

**章节来源**
- [package.json:39-46](file://package.json#L39-L46)
- [src/runner/index.js:530-645](file://src/runner/index.js#L530-L645)

## 性能考虑
录屏录制API在性能方面进行了多项优化：

### 内存管理
- 自动清理录制缓冲区
- 及时释放浏览器资源
- 监控内存使用情况

### 磁盘空间管理
- 自动清理临时文件
- 合理的文件命名策略
- 目录结构优化

### 网络性能
- FFmpeg转换异步执行
- 文件I/O操作优化
- 缓冲区管理

### 并发处理
- 多浏览器实例支持
- 并行录制任务
- 资源竞争避免

## 故障排除指南

### 常见问题及解决方案

#### FFmpeg转换失败
**问题描述**：FFmpeg转换过程中出现错误
**解决方案**：
- 确认FFmpeg已正确安装
- 检查文件路径权限
- 验证输入文件完整性

#### 录制文件未保存
**问题描述**：浏览器提前关闭导致录制文件丢失
**解决方案**：
- 检查浏览器连接状态
- 验证recordVideo配置
- 查看自动保存的webm文件

#### URL验证失败
**问题描述**：URL格式不正确或无法访问
**解决方案**：
- 检查URL协议（http/https）
- 验证网络连接
- 确认目标服务器可达

#### 内存不足
**问题描述**：长时间录制导致内存占用过高
**解决方案**：
- 调整录制参数
- 增加系统内存
- 优化录制配置

**章节来源**
- [src/runner/index.js:635-644](file://src/runner/index.js#L635-L644)

## 结论
录屏录制API提供了完整的录屏解决方案，具有以下优势：

### 技术特点
- 基于Playwright 1.59+的screencast API
- 支持多种录制模式和配置选项
- 完整的视频转换工具链
- 智能的文件管理和错误处理

### 功能特性
- 实时操作标注和高亮显示
- 章节标记和自定义浮层
- 多格式视频输出支持
- 自动化的文件转换流程

### 应用价值
- 提高测试可解释性
- 便于问题诊断和分析
- 支持教学和演示场景
- 降低测试维护成本

该API为WebUI自动化测试提供了强大的可视化支持，是现代测试流程中不可或缺的重要工具。

## 附录

### 使用流程指南

#### 手动操作录制流程
1. 启动测试执行器
2. 选择"录制测试操作视频"
3. 输入目标URL
4. 在浏览器中执行操作
5. 按Enter键停止录制
6. 选择是否转换为MP4格式

#### 标注显示配置
- 操作标注位置：右上角
- 标注字体大小：20px
- 高亮闪烁效果：被点击元素
- 浮层显示：页面加载提示

#### 视频转换配置
- 输入格式：webm
- 输出格式：mp4
- 转换工具：FFmpeg
- 转换参数：高质量编码

**章节来源**
- [README.md:442-456](file://README.md#L442-L456)
- [src/runner/index.js:544-558](file://src/runner/index.js#L544-L558)