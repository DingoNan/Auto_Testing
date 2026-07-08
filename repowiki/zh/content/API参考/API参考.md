# API参考

<cite>
**本文引用的文件**
- [package.json](file://package.json)
- [playwright.config.ts](file://playwright.config.ts)
- [src/runner/index.js](file://src/runner/index.js)
- [src/recorder/index.js](file://src/recorder/index.js)
- [src/ollama/client.js](file://src/ollama/client.js)
- [src/pages/login-page.js](file://src/pages/login-page.js)
- [src/agents/test-generator.js](file://src/agents/test-generator.js)
- [src/agents/test-healer.js](file://src/agents/test-healer.js)
- [src/recorder/smart-recorder.js](file://src/recorder/smart-recorder.js)
- [src/recorder/captcha.js](file://src/recorder/captcha.js)
- [src/utils/locator-picker.js](file://src/utils/locator-picker.js)
- [src/utils/logger.js](file://src/utils/logger.js)
- [config/default.json](file://config/default.json)
- [auth.json](file://auth.json)
- [element-library.json](file://element-library.json)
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
本API参考面向Auto_Testing-v1.0项目，涵盖测试运行器、录制器、AI客户端、页面对象与工具模块的公共与内部API。文档提供每个API的用途、参数、返回值、调用顺序与依赖关系，并附带错误码对照与异常处理建议、版本兼容性与迁移要点、以及最佳实践。

## 项目结构
项目采用模块化设计，核心模块包括：
- 运行器：负责测试选择、批量执行、报告合并、录屏与AI诊断/修复
- 录制器：封装Playwright codegen与智能录制，支持框架Web与验证码识别
- AI客户端：统一Ollama与DeepSeek云服务的调用接口
- 页面对象：示例性的Page Object类（登录页）
- 工具模块：定位器选取、日志、验证码识别、文件导入等
- 配置：Playwright配置、默认配置、认证状态、元素库

```mermaid
graph TB
subgraph "运行器"
R["src/runner/index.js"]
end
subgraph "录制器"
REC["src/recorder/index.js"]
SR["src/recorder/smart-recorder.js"]
CAP["src/recorder/captcha.js"]
end
subgraph "AI与Agent"
OLL["src/ollama/client.js"]
TG["src/agents/test-generator.js"]
TH["src/agents/test-healer.js"]
end
subgraph "页面与工具"
LP["src/pages/login-page.js"]
LOC["src/utils/locator-picker.js"]
LOG["src/utils/logger.js"]
end
CFG["playwright.config.ts"]
DEF["config/default.json"]
AUTH["auth.json"]
EL["element-library.json"]
R --> CFG
R --> OLL
R --> LOG
R --> TG
R --> TH
REC --> SR
REC --> CAP
REC --> TG
REC --> LOC
REC --> OLL
TG --> OLL
TH --> OLL
LOC --> LP
LOC --> EL
R --> AUTH
DEF --> R
DEF --> REC
```

图表来源
- [src/runner/index.js:1-1418](file://src/runner/index.js#L1-L1418)
- [src/recorder/index.js:1-1316](file://src/recorder/index.js#L1-L1316)
- [src/ollama/client.js:1-533](file://src/ollama/client.js#L1-L533)
- [src/agents/test-generator.js:1-781](file://src/agents/test-generator.js#L1-L781)
- [src/agents/test-healer.js:1-329](file://src/agents/test-healer.js#L1-L329)
- [src/recorder/smart-recorder.js:1-361](file://src/recorder/smart-recorder.js#L1-L361)
- [src/recorder/captcha.js:1-109](file://src/recorder/captcha.js#L1-L109)
- [src/utils/locator-picker.js:1-837](file://src/utils/locator-picker.js#L1-L837)
- [src/utils/logger.js:1-101](file://src/utils/logger.js#L1-L101)
- [playwright.config.ts:1-90](file://playwright.config.ts#L1-L90)
- [config/default.json:1-46](file://config/default.json#L1-L46)
- [auth.json:1-45](file://auth.json#L1-L45)
- [element-library.json:1-55](file://element-library.json#L1-L55)

章节来源
- [package.json:1-56](file://package.json#L1-L56)
- [playwright.config.ts:1-90](file://playwright.config.ts#L1-L90)

## 核心组件
- 测试运行器API：批量执行、临时配置生成、分批执行、录屏、AI诊断与修复、报告合并
- 录制器API：标准录制、智能录制、脚本后处理、AI优化、从文件生成脚本
- AI客户端API：本地Ollama与云DeepSeek模式切换、健康检查、文本/视觉生成、流式生成
- 页面对象API：示例登录页Page Object类，封装定位器与业务方法
- 工具API：定位器选取与验证、元素库CRUD、Aria快照、日志记录

章节来源
- [src/runner/index.js:1-1418](file://src/runner/index.js#L1-L1418)
- [src/recorder/index.js:1-1316](file://src/recorder/index.js#L1-L1316)
- [src/ollama/client.js:1-533](file://src/ollama/client.js#L1-L533)
- [src/pages/login-page.js:1-101](file://src/pages/login-page.js#L1-L101)
- [src/utils/locator-picker.js:1-837](file://src/utils/locator-picker.js#L1-L837)

## 架构总览
系统围绕Playwright与Ollama/DeepSeek构建，运行器与录制器通过Agent与AI客户端协作，实现“录制-生成-回放-诊断-修复”的闭环。

```mermaid
sequenceDiagram
participant U as "用户"
participant RUN as "运行器(src/runner/index.js)"
participant PW as "Playwright"
participant AG as "AI Agent(测试生成/自愈)"
participant AI as "AI客户端(src/ollama/client.js)"
U->>RUN : 选择测试/浏览器/是否带界面
RUN->>PW : 批量执行测试(临时配置)
PW-->>RUN : 退出码/输出
alt 失败且启用AI诊断
RUN->>AG : 诊断失败(failureInfo)
AG->>AI : 文本/视觉生成
AI-->>AG : 诊断结果
AG-->>RUN : 根本原因/修复建议
RUN->>RUN : 自动修复/验证
end
RUN->>RUN : 合并blob报告为HTML
RUN-->>U : 输出报告/录屏
```

图表来源
- [src/runner/index.js:451-808](file://src/runner/index.js#L451-L808)
- [src/agents/test-healer.js:75-206](file://src/agents/test-healer.js#L75-L206)
- [src/agents/test-generator.js:69-157](file://src/agents/test-generator.js#L69-L157)
- [src/ollama/client.js:255-343](file://src/ollama/client.js#L255-L343)

## 详细组件分析

### 运行器API
- 主入口与交互
  - 函数：main()
  - 作用：启动运行器，交互式选择路径、浏览器、是否带界面、是否启用AI诊断；分批执行测试；合并报告；录屏
  - 参数：无
  - 返回：无
  - 依赖：getTestFiles、runTestBatch、createTempConfig、openReport、recordScreencast、checkAIService、analyzeFailure、autoRepairScript
  - 调用顺序：启动→检查AI→选择参数→分批执行→合并报告→录屏
  - 章节来源
    - [src/runner/index.js:649-763](file://src/runner/index.js#L649-L763)

- 分批执行
  - 函数：runTestBatch(files, baseDir, browser, isHeaded, logFilePath, batchInfo, runName, batchIndex)
  - 作用：生成临时配置并执行Playwright测试，收集输出与退出码
  - 参数：
    - files: string[] 测试文件名数组
    - baseDir: string 项目根目录
    - browser: string 浏览器名称
    - isHeaded: boolean 是否带界面
    - logFilePath: string 日志文件路径
    - batchInfo: object 批次信息（可选）
    - runName: string 会话运行名（可选）
    - batchIndex: number 批次索引（可选）
  - 返回：Promise<{ code: number, testOutput: string }>
  - 依赖：createTempConfig、spawn、npx playwright test
  - 章节来源
    - [src/runner/index.js:463-508](file://src/runner/index.js#L463-L508)

- 临时配置生成
  - 函数：createTempConfig(baseDir, selectedFiles, runName, batchIndex)
  - 作用：生成临时Playwright配置JS文件，规避Windows中文参数问题
  - 参数：同上
  - 返回：string 配置文件路径
  - 依赖：reporter配置、use配置、projects配置
  - 章节来源
    - [src/runner/index.js:380-449](file://src/runner/index.js#L380-L449)

- 测试文件扫描
  - 函数：getTestFiles(testsDir)
  - 作用：扫描tests目录，过滤.spec.ts/.spec.js，识别误存的PO类
  - 参数：testsDir: string
  - 返回：Array<{ id: number, name: string }>
  - 章节来源
    - [src/runner/index.js:43-70](file://src/runner/index.js#L43-L70)

- AI诊断与修复
  - 函数：analyzeFailure(failureInfo, logFilePath)
  - 作用：调用TestHealerAgent进行AI诊断
  - 参数：failureInfo对象（含testName、errorMessage、errorLocation、screenshotPath、errorContext）
  - 返回：Promise<诊断结果>
  - 章节来源
    - [src/runner/index.js:328-361](file://src/runner/index.js#L328-L361)

  - 函数：autoRepairScript(specFile, failureInfo, logFilePath, baseDir)
  - 作用：AI自动修复失败脚本，支持定位器优先替换与全量修复，验证修复并记录历史
  - 参数：同上
  - 返回：无
  - 章节来源
    - [src/runner/index.js:110-309](file://src/runner/index.js#L110-L309)

- 录屏录制
  - 函数：recordScreencast()
  - 作用：使用Playwright screencast API录制带标注的视频
  - 参数：无
  - 返回：无
  - 章节来源
    - [src/runner/index.js:516-645](file://src/runner/index.js#L516-L645)

- 报告与日志
  - 函数：openReport(baseDir)
  - 作用：打开Playwright原生HTML报告
  - 函数：logToFile(message, logFilePath, level)
  - 作用：写入日志文件
  - 章节来源
    - [src/runner/index.js:365-81](file://src/runner/index.js#L365-L81)

- AI服务检查
  - 函数：checkAIService()
  - 作用：检查Ollama/DeepSeek健康状态
  - 章节来源
    - [src/runner/index.js:313-324](file://src/runner/index.js#L313-L324)

```mermaid
flowchart TD
Start(["开始"]) --> CheckAI["检查AI服务可用性"]
CheckAI --> ChooseOps["交互选择: 路径/浏览器/界面/是否AI诊断"]
ChooseOps --> ScanTests["扫描测试文件"]
ScanTests --> BatchSplit["按批次拆分(<=5)"]
BatchSplit --> ExecBatch["逐批执行(runTestBatch)"]
ExecBatch --> MergeReport["合并blob报告为HTML"]
MergeReport --> End(["结束"])
```

图表来源
- [src/runner/index.js:649-763](file://src/runner/index.js#L649-L763)

章节来源
- [src/runner/index.js:1-1418](file://src/runner/index.js#L1-L1418)

### 录制器API
- 主入口与模式
  - 函数：recordScript()
  - 作用：交互式录制，支持标准模式与财政一体化平台智能模式
  - 参数：无
  - 返回：无
  - 章节来源
    - [src/recorder/index.js:47-72](file://src/recorder/index.js#L47-L72)

- 标准录制
  - 函数：recordWithCodegen(testUrl, scriptPath, useAuth, viewport)
  - 作用：使用Playwright codegen录制，HTTPS兼容
  - 参数：同上
  - 返回：无
  - 章节来源
    - [src/recorder/index.js:77-145](file://src/recorder/index.js#L77-L145)

- 智能录制（framework-web）
  - 函数：recordWithFrameworkWeb(testUrl, scriptPath, useAuth, viewport)
  - 作用：诊断框架、登录页检测、HAR Tracing、登录脚本生成、脚本优化
  - 参数：同上
  - 返回：无
  - 章节来源
    - [src/recorder/index.js:174-307](file://src/recorder/index.js#L174-L307)

- 脚本后处理
  - 函数：postProcessScript(scriptPath, options)
  - 作用：添加waitForURL、复用认证状态、去噪、AI优化
  - 参数：options.useAuth
  - 返回：无
  - 章节来源
    - [src/recorder/index.js:311-344](file://src/recorder/index.js#L311-L344)

- 去噪算法
  - 函数：denoiseScript(content)
  - 作用：移除重复点击，保留有效导航
  - 参数：content: string
  - 返回：string
  - 章节来源
    - [src/recorder/index.js:369-417](file://src/recorder/index.js#L369-L417)

- AI优化脚本
  - 函数：aiEnhanceScript(content, scriptPath)
  - 作用：调用Ollama优化脚本（禁改定位器/数据/交互方式）
  - 参数：同上
  - 返回：Promise<string>
  - 章节来源
    - [src/recorder/index.js:443-483](file://src/recorder/index.js#L443-L483)

- 从文件生成脚本
  - 函数：generateFromFile()
  - 作用：解析MD/XMind/XLSX并生成测试用例
  - 参数：无
  - 返回：无
  - 章节来源
    - [src/recorder/index.js:635-807](file://src/recorder/index.js#L635-L807)

- 从描述生成脚本
  - 函数：generateFromDescription(description)
  - 作用：AI生成测试脚本或PO类，支持配套测试脚本生成
  - 参数：description: string, testUrl: string, useAuth: boolean, outputType: 'test'|'po'
  - 返回：无
  - 章节来源
    - [src/recorder/index.js:511-633](file://src/recorder/index.js#L511-L633)

```mermaid
sequenceDiagram
participant U as "用户"
participant REC as "录制器(src/recorder/index.js)"
participant SR as "智能录制(src/recorder/smart-recorder.js)"
participant CAP as "验证码(src/recorder/captcha.js)"
participant TG as "测试生成Agent(src/agents/test-generator.js)"
participant OLL as "AI客户端(src/ollama/client.js)"
U->>REC : 选择录制模式
alt 标准模式
REC->>REC : codegen录制
else 智能模式
REC->>SR : start()
SR-->>REC : 捕获操作
REC->>REC : HAR Tracing/登录检测/脚本优化
end
REC->>CAP : 验证码识别(可选)
REC->>TG : AI优化/生成脚本(可选)
TG->>OLL : 文本/视觉生成
REC-->>U : 保存脚本
```

图表来源
- [src/recorder/index.js:47-307](file://src/recorder/index.js#L47-L307)
- [src/recorder/smart-recorder.js:43-239](file://src/recorder/smart-recorder.js#L43-L239)
- [src/recorder/captcha.js:63-105](file://src/recorder/captcha.js#L63-L105)
- [src/agents/test-generator.js:69-157](file://src/agents/test-generator.js#L69-L157)
- [src/ollama/client.js:362-410](file://src/ollama/client.js#L362-L410)

章节来源
- [src/recorder/index.js:1-1316](file://src/recorder/index.js#L1-L1316)
- [src/recorder/smart-recorder.js:1-361](file://src/recorder/smart-recorder.js#L1-L361)
- [src/recorder/captcha.js:1-109](file://src/recorder/captcha.js#L1-L109)
- [src/agents/test-generator.js:1-781](file://src/agents/test-generator.js#L1-L781)

### AI客户端API
- 健康检查
  - 函数：checkHealth()
  - 作用：检查Ollama/DeepSeek可用性与模型存在性
  - 返回：Promise<{ available: boolean, modelExists: boolean, modelName: string, message: string }>
  - 章节来源
    - [src/ollama/client.js:285-343](file://src/ollama/client.js#L285-L343)

- 模型列表
  - 函数：listModels()
  - 作用：列出可用模型
  - 返回：Promise<Array>
  - 章节来源
    - [src/ollama/client.js:348-355](file://src/ollama/client.js#L348-L355)

- 文本生成
  - 函数：generate(prompt, options)
  - 作用：非流式文本生成
  - 参数：options={ model, system, temperature, maxTokens, stream }
  - 返回：Promise
  - 章节来源
    - [src/ollama/client.js:362-388](file://src/ollama/client.js#L362-L388)

- 视觉识别
  - 函数：vision(imageBase64, prompt)
  - 作用：验证码等图片识别
  - 返回：Promise
  - 章节来源
    - [src/ollama/client.js:395-410](file://src/ollama/client.js#L395-L410)

- 流式生成
  - 函数：generateStream(prompt, onChunk, options)
  - 作用：流式文本生成
  - 返回：Promise
  - 章节来源
    - [src/ollama/client.js:418-529](file://src/ollama/client.js#L418-L529)

- 模式切换
  - 函数：_isCloudMode(), _modeLabel()
  - 作用：本地Ollama与云DeepSeek模式切换
  - 章节来源
    - [src/ollama/client.js:34-43](file://src/ollama/client.js#L34-L43)

```mermaid
classDiagram
class OllamaClient {
+constructor(options)
+checkHealth() Promise
+listModels() Promise
+generate(prompt, options) Promise
+vision(imageBase64, prompt) Promise
+generateStream(prompt, onChunk, options) Promise
-_isCloudMode() boolean
-_modeLabel() string
}
```

图表来源
- [src/ollama/client.js:15-533](file://src/ollama/client.js#L15-L533)

章节来源
- [src/ollama/client.js:1-533](file://src/ollama/client.js#L1-L533)

### 页面对象API
- LoginPage
  - 类：LoginPage(page)
  - 方法：
    - load()：导航至登录页并断言标题
    - waitForWorkbench(timeout)：等待工作台URL
    - enterUsername(username) / enterPassword(password)：输入
    - clickLogin()：点击登录
    - loginWithEnter(username, password)：回车登录
    - login(username, password)：完整登录
    - logout()：退出登录
    - navigateToAboutUs()：导航到关于
    - isLoggedIn()：断言登录状态
  - 章节来源
    - [src/pages/login-page.js:9-98](file://src/pages/login-page.js#L9-L98)

```mermaid
classDiagram
class LoginPage {
+constructor(page)
+load() Promise
+waitForWorkbench(timeout) Promise
+enterUsername(username) Promise
+enterPassword(password) Promise
+clickLogin() Promise
+loginWithEnter(username, password) Promise
+login(username, password) Promise
+logout() Promise
+navigateToAboutUs() Promise
+isLoggedIn() Promise
}
```

图表来源
- [src/pages/login-page.js:9-98](file://src/pages/login-page.js#L9-L98)

章节来源
- [src/pages/login-page.js:1-101](file://src/pages/login-page.js#L1-L101)

### 工具API

#### 定位器选取与验证
- 交互式选取
  - 函数：pickFromPage(url, options)
  - 作用：交互式选取元素，返回多种定位器变体
  - 参数：options={ headless, timeout, authFile }
  - 返回：Promise<{ locators: Array, url: string }>
  - 章节来源
    - [src/utils/locator-picker.js:23-100](file://src/utils/locator-picker.js#L23-L100)

- 定位器验证
  - 函数：verifyLocator(url, locatorExpr, options)
  - 作用：验证定位器有效性，返回截图与ARIA快照
  - 参数：options={ authFile, timeout, waitForLogin }
  - 返回：Promise
  - 章节来源
    - [src/utils/locator-picker.js:111-199](file://src/utils/locator-picker.js#L111-L199)

- 上下文验证
  - 函数：verifyWithContext(specFile, locatorExpr, options)
  - 作用：基于测试用例上下文导航并验证定位器
  - 章节来源
    - [src/utils/locator-picker.js:213-270](file://src/utils/locator-picker.js#L213-L270)

- 元素库CRUD
  - 函数：loadLibrary/saveToLibrary/findInLibrary/searchLibraryForMatch/repaceLocatorInSpec
  - 作用：元素库持久化与匹配
  - 章节来源
    - [src/utils/locator-picker.js:449-574](file://src/utils/locator-picker.js#L449-L574)

- ARIA快照与PO骨架
  - 函数：captureAriaSnapshot(url, options)、generatePOSkeleton(locators, className)
  - 章节来源
    - [src/utils/locator-picker.js:635-689](file://src/utils/locator-picker.js#L635-L689)

```mermaid
flowchart TD
Pick["交互式选取"] --> Verify["验证定位器"]
Verify --> |有效| Done["返回截图/快照"]
Verify --> |无效| Suggest["AI建议/元素库匹配"]
Suggest --> Replace["替换定位器"]
Replace --> ReVerify["再次验证"]
```

图表来源
- [src/utils/locator-picker.js:111-270](file://src/utils/locator-picker.js#L111-L270)

章节来源
- [src/utils/locator-picker.js:1-837](file://src/utils/locator-picker.js#L1-L837)

#### 日志模块
- Logger
  - 方法：debug/info/warn/error/logAI
  - 作用：统一日志输出、文件轮转、AI交互详情记录
  - 章节来源
    - [src/utils/logger.js:44-97](file://src/utils/logger.js#L44-L97)

章节来源
- [src/utils/logger.js:1-101](file://src/utils/logger.js#L1-L101)

### Agent API

#### 测试生成Agent
- 捕获页面结构
  - 函数：capturePageStructure(url)
  - 作用：抓取ARIA快照（含boxes坐标）
  - 返回：Promise<{ snapshot: string, title: string, iframes: Array }>
  - 章节来源
    - [src/agents/test-generator.js:22-60](file://src/agents/test-generator.js#L22-L60)

- 生成测试脚本
  - 函数：generate(description, options)
  - 作用：根据需求生成测试脚本或PO类
  - 参数：options={ url, auth, outputType }
  - 返回：Promise
  - 章节来源
    - [src/agents/test-generator.js:69-157](file://src/agents/test-generator.js#L69-L157)

- 从用例生成
  - 函数：generateFromTestCase(tc, options)
  - 作用：结构化用例生成脚本，区分API/UI测试
  - 章节来源
    - [src/agents/test-generator.js:264-475](file://src/agents/test-generator.js#L264-L475)

- 定位器修复建议
  - 函数：suggestLocatorFix(failedLocator, pageSnapshot)
  - 作用：基于ARIA快照给出修复建议
  - 章节来源
    - [src/agents/test-generator.js:704-745](file://src/agents/test-generator.js#L704-L745)

```mermaid
sequenceDiagram
participant U as "用户/运行器"
participant TG as "TestGeneratorAgent"
participant OLL as "OllamaClient"
U->>TG : generate()/generateFromTestCase()
TG->>OLL : generate(prompt, options)
OLL-->>TG : 生成结果
TG-->>U : 返回脚本/PO类
```

图表来源
- [src/agents/test-generator.js:69-157](file://src/agents/test-generator.js#L69-L157)
- [src/ollama/client.js:362-388](file://src/ollama/client.js#L362-L388)

章节来源
- [src/agents/test-generator.js:1-781](file://src/agents/test-generator.js#L1-L781)

#### 测试自愈Agent
- 捕获页面上下文
  - 函数：capturePageContext(page)
  - 作用：截图、ARIA快照、控制台日志
  - 返回：Promise
  - 章节来源
    - [src/agents/test-healer.js:27-67](file://src/agents/test-healer.js#L27-L67)

- 诊断
  - 函数：diagnose(failureInfo, pageContext)
  - 作用：综合错误信息、截图、ARIA快照、控制台日志分析
  - 返回：Promise
  - 章节来源
    - [src/agents/test-healer.js:75-206](file://src/agents/test-healer.js#L75-L206)

- 自动修复
  - 函数：autoFix(page, failureInfo)
  - 作用：捕获上下文→诊断→生成修复→返回结果
  - 章节来源
    - [src/agents/test-healer.js:214-241](file://src/agents/test-healer.js#L214-L241)

```mermaid
sequenceDiagram
participant PW as "Playwright"
participant TH as "TestHealerAgent"
participant OLL as "OllamaClient"
PW->>TH : autoFix(page, failureInfo)
TH->>TH : capturePageContext()
TH->>OLL : vision()/generate()
OLL-->>TH : 诊断/修复建议
TH-->>PW : 返回修复结果
```

图表来源
- [src/agents/test-healer.js:214-241](file://src/agents/test-healer.js#L214-L241)
- [src/ollama/client.js:395-410](file://src/ollama/client.js#L395-L410)

章节来源
- [src/agents/test-healer.js:1-329](file://src/agents/test-healer.js#L1-L329)

## 依赖关系分析
- 运行器依赖：Playwright、OllamaClient、TestHealerAgent、LocatorPicker、Logger、报告生成器
- 录制器依赖：Playwright、SmartRecorder、CaptchaRecognizer、TestGeneratorAgent、FileImporter、Logger
- AI客户端：Ollama/DeepSeek服务、Logger
- 页面对象：@playwright/test
- 工具模块：Playwright、fs/path、Logger、element-library.json

```mermaid
graph LR
RUN["运行器"] --> PW["@playwright/test"]
RUN --> OLL["OllamaClient"]
RUN --> TH["TestHealerAgent"]
RUN --> LOC["LocatorPicker"]
RUN --> LOG["Logger"]
REC["录制器"] --> SR["SmartRecorder"]
REC --> CAP["CaptchaRecognizer"]
REC --> TG["TestGeneratorAgent"]
REC --> LOC
REC --> OLL
TG --> OLL
TH --> OLL
LOC --> LP["LoginPage"]
LOC --> EL["element-library.json"]
RUN --> AUTH["auth.json"]
RUN --> CFG["playwright.config.ts"]
RUN --> DEF["config/default.json"]
```

图表来源
- [src/runner/index.js:1-1418](file://src/runner/index.js#L1-L1418)
- [src/recorder/index.js:1-1316](file://src/recorder/index.js#L1-L1316)
- [src/agents/test-generator.js:1-781](file://src/agents/test-generator.js#L1-L781)
- [src/agents/test-healer.js:1-329](file://src/agents/test-healer.js#L1-L329)
- [src/recorder/smart-recorder.js:1-361](file://src/recorder/smart-recorder.js#L1-L361)
- [src/recorder/captcha.js:1-109](file://src/recorder/captcha.js#L1-L109)
- [src/utils/locator-picker.js:1-837](file://src/utils/locator-picker.js#L1-L837)
- [src/pages/login-page.js:1-101](file://src/pages/login-page.js#L1-L101)
- [playwright.config.ts:1-90](file://playwright.config.ts#L1-L90)
- [config/default.json:1-46](file://config/default.json#L1-L46)
- [auth.json:1-45](file://auth.json#L1-L45)
- [element-library.json:1-55](file://element-library.json#L1-L55)

章节来源
- [package.json:39-54](file://package.json#L39-L54)

## 性能考量
- 并行与重试：Playwright配置fullyParallel与retries，运行器批量执行与报告合并
- 超时设置：全局timeout、actionTimeout、navigationTimeout、AI请求超时
- 录制优化：HAR Tracing、waitForURL、去噪、认证状态复用
- AI生成：温度与token限制、流式生成、视觉识别降级策略

章节来源
- [playwright.config.ts:12-20](file://playwright.config.ts#L12-L20)
- [src/runner/index.js:463-508](file://src/runner/index.js#L463-L508)
- [src/recorder/index.js:346-361](file://src/recorder/index.js#L346-L361)
- [src/ollama/client.js:21-28](file://src/ollama/client.js#L21-L28)

## 故障排除指南
- AI服务不可用
  - 现象：checkHealth返回不可用
  - 排查：确认Ollama服务启动、模型存在；或设置CLOUD_AI_ENABLED与DEEPSEEK相关环境变量
  - 章节来源
    - [src/ollama/client.js:285-343](file://src/ollama/client.js#L285-L343)

- 录制失败或HTTPS证书问题
  - 现象：codegen录制失败
  - 排查：使用HTTPS兼容模式或手动注入参数
  - 章节来源
    - [src/recorder/index.js:77-137](file://src/recorder/index.js#L77-L137)

- 定位器失效
  - 现象：元素未找到或多次匹配
  - 排查：使用LocatorPicker验证与修复；检查元素库匹配；优先getByRole/getByText
  - 章节来源
    - [src/utils/locator-picker.js:111-199](file://src/utils/locator-picker.js#L111-L199)
    - [src/utils/locator-picker.js:522-550](file://src/utils/locator-picker.js#L522-L550)

- 认证状态过期
  - 现象：登录页循环
  - 排查：重新捕获auth.json
  - 章节来源
    - [src/utils/locator-picker.js:128-156](file://src/utils/locator-picker.js#L128-L156)

- 录屏转换失败
  - 现象：ffmpeg转换报错
  - 排查：确认ffmpeg安装与路径，手动执行转换命令
  - 章节来源
    - [src/runner/index.js:619-633](file://src/runner/index.js#L619-L633)

## 结论
本API参考系统梳理了Auto_Testing-v1.0的核心能力：运行器的批量执行与AI诊断修复、录制器的多模式录制与脚本优化、AI客户端的统一接口、页面对象与工具模块的实用能力。通过清晰的调用顺序、依赖关系与异常处理建议，帮助开发者高效集成与扩展。

## 附录

### 错误码对照与异常处理
- 健康检查错误
  - 本地Ollama：未找到模型、服务拒绝连接
  - 云DeepSeek：API Key错误、模型不可用
  - 章节来源
    - [src/ollama/client.js:285-343](file://src/ollama/client.js#L285-L343)

- 录制异常
  - HTTPS兼容失败、进程意外终止
  - 章节来源
    - [src/recorder/index.js:108-137](file://src/recorder/index.js#L108-L137)

- 定位器异常
  - 无法解析表达式、跨域iframe访问失败
  - 章节来源
    - [src/utils/locator-picker.js:720-738](file://src/utils/locator-picker.js#L720-L738)

### API版本兼容性与迁移
- Playwright版本：1.60+（HAR Tracing、ariaSnapshot、context.on('pageload')）
- Node版本：通过package.json scripts与nexe构建
- 迁移建议：
  - 从旧版blob报告格式迁移到新batch目录结构
  - 从本地Ollama迁移到云DeepSeek时，配置CLOUD_AI_ENABLED与DEEPSEEK_*环境变量
  - 章节来源
    - [src/runner/index.js:767-808](file://src/runner/index.js#L767-L808)
    - [src/ollama/client.js:24-29](file://src/ollama/client.js#L24-L29)

### 调用顺序与依赖关系清单
- 运行器：main → runTestBatch → createTempConfig → Playwright执行 → 合并报告
- 录制器：recordScript → recordWithCodegen/recordWithFrameworkWeb → postProcessScript → 保存脚本
- AI：checkHealth → generate/vision → 诊断/修复
- 定位器：pickFromPage → verifyLocator → replaceLocatorInSpec

章节来源
- [src/runner/index.js:463-808](file://src/runner/index.js#L463-L808)
- [src/recorder/index.js:47-307](file://src/recorder/index.js#L47-L307)
- [src/agents/test-healer.js:75-241](file://src/agents/test-healer.js#L75-L241)
- [src/utils/locator-picker.js:23-574](file://src/utils/locator-picker.js#L23-L574)