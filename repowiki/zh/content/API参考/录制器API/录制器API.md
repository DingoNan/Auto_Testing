# 录制器API

<cite>
**本文档引用的文件**
- [src/recorder/index.js](file://src/recorder/index.js)
- [src/recorder/smart-recorder.js](file://src/recorder/smart-recorder.js)
- [src/recorder/smart-recorder-inject.js](file://src/recorder/smart-recorder-inject.js)
- [src/recorder/route-handler.js](file://src/recorder/route-handler.js)
- [src/recorder/recorder-adapters.js](file://src/recorder/recorder-adapters.js)
- [src/recorder/easyui-locator.js](file://src/recorder/easyui-locator.js)
- [src/recorder/login-adapter.js](file://src/recorder/login-adapter.js)
- [src/recorder/patch-codegen-https.js](file://src/recorder/patch-codegen-https.js)
- [src/recorder/captcha.js](file://src/recorder/captcha.js)
- [src/runner/index.js](file://src/runner/index.js)
- [src/agents/test-generator.js](file://src/agents/test-generator.js)
- [src/ollama/client.js](file://src/ollama/client.js)
- [src/utils/locator-picker.js](file://src/utils/locator-picker.js)
- [src/utils/file-importer.js](file://src/utils/file-importer.js)
- [src/utils/logger.js](file://src/utils/logger.js)
- [playwright.config.ts](file://playwright.config.ts)
- [package.json](file://package.json)
- [tests/UC-ZH-08-01-会议管理-增删改查.spec.ts](file://tests/UC-ZH-08-01-会议管理-增删改查.spec.ts)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能考虑](#性能考虑)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)
10. [附录](#附录)

## 简介
本文件面向录制器API的使用者与维护者，系统性阐述基于Playwright的录制器体系，涵盖路由处理器、智能录制器、验证码识别等核心接口；详细说明录制器生命周期、事件处理机制与数据流；给出配置选项、回调扩展点与与Playwright的集成方式；并提供性能优化与调试技巧、实际使用示例与常见问题解决方案。

## 项目结构
录制器子系统位于 src/recorder 目录，围绕“录制入口”“智能录制器”“浏览器注入脚本”“框架适配器”“路由增强”“验证码识别”“HTTPS补丁”等模块协同工作，并通过 src/runner 与 Playwright 配置集成。

```mermaid
graph TB
subgraph "录制器子系统(src/recorder)"
A["index.js<br/>录制入口与后处理"]
B["smart-recorder.js<br/>智能录制器"]
C["smart-recorder-inject.js<br/>浏览器注入脚本"]
D["route-handler.js<br/>路由增强"]
E["recorder-adapters.js<br/>框架适配器"]
F["easyui-locator.js<br/>EasyUI定位器"]
G["login-adapter.js<br/>登录流程适配"]
H["patch-codegen-https.js<br/>HTTPS补丁"]
I["captcha.js<br/>验证码识别"]
end
subgraph "工具与集成"
J["src/runner/index.js<br/>运行器入口"]
K["playwright.config.ts<br/>Playwright配置"]
L["src/agents/test-generator.js<br/>AI测试生成"]
M["src/ollama/client.js<br/>Ollama客户端"]
N["src/utils/*.js<br/>工具集"]
end
A --> B
B --> C
A --> D
A --> E
A --> F
A --> G
A --> H
A --> I
A --> J
J --> K
A --> L
L --> M
A --> N
```

图表来源
- [src/recorder/index.js:1-1316](file://src/recorder/index.js#L1-L1316)
- [src/recorder/smart-recorder.js:1-361](file://src/recorder/smart-recorder.js#L1-L361)
- [src/recorder/smart-recorder-inject.js:1-608](file://src/recorder/smart-recorder-inject.js#L1-L608)
- [src/recorder/route-handler.js:1-239](file://src/recorder/route-handler.js#L1-L239)
- [src/recorder/recorder-adapters.js:1-520](file://src/recorder/recorder-adapters.js#L1-L520)
- [src/recorder/easyui-locator.js:1-416](file://src/recorder/easyui-locator.js#L1-L416)
- [src/recorder/login-adapter.js:1-312](file://src/recorder/login-adapter.js#L1-L312)
- [src/recorder/patch-codegen-https.js:1-115](file://src/recorder/patch-codegen-https.js#L1-L115)
- [src/recorder/captcha.js:1-109](file://src/recorder/captcha.js#L1-L109)
- [src/runner/index.js](file://src/runner/index.js)
- [playwright.config.ts:1-90](file://playwright.config.ts#L1-L90)
- [src/agents/test-generator.js](file://src/agents/test-generator.js)
- [src/ollama/client.js](file://src/ollama/client.js)
- [src/utils/locator-picker.js](file://src/utils/locator-picker.js)
- [src/utils/file-importer.js](file://src/utils/file-importer.js)
- [src/utils/logger.js](file://src/utils/logger.js)

章节来源
- [src/recorder/index.js:1-1316](file://src/recorder/index.js#L1-L1316)
- [src/recorder/smart-recorder.js:1-361](file://src/recorder/smart-recorder.js#L1-L361)
- [src/recorder/smart-recorder-inject.js:1-608](file://src/recorder/smart-recorder-inject.js#L1-L608)
- [src/recorder/route-handler.js:1-239](file://src/recorder/route-handler.js#L1-L239)
- [src/recorder/recorder-adapters.js:1-520](file://src/recorder/recorder-adapters.js#L1-L520)
- [src/recorder/easyui-locator.js:1-416](file://src/recorder/easyui-locator.js#L1-L416)
- [src/recorder/login-adapter.js:1-312](file://src/recorder/login-adapter.js#L1-L312)
- [src/recorder/patch-codegen-https.js:1-115](file://src/recorder/patch-codegen-https.js#L1-L115)
- [src/recorder/captcha.js:1-109](file://src/recorder/captcha.js#L1-L109)
- [src/runner/index.js](file://src/runner/index.js)
- [playwright.config.ts:1-90](file://playwright.config.ts#L1-L90)

## 核心组件
- 录制入口与后处理：提供标准录制、智能录制、framework-web录制三种模式，支持HTTPS兼容、认证状态复用、脚本去噪与AI优化。
- 智能录制器：基于Playwright自定义录制器，注入脚本拦截事件，生成框架友好定位器，支持导航监听、弹窗处理与动作去重。
- 浏览器注入脚本：在页面侧拦截点击/输入/导航事件，生成定位器策略，上报动作到Node侧。
- 路由增强：针对Vue Router的SPA导航生成waitForURL等待策略，优化测试脚本稳定性。
- 框架适配器：对gap-前缀Ant Design Vue、EasyUI、Element等框架进行检测与定位器转换。
- 登录流程适配：针对framework-web的多步骤登录（区划/年度/账号/密码/验证码）生成登录脚本与setup。
- 验证码识别：优先使用Ollama Vision模型，失败时降级至Tesseract.js。
- HTTPS补丁：双通道拦截Playwright模块与spawn进程，解决自签名证书问题。

章节来源
- [src/recorder/index.js:47-307](file://src/recorder/index.js#L47-L307)
- [src/recorder/smart-recorder.js:21-335](file://src/recorder/smart-recorder.js#L21-L335)
- [src/recorder/smart-recorder-inject.js:6-608](file://src/recorder/smart-recorder-inject.js#L6-L608)
- [src/recorder/route-handler.js:83-180](file://src/recorder/route-handler.js#L83-L180)
- [src/recorder/recorder-adapters.js:194-485](file://src/recorder/recorder-adapters.js#L194-L485)
- [src/recorder/login-adapter.js:93-224](file://src/recorder/login-adapter.js#L93-L224)
- [src/recorder/captcha.js:12-109](file://src/recorder/captcha.js#L12-L109)
- [src/recorder/patch-codegen-https.js:18-115](file://src/recorder/patch-codegen-https.js#L18-L115)

## 架构总览
录制器整体采用“入口协调 + 智能录制器 + 浏览器注入 + 适配增强”的分层设计。入口负责参数收集、模式选择与后处理；智能录制器负责浏览器上下文管理、事件拦截与动作生成；注入脚本负责页面侧事件捕获与定位器生成；适配器负责框架检测与脚本优化；路由增强负责SPA导航等待策略；HTTPS补丁保证录制过程中的证书兼容性。

```mermaid
sequenceDiagram
participant U as "用户"
participant R as "录制入口(index.js)"
participant SR as "智能录制器(smart-recorder.js)"
participant BR as "浏览器注入(smart-recorder-inject.js)"
participant RH as "路由增强(route-handler.js)"
participant AD as "框架适配器(recorder-adapters.js)"
U->>R : 选择录制模式/参数
R->>SR : start()
SR->>BR : 注入脚本(addInitScript)
SR->>SR : 监听导航/弹窗事件
BR->>SR : __recordAction(动作上报)
U->>BR : 点击/输入/导航
BR->>SR : 上报动作
R->>SR : stop()
SR->>SR : 去重/生成脚本
R->>RH : 脚本增强(导航等待)
R->>AD : 脚本优化(HTTPS/定位器)
R-->>U : 保存测试脚本
```

图表来源
- [src/recorder/index.js:47-307](file://src/recorder/index.js#L47-L307)
- [src/recorder/smart-recorder.js:43-239](file://src/recorder/smart-recorder.js#L43-L239)
- [src/recorder/smart-recorder-inject.js:379-599](file://src/recorder/smart-recorder-inject.js#L379-L599)
- [src/recorder/route-handler.js:159-180](file://src/recorder/route-handler.js#L159-L180)
- [src/recorder/recorder-adapters.js:257-274](file://src/recorder/recorder-adapters.js#L257-L274)

## 详细组件分析

### 录制入口与后处理（index.js）
- 录制模式
  - 标准录制：调用Playwright codegen，支持HTTPS兼容与认证状态保存。
  - 智能录制：使用自定义SmartRecorder，生成框架友好定位器。
  - framework-web录制：结合适配器、路由增强、登录适配与EasyUI检测，生成优化脚本。
- 后处理
  - 自动添加waitForURL等待导航完成。
  - 可选认证状态复用（test.use(storageState)）。
  - 去噪：移除重复点击，保留有效导航。
  - AI优化：调用Ollama客户端生成断言与注释。

```mermaid
flowchart TD
Start(["开始录制"]) --> Mode{"选择模式"}
Mode --> |标准| Codegen["Playwright codegen"]
Mode --> |智能| Smart["SmartRecorder"]
Mode --> |framework-web| FW["framework-web流程"]
Codegen --> Post["后处理: waitForURL/认证/去噪/AI"]
Smart --> Stop["停止录制并生成脚本"]
FW --> Enhance["路由增强/脚本优化"]
Enhance --> Post
Post --> Save["保存脚本"]
Stop --> Save
```

图表来源
- [src/recorder/index.js:47-344](file://src/recorder/index.js#L47-L344)
- [src/recorder/smart-recorder.js:194-239](file://src/recorder/smart-recorder.js#L194-L239)
- [src/recorder/route-handler.js:159-180](file://src/recorder/route-handler.js#L159-L180)

章节来源
- [src/recorder/index.js:47-344](file://src/recorder/index.js#L47-L344)

### 智能录制器（smart-recorder.js）
- 生命周期
  - start(): 启动浏览器、创建上下文、注入脚本、注册通信函数、导航到目标URL、设置导航/弹窗监听、确保录制。
  - stop(): 停止录制，合并动作，去重，生成脚本，关闭浏览器。
- 事件处理
  - 导航监听：context.on('pageload')统一处理所有页面导航，自动恢复录制。
  - 弹窗监听：context.on('page')捕获新页签/弹窗，记录“新开页面”操作。
  - 动作上报：window.__recordAction/__flushActions与Node侧exposeFunction通信。
- 数据流
  - 浏览器侧注入脚本拦截事件，生成定位器策略，上报动作。
  - Node侧聚合动作，按时间戳去重，生成Playwright测试脚本。

```mermaid
classDiagram
class SmartRecorder {
+string url
+string outputPath
+string authFile
+string viewport
+Array actions
+Browser browser
+BrowserContext context
+Page page
+start() Promise~void~
+stop() Promise~string~
-_setupNavigationHandler() void
-_setupPopupHandler() void
-_ensureRecording() Promise~void~
-_ensureRecordingOnPage(page) Promise~void~
-_generateScript(actions) string
}
```

图表来源
- [src/recorder/smart-recorder.js:21-335](file://src/recorder/smart-recorder.js#L21-L335)

章节来源
- [src/recorder/smart-recorder.js:43-239](file://src/recorder/smart-recorder.js#L43-L239)

### 浏览器注入脚本（smart-recorder-inject.js）
- 框架检测：识别EasyUI、Ant Design、gap-前缀Ant Design Vue、Element、iView等。
- 定位器生成：提供多策略（文本、角色、占位符、标题、标签、表单标签、ID、CSS路径）并优先易用策略。
- 事件拦截：点击、输入、change/select、导航（popstate、pushState/replaceState）。
- 录制控制：__startSmartRecording/__stopSmartRecording/__isSmartRecording。

```mermaid
flowchart TD
Detect["检测UI框架"] --> Gen["生成定位器策略"]
Click["拦截点击事件"] --> Gen
Fill["拦截输入事件"] --> Gen
Nav["拦截导航事件"] --> Gen
Gen --> Report["上报动作(__recordAction)"]
```

图表来源
- [src/recorder/smart-recorder-inject.js:12-599](file://src/recorder/smart-recorder-inject.js#L12-L599)

章节来源
- [src/recorder/smart-recorder-inject.js:43-599](file://src/recorder/smart-recorder-inject.js#L43-L599)

### 路由增强（route-handler.js）
- 功能
  - 从URL提取路由路径，判断是否同应用内导航。
  - 为SPA路由切换生成waitForURL等待策略。
  - 分析点击后是否应插入等待，避免导航竞态。
  - 优化脚本：在click后添加waitForLoadState，确保初始goto后有waitForURL。
- 接口
  - handleRouteChange(navInfo)：生成导航等待代码。
  - analyzeNavigationNeeds(actions)：分析需要插入等待的位置。
  - enhanceNavigationScript(scriptContent)：优化脚本。

章节来源
- [src/recorder/route-handler.js:83-180](file://src/recorder/route-handler.js#L83-L180)

### 框架适配器（recorder-adapters.js）
- 功能
  - 检测UI框架：detectFramework/detectGapAntd。
  - gap-前缀选择器映射与转换：transformSelectorToGap。
  - 适配gap-form、gap-leftTree、gap-toolbar、gap-table等组件。
  - 综合诊断：diagnoseFrameworkWeb。
  - 后处理：postProcessScript（添加ignoreHTTPSErrors、去重等待）。
- 接口
  - 常量：GAP_SELECTOR_MAP、GAP_FORM_FIELD_TYPES。
  - 方法：detectFramework、transformSelectorToGap、diagnoseFrameworkWeb、postProcessScript等。

章节来源
- [src/recorder/recorder-adapters.js:194-485](file://src/recorder/recorder-adapters.js#L194-L485)

### EasyUI定位器（easyui-locator.js）
- 功能
  - EasyUI页面检测与iframe识别。
  - 组件定位策略：textbox、tree、datagrid、tabs、dialog、combobox、layout。
  - 生成iframe上下文下的录制代码。
- 接口
  - isEasyUIPage/url检测、findEasyUIIframes、diagnoseEasyUI。
  - EASYUI_STRATEGIES策略集、generateIframeScript。

章节来源
- [src/recorder/easyui-locator.js:42-347](file://src/recorder/easyui-locator.js#L42-L347)

### 登录流程适配（login-adapter.js）
- 功能
  - 登录页面检测与快速检查。
  - 生成framework-web登录脚本（区划/年度/账号/密码/验证码/登录/等待跳转/保存认证）。
  - 生成login setup脚本（配合test.use(storageState)）。
- 接口
  - isLoginPage、isLoggedIn、quickCheckLogin、captureLoginContext。
  - generateLoginScript、generateLoginSetup。

章节来源
- [src/recorder/login-adapter.js:93-224](file://src/recorder/login-adapter.js#L93-L224)

### 验证码识别（captcha.js）
- 功能
  - Ollama Vision优先识别，失败降级Tesseract.js。
  - 支持从页面元素截图识别或直接识别图片。
- 接口
  - recognize(imagePath)、recognizeWithVision(imagePath)、recognizeWithTesseract(imagePath)、recognizeFromPage(page, imageSelector, savePath)。

章节来源
- [src/recorder/captcha.js:12-109](file://src/recorder/captcha.js#L12-L109)

### HTTPS补丁（patch-codegen-https.js）
- 功能
  - 双通道拦截：Module._load与child_process.spawn，注入ignoreHTTPSErrors与--ignore-certificate-errors。
- 接口
  - 无显式导出，作为require钩子使用。

章节来源
- [src/recorder/patch-codegen-https.js:18-115](file://src/recorder/patch-codegen-https.js#L18-L115)

## 依赖关系分析
- 录制入口依赖智能录制器、适配器、路由增强、EasyUI定位器、登录适配、HTTPS补丁、验证码识别与AI客户端。
- 智能录制器依赖浏览器注入脚本与Playwright上下文。
- 路由增强与适配器相互协作，共同优化脚本质量。
- 运行器与Playwright配置集成，提供全局设置与报告。

```mermaid
graph LR
Index["index.js"] --> Smart["smart-recorder.js"]
Index --> Route["route-handler.js"]
Index --> Adapter["recorder-adapters.js"]
Index --> Easy["easyui-locator.js"]
Index --> Login["login-adapter.js"]
Index --> Patch["patch-codegen-https.js"]
Index --> Captcha["captcha.js"]
Index --> Runner["src/runner/index.js"]
Runner --> Config["playwright.config.ts"]
Index --> Agent["src/agents/test-generator.js"]
Agent --> Ollama["src/ollama/client.js"]
Index --> Utils["src/utils/*.js"]
```

图表来源
- [src/recorder/index.js:11-18](file://src/recorder/index.js#L11-L18)
- [src/recorder/smart-recorder.js:6-12](file://src/recorder/smart-recorder.js#L6-L12)
- [src/recorder/route-handler.js:10-12](file://src/recorder/route-handler.js#L10-L12)
- [src/recorder/recorder-adapters.js:14-16](file://src/recorder/recorder-adapters.js#L14-L16)
- [src/recorder/easyui-locator.js:16-18](file://src/recorder/easyui-locator.js#L16-L18)
- [src/recorder/login-adapter.js:13-15](file://src/recorder/login-adapter.js#L13-L15)
- [src/recorder/patch-codegen-https.js:22-23](file://src/recorder/patch-codegen-https.js#L22-L23)
- [src/recorder/captcha.js:10](file://src/recorder/captcha.js#L10)
- [src/runner/index.js](file://src/runner/index.js)
- [playwright.config.ts:7-9](file://playwright.config.ts#L7-L9)
- [src/agents/test-generator.js](file://src/agents/test-generator.js)
- [src/ollama/client.js](file://src/ollama/client.js)
- [src/utils/locator-picker.js](file://src/utils/locator-picker.js)
- [src/utils/file-importer.js](file://src/utils/file-importer.js)
- [src/utils/logger.js](file://src/utils/logger.js)

章节来源
- [src/recorder/index.js:11-18](file://src/recorder/index.js#L11-L18)
- [src/recorder/smart-recorder.js:6-12](file://src/recorder/smart-recorder.js#L6-L12)
- [src/recorder/route-handler.js:10-12](file://src/recorder/route-handler.js#L10-L12)
- [src/recorder/recorder-adapters.js:14-16](file://src/recorder/recorder-adapters.js#L14-L16)
- [src/recorder/easyui-locator.js:16-18](file://src/recorder/easyui-locator.js#L16-L18)
- [src/recorder/login-adapter.js:13-15](file://src/recorder/login-adapter.js#L13-L15)
- [src/recorder/patch-codegen-https.js:22-23](file://src/recorder/patch-codegen-https.js#L22-L23)
- [src/recorder/captcha.js:10](file://src/recorder/captcha.js#L10)
- [src/runner/index.js](file://src/runner/index.js)
- [playwright.config.ts:7-9](file://playwright.config.ts#L7-L9)
- [src/agents/test-generator.js](file://src/agents/test-generator.js)
- [src/ollama/client.js](file://src/ollama/client.js)
- [src/utils/locator-picker.js](file://src/utils/locator-picker.js)
- [src/utils/file-importer.js](file://src/utils/file-importer.js)
- [src/utils/logger.js](file://src/utils/logger.js)

## 性能考虑
- 录制阶段
  - 使用waitForLoadState('domcontentloaded')与evaluate确保脚本注入时机，减少页面未就绪导致的重试。
  - 导航监听延迟1.5秒，避免首屏load误触发，降低无效动作。
  - 弹窗/新页签统一由context.on('page')处理，避免多次waitForLoadState。
- 生成阶段
  - 去重策略：按timestamp+type+selector去重，避免beforeunload双重上报。
  - 去噪：仅移除连续点击相同文本/标题的无效导航，保留登录、填写、提交等核心操作。
  - 路由增强：在click后添加waitForLoadState，避免SPA导航竞态；初始goto后强制waitForURL。
- 运行阶段
  - Playwright配置启用trace/screenshot/video，便于回放与对比。
  - 全局storageState复用认证，减少登录耗时。
  - ignoreHTTPSErrors与launchArgs参数提升录制稳定性。

[本节为通用指导，无需列出具体文件来源]

## 故障排查指南
- HTTPS证书错误
  - 使用HTTPS补丁：-r ./patch-codegen-https.js 或在framework-web录制中自动启用。
  - 确认launchOptions包含--ignore-certificate-errors。
- 录制动作缺失
  - 检查注入脚本是否成功：console输出UI框架检测结果。
  - 确认录制处于isRecording状态，且未被beforeunload提前上报。
- 定位器不稳定
  - 使用框架适配器的transformSelectorToGap转换gap-前缀选择器。
  - 对于EasyUI组件，优先使用策略生成的定位器（如tree、datagrid、combobox）。
- SPA导航失败
  - 确保路由增强已插入waitForURL；对于popstate使用较短超时。
- 验证码识别失败
  - 检查Ollama服务可用性；若失败，自动降级到Tesseract.js。
- 认证状态未生效
  - 确认auth.json存在且路径正确；测试中使用test.use({ storageState })。

章节来源
- [src/recorder/patch-codegen-https.js:18-115](file://src/recorder/patch-codegen-https.js#L18-L115)
- [src/recorder/smart-recorder-inject.js:584-607](file://src/recorder/smart-recorder-inject.js#L584-L607)
- [src/recorder/recorder-adapters.js:257-274](file://src/recorder/recorder-adapters.js#L257-L274)
- [src/recorder/route-handler.js:91-111](file://src/recorder/route-handler.js#L91-L111)
- [src/recorder/captcha.js:63-88](file://src/recorder/captcha.js#L63-L88)
- [playwright.config.ts:37-52](file://playwright.config.ts#L37-L52)

## 结论
本录制器API通过“入口协调 + 智能录制器 + 浏览器注入 + 适配增强”的架构，实现了对多框架、多页面类型的稳定录制与脚本生成。结合路由增强、HTTPS补丁与验证码识别，显著提升了录制质量与回放稳定性；配合Playwright全局配置与AI优化，形成从录制到回放的完整闭环。

[本节为总结性内容，无需列出具体文件来源]

## 附录

### 录制器生命周期与事件处理机制
```mermaid
stateDiagram-v2
[*] --> 初始化
初始化 --> 注入脚本
注入脚本 --> 监听事件
监听事件 --> 录制中
录制中 --> 导航监听
录制中 --> 弹窗监听
导航监听 --> 录制中
弹窗监听 --> 录制中
录制中 --> 停止录制
停止录制 --> 生成脚本
生成脚本 --> [*]
```

图表来源
- [src/recorder/smart-recorder.js:106-166](file://src/recorder/smart-recorder.js#L106-L166)
- [src/recorder/smart-recorder-inject.js:535-599](file://src/recorder/smart-recorder-inject.js#L535-L599)

### 录制器配置选项与扩展点
- 录制入口配置
  - 脚本名称、测试URL、是否保存认证状态、视口尺寸、录制模式（标准/智能/framework-web）。
  - 后处理选项：导航等待、认证复用、去噪、AI优化。
- 智能录制器配置
  - url、outputPath、authFile、viewport。
  - 导航监听、弹窗监听、动作去重、脚本生成策略。
- 适配器扩展
  - 新增框架检测与定位器映射，扩展transformSelectorToGap。
  - 新增组件策略（如新增表单控件类型）。
- 路由增强扩展
  - 新增路由模式与已知路由映射，扩展handleRouteChange与enhanceNavigationScript。
- 登录适配扩展
  - 新增登录页面路径、默认凭据来源与登录流程步骤。
- 验证码识别扩展
  - 新增识别模型或预处理策略。

章节来源
- [src/recorder/index.js:47-145](file://src/recorder/index.js#L47-L145)
- [src/recorder/smart-recorder.js:29-38](file://src/recorder/smart-recorder.js#L29-L38)
- [src/recorder/recorder-adapters.js:21-188](file://src/recorder/recorder-adapters.js#L21-L188)
- [src/recorder/route-handler.js:21-34](file://src/recorder/route-handler.js#L21-L34)
- [src/recorder/login-adapter.js:20-29](file://src/recorder/login-adapter.js#L20-L29)
- [src/recorder/captcha.js:12-109](file://src/recorder/captcha.js#L12-L109)

### 与Playwright的集成方式
- 运行器入口：通过src/runner/index.js与playwright.config.ts集成，支持全局setup/teardown、报告与多浏览器项目。
- 全局配置：baseURL、ignoreHTTPSErrors、storageState、trace/screenshot/video、actionTimeout/navigationTimeout。
- 脚本生成：智能录制器与后处理生成Playwright测试脚本，遵循@playwright/test语法。

章节来源
- [src/runner/index.js](file://src/runner/index.js)
- [playwright.config.ts:7-90](file://playwright.config.ts#L7-L90)

### 实际使用示例
- 录制入口命令
  - npm run record
- 智能录制CLI
  - node src/recorder/smart-recorder.js <URL> [authFile] [outputPath]
- 生成测试脚本（AI）
  - npm run record（选择AI生成模式）
- 回放测试
  - npx playwright test
  - npx playwright test --ui
  - npx playwright test --headed
  - npx playwright test --debug
  - npx playwright show-report

章节来源
- [package.json:6-28](file://package.json#L6-L28)
- [tests/UC-ZH-08-01-会议管理-增删改查.spec.ts:1-200](file://tests/UC-ZH-08-01-会议管理-增删改查.spec.ts#L1-L200)

### 常见问题与解决方案
- 问题：录制时出现ERR_CERT_AUTHORITY_INVALID
  - 解决：使用HTTPS补丁或在framework-web模式下自动启用。
- 问题：定位器不稳定，随UI更新频繁失效
  - 解决：使用框架适配器转换gap-前缀选择器；优先使用文本/角色/标签等稳定策略。
- 问题：SPA页面点击后未等待导航完成
  - 解决：启用路由增强，确保在点击后插入waitForURL或waitForLoadState。
- 问题：EasyUI组件定位困难
  - 解决：使用EasyUI定位器策略，优先基于label/tr与其关联的DOM结构生成定位器。
- 问题：验证码识别准确率低
  - 解决：确保Ollama服务可用；必要时手动截图并使用recognizeFromPage接口。

章节来源
- [src/recorder/patch-codegen-https.js:18-115](file://src/recorder/patch-codegen-https.js#L18-L115)
- [src/recorder/recorder-adapters.js:257-274](file://src/recorder/recorder-adapters.js#L257-L274)
- [src/recorder/route-handler.js:159-180](file://src/recorder/route-handler.js#L159-L180)
- [src/recorder/easyui-locator.js:105-300](file://src/recorder/easyui-locator.js#L105-L300)
- [src/recorder/captcha.js:63-88](file://src/recorder/captcha.js#L63-L88)