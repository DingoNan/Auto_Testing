# 智能录制器API

<cite>
**本文档引用的文件**
- [src/recorder/index.js](file://src/recorder/index.js)
- [src/recorder/smart-recorder.js](file://src/recorder/smart-recorder.js)
- [src/recorder/easyui-locator.js](file://src/recorder/easyui-locator.js)
- [src/recorder/recorder-adapters.js](file://src/recorder/recorder-adapters.js)
- [src/recorder/smart-recorder-inject.js](file://src/recorder/smart-recorder-inject.js)
- [src/recorder/route-handler.js](file://src/recorder/route-handler.js)
- [src/recorder/login-adapter.js](file://src/recorder/login-adapter.js)
- [src/recorder/captcha.js](file://src/recorder/captcha.js)
- [src/utils/locator-picker.js](file://src/utils/locator-picker.js)
- [src/utils/file-importer.js](file://src/utils/file-importer.js)
- [src/agents/test-generator.js](file://src/agents/test-generator.js)
- [src/agents/test-healer.js](file://src/agents/test-healer.js)
- [src/runner/index.js](file://src/runner/index.js)
- [playwright.config.ts](file://playwright.config.ts)
- [package.json](file://package.json)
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
本项目提供一套面向复杂前端框架（尤其是 EasyUI 与 gap- 前缀 Ant Design Vue）的智能录制器解决方案，结合 Playwright 的录制能力与自研注入脚本，实现对传统与现代 UI 框架的统一适配。系统支持：
- 标准录制与智能录制两种模式
- EasyUI 与 gap-antd 的定位器生成与适配
- 登录流程自动化与验证码识别
- SPA 路由导航录制增强
- 脚本后处理与 AI 优化
- 与 Playwright 测试框架的无缝集成

## 项目结构
项目采用模块化设计，核心录制逻辑集中在 src/recorder 目录，配套工具与适配器分布在 src/utils、src/agents、src/runner 等目录，Playwright 配置位于根目录。

```mermaid
graph TB
subgraph "录制模块"
A[index.js<br/>录制入口与流程编排]
B[smart-recorder.js<br/>智能录制器核心]
C[smart-recorder-inject.js<br/>浏览器端注入脚本]
D[easyui-locator.js<br/>EasyUI 适配]
E[recorder-adapters.js<br/>gap-antd 适配]
F[route-handler.js<br/>SPA 路由增强]
G[login-adapter.js<br/>登录流程适配]
H[captcha.js<br/>验证码识别]
end
subgraph "工具与AI"
I[locator-picker.js<br/>定位器工具]
J[file-importer.js<br/>用例导入器]
K[test-generator.js<br/>AI 脚本生成]
L[test-healer.js<br/>AI 自愈诊断]
end
subgraph "执行与配置"
M[runner/index.js<br/>测试执行器]
N[playwright.config.ts<br/>Playwright 配置]
O[package.json<br/>依赖与脚本]
end
A --> B
B --> C
B --> D
B --> E
B --> F
B --> G
B --> H
A --> I
A --> J
A --> K
A --> L
M --> N
M --> O
```

**图表来源**
- [src/recorder/index.js:1-1316](file://src/recorder/index.js#L1-L1316)
- [src/recorder/smart-recorder.js:1-361](file://src/recorder/smart-recorder.js#L1-L361)
- [src/recorder/smart-recorder-inject.js:1-608](file://src/recorder/smart-recorder-inject.js#L1-L608)
- [src/recorder/easyui-locator.js:1-416](file://src/recorder/easyui-locator.js#L1-L416)
- [src/recorder/recorder-adapters.js:1-520](file://src/recorder/recorder-adapters.js#L1-L520)
- [src/recorder/route-handler.js:1-239](file://src/recorder/route-handler.js#L1-L239)
- [src/recorder/login-adapter.js:1-312](file://src/recorder/login-adapter.js#L1-L312)
- [src/recorder/captcha.js:1-109](file://src/recorder/captcha.js#L1-L109)
- [src/utils/locator-picker.js:1-837](file://src/utils/locator-picker.js#L1-L837)
- [src/utils/file-importer.js:1-797](file://src/utils/file-importer.js#L1-L797)
- [src/agents/test-generator.js:1-781](file://src/agents/test-generator.js#L1-L781)
- [src/agents/test-healer.js:1-329](file://src/agents/test-healer.js#L1-L329)
- [src/runner/index.js:1-1418](file://src/runner/index.js#L1-L1418)
- [playwright.config.ts:1-90](file://playwright.config.ts#L1-L90)
- [package.json:1-56](file://package.json#L1-L56)

**章节来源**
- [src/recorder/index.js:1-1316](file://src/recorder/index.js#L1-L1316)
- [src/recorder/smart-recorder.js:1-361](file://src/recorder/smart-recorder.js#L1-L361)
- [src/recorder/smart-recorder-inject.js:1-608](file://src/recorder/smart-recorder-inject.js#L1-L608)
- [src/recorder/easyui-locator.js:1-416](file://src/recorder/easyui-locator.js#L1-L416)
- [src/recorder/recorder-adapters.js:1-520](file://src/recorder/recorder-adapters.js#L1-L520)
- [src/recorder/route-handler.js:1-239](file://src/recorder/route-handler.js#L1-L239)
- [src/recorder/login-adapter.js:1-312](file://src/recorder/login-adapter.js#L1-L312)
- [src/recorder/captcha.js:1-109](file://src/recorder/captcha.js#L1-L109)
- [src/utils/locator-picker.js:1-837](file://src/utils/locator-picker.js#L1-L837)
- [src/utils/file-importer.js:1-797](file://src/utils/file-importer.js#L1-L797)
- [src/agents/test-generator.js:1-781](file://src/agents/test-generator.js#L1-L781)
- [src/agents/test-healer.js:1-329](file://src/agents/test-healer.js#L1-L329)
- [src/runner/index.js:1-1418](file://src/runner/index.js#L1-L1418)
- [playwright.config.ts:1-90](file://playwright.config.ts#L1-L90)
- [package.json:1-56](file://package.json#L1-L56)

## 核心组件
- 录制入口与流程编排：负责用户交互、录制模式选择、脚本后处理与 AI 优化。
- 智能录制器：基于 Playwright 启动浏览器上下文，注入脚本拦截 DOM 事件，生成框架友好的定位器。
- 浏览器注入脚本：在页面中拦截点击、输入、导航等事件，生成标准化操作序列。
- EasyUI 适配器：检测 EasyUI 页面与 iframe，生成针对 EasyUI 组件的定位器与操作序列。
- gap-antd 适配器：检测并转换 Ant Design Vue 的 gap- 前缀组件，生成对应的定位器与诊断信息。
- SPA 路由增强：分析路由变化，生成 waitForURL 等等待策略，提升回放稳定性。
- 登录流程适配：识别登录页、提取登录表单字段、生成登录脚本与 setup。
- 验证码识别：支持 Ollama Vision 与 Tesseract.js 两种识别方案。
- 定位器工具：封装 Playwright 1.59+ pickLocator() 与 normalize()，支持认证上下文与元素库持久化。
- 用例导入器：支持 XMind、Excel、Markdown 多格式导入，输出统一结构供 AI 生成脚本。
- AI 脚本生成与自愈：基于 ARIA 快照与错误上下文，生成测试脚本与修复建议。
- 测试执行器：支持多浏览器、多批次执行、录屏录制与报告合并。

**章节来源**
- [src/recorder/index.js:1-1316](file://src/recorder/index.js#L1-L1316)
- [src/recorder/smart-recorder.js:1-361](file://src/recorder/smart-recorder.js#L1-L361)
- [src/recorder/smart-recorder-inject.js:1-608](file://src/recorder/smart-recorder-inject.js#L1-L608)
- [src/recorder/easyui-locator.js:1-416](file://src/recorder/easyui-locator.js#L1-L416)
- [src/recorder/recorder-adapters.js:1-520](file://src/recorder/recorder-adapters.js#L1-L520)
- [src/recorder/route-handler.js:1-239](file://src/recorder/route-handler.js#L1-L239)
- [src/recorder/login-adapter.js:1-312](file://src/recorder/login-adapter.js#L1-L312)
- [src/recorder/captcha.js:1-109](file://src/recorder/captcha.js#L1-L109)
- [src/utils/locator-picker.js:1-837](file://src/utils/locator-picker.js#L1-L837)
- [src/utils/file-importer.js:1-797](file://src/utils/file-importer.js#L1-L797)
- [src/agents/test-generator.js:1-781](file://src/agents/test-generator.js#L1-L781)
- [src/agents/test-healer.js:1-329](file://src/agents/test-healer.js#L1-L329)
- [src/runner/index.js:1-1418](file://src/runner/index.js#L1-L1418)

## 架构总览
系统采用“录制器 + 适配器 + 工具与AI + 执行器”的分层架构。录制器通过注入脚本拦截用户操作，适配器负责不同 UI 框架的定位器生成与导航增强，工具与AI模块提供定位器验证、用例导入、脚本生成与自愈诊断，执行器负责测试运行与报告生成。

```mermaid
graph TB
U["用户"]
R["录制器<br/>index.js"]
SR["智能录制器<br/>smart-recorder.js"]
INJ["注入脚本<br/>smart-recorder-inject.js"]
AD1["EasyUI 适配器<br/>easyui-locator.js"]
AD2["gap-antd 适配器<br/>recorder-adapters.js"]
RH["路由增强<br/>route-handler.js"]
LA["登录适配器<br/>login-adapter.js"]
CAP["验证码识别<br/>captcha.js"]
LP["定位器工具<br/>locator-picker.js"]
FI["用例导入器<br/>file-importer.js"]
TG["AI 脚本生成<br/>test-generator.js"]
TH["AI 自愈诊断<br/>test-healer.js"]
RUN["测试执行器<br/>runner/index.js"]
PW["Playwright 配置<br/>playwright.config.ts"]
U --> R
R --> SR
SR --> INJ
SR --> AD1
SR --> AD2
SR --> RH
SR --> LA
SR --> CAP
R --> LP
R --> FI
R --> TG
R --> TH
RUN --> PW
```

**图表来源**
- [src/recorder/index.js:1-1316](file://src/recorder/index.js#L1-L1316)
- [src/recorder/smart-recorder.js:1-361](file://src/recorder/smart-recorder.js#L1-L361)
- [src/recorder/smart-recorder-inject.js:1-608](file://src/recorder/smart-recorder-inject.js#L1-L608)
- [src/recorder/easyui-locator.js:1-416](file://src/recorder/easyui-locator.js#L1-L416)
- [src/recorder/recorder-adapters.js:1-520](file://src/recorder/recorder-adapters.js#L1-L520)
- [src/recorder/route-handler.js:1-239](file://src/recorder/route-handler.js#L1-L239)
- [src/recorder/login-adapter.js:1-312](file://src/recorder/login-adapter.js#L1-L312)
- [src/recorder/captcha.js:1-109](file://src/recorder/captcha.js#L1-L109)
- [src/utils/locator-picker.js:1-837](file://src/utils/locator-picker.js#L1-L837)
- [src/utils/file-importer.js:1-797](file://src/utils/file-importer.js#L1-L797)
- [src/agents/test-generator.js:1-781](file://src/agents/test-generator.js#L1-L781)
- [src/agents/test-healer.js:1-329](file://src/agents/test-healer.js#L1-L329)
- [src/runner/index.js:1-1418](file://src/runner/index.js#L1-L1418)
- [playwright.config.ts:1-90](file://playwright.config.ts#L1-L90)

## 详细组件分析

### 录制器核心（SmartRecorder）
- 初始化：启动 Chromium 浏览器，创建上下文与页面，注入 SmartSelector 脚本，注册通信函数。
- 事件拦截：在浏览器端拦截点击、输入、导航事件，生成标准化操作序列并上报至 Node.js。
- 导航监听：监听 pageload 与 pageclose 事件，自动恢复录制并记录导航操作。
- 停止录制：合并页面上报与缓存操作，去重后生成 Playwright 测试脚本并关闭浏览器。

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
-_ensureRecording() Promise~void~
-_ensureRecordingOnPage(page) Promise~void~
-_setupNavigationHandler() void
-_setupPopupHandler() void
-_generateScript(actions) string
}
```

**图表来源**
- [src/recorder/smart-recorder.js:21-335](file://src/recorder/smart-recorder.js#L21-L335)

**章节来源**
- [src/recorder/smart-recorder.js:1-361](file://src/recorder/smart-recorder.js#L1-L361)

### 浏览器注入脚本（SmartSelector）
- 框架检测：检测 EasyUI、gap-antd、Ant Design、Element、iView 等框架。
- 定位器生成：优先使用语义化定位器（getByRole、getByText、getByLabel），其次使用 CSS 路径。
- 事件拦截：拦截 click、input、change、popstate、pushState/replaceState 等事件。
- 录制控制：提供 __startSmartRecording、__stopSmartRecording、__isSmartRecording 等接口。

```mermaid
flowchart TD
Start(["注入脚本启动"]) --> Detect["检测 UI 框架"]
Detect --> Intercept["注册事件拦截器"]
Intercept --> Record["记录操作并上报"]
Record --> Nav["监听导航事件"]
Nav --> Control["录制控制接口"]
Control --> End(["注入脚本运行中"])
```

**图表来源**
- [src/recorder/smart-recorder-inject.js:12-607](file://src/recorder/smart-recorder-inject.js#L12-L607)

**章节来源**
- [src/recorder/smart-recorder-inject.js:1-608](file://src/recorder/smart-recorder-inject.js#L1-L608)

### EasyUI 适配器
- 页面检测：基于 URL 模式与 DOM 特征检测 EasyUI 页面与 iframe。
- 组件定位：为 textbox、tree、datagrid、tabs、dialog、combobox、layout 等组件生成定位器。
- iframe 处理：生成 iframe 上下文的 Playwright 代码片段。

```mermaid
classDiagram
class EasyUILocator {
+isEasyUIPage(url) boolean
+detectEasyUIInFrame(frameLocator) Promise~boolean~
+findEasyUIIframes(page) Promise~Array~
+diagnoseEasyUI(page) Promise~object~
+generateIframeScript(iframeSelector, actions) string
<<constants>>
+EASYUI_STRATEGIES
+EASYUI_URL_PATTERNS
}
```

**图表来源**
- [src/recorder/easyui-locator.js:23-415](file://src/recorder/easyui-locator.js#L23-L415)

**章节来源**
- [src/recorder/easyui-locator.js:1-416](file://src/recorder/easyui-locator.js#L1-L416)

### gap-antd 适配器
- 框架检测：检测 gap-antd、antd、easyui、element 等框架。
- 定位器转换：将标准 Ant Design 选择器转换为 gap- 前缀版本。
- 组件诊断：列出 gap-form 表单项、gap-leftTree 节点、gap-toolbar 按钮、gap-table 表头等。
- 脚本后处理：优化生成的 Playwright 脚本，添加 ignoreHTTPSErrors 与去重等待语句。

```mermaid
classDiagram
class RecorderAdapters {
+detectGapAntd(page) Promise~boolean~
+detectFramework(page) Promise~string~
+transformSelectorToGap(selector) string
+postProcessScript(scriptContent) string
+getGapFormLabel(page, fieldName) Promise~string|null~
+listGapFormFields(page) Promise~Array~
+listGapTreeNodes(page) Promise~Array~
+listGapToolbarButtons(page) Promise~Array~
+listGapTableHeaders(page) Promise~Array~
+diagnoseFrameworkWeb(page) Promise~object~
<<constants>>
+GAP_SELECTOR_MAP
+GAP_FORM_FIELD_TYPES
}
```

**图表来源**
- [src/recorder/recorder-adapters.js:21-518](file://src/recorder/recorder-adapters.js#L21-L518)

**章节来源**
- [src/recorder/recorder-adapters.js:1-520](file://src/recorder/recorder-adapters.js#L1-L520)

### SPA 路由增强
- 路由特征：定义已知路由映射与历史模式。
- 导航分析：从 URL 中提取路由路径，判断是否为同一应用导航。
- 等待策略：在点击后插入 waitForURL 或 waitForLoadState，确保导航完成。

```mermaid
flowchart TD
A["导航事件"] --> B["提取路由路径"]
B --> C{"是否同一应用"}
C --> |是| D["生成 waitForURL 等待"]
C --> |否| E["生成 waitForLoadState 等待"]
D --> F["写入脚本"]
E --> F
```

**图表来源**
- [src/recorder/route-handler.js:45-180](file://src/recorder/route-handler.js#L45-L180)

**章节来源**
- [src/recorder/route-handler.js:1-239](file://src/recorder/route-handler.js#L1-L239)

### 登录流程适配
- 登录页检测：基于 URL 与 DOM 特征检测登录页。
- 登录脚本生成：生成选择区划、年度、输入账号密码、点击登录、等待跳转的代码。
- Setup 生成：生成可复用的认证状态脚本。

```mermaid
sequenceDiagram
participant U as "用户"
participant R as "登录适配器"
participant P as "页面"
U->>R : 选择登录模式
R->>P : 导航到登录页
R->>P : 选择区划/年度
R->>P : 输入账号/密码
R->>P : 点击登录按钮
P-->>R : 跳转到首页
R-->>U : 生成登录脚本/保存认证状态
```

**图表来源**
- [src/recorder/login-adapter.js:114-224](file://src/recorder/login-adapter.js#L114-L224)

**章节来源**
- [src/recorder/login-adapter.js:1-312](file://src/recorder/login-adapter.js#L1-L312)

### 验证码识别
- Ollama Vision：优先使用 Ollama Vision 模型识别验证码。
- Tesseract.js：作为备选方案，适用于简单场景。
- 智能降级：若 Ollama 结果不理想，自动降级到 Tesseract。

```mermaid
flowchart TD
S["开始识别"] --> V["Ollama Vision 识别"]
V --> OK{"结果有效?"}
OK --> |是| OUT["返回识别结果"]
OK --> |否| T["Tesseract 识别"]
T --> FIN["返回识别结果"]
```

**图表来源**
- [src/recorder/captcha.js:22-88](file://src/recorder/captcha.js#L22-L88)

**章节来源**
- [src/recorder/captcha.js:1-109](file://src/recorder/captcha.js#L1-L109)

### 定位器工具（LocatorPicker）
- 交互式选取：基于 pickLocator() 与 normalize()，支持认证上下文与连续选取。
- 定位器验证：在指定页面上验证定位器有效性，支持上下文导航与截图。
- 元素库：持久化页面元素，支持搜索匹配与替换。

```mermaid
classDiagram
class LocatorPicker {
+pickFromPage(url, options) Promise~object~
+verifyLocator(url, locatorExpr, options) Promise~object~
+verifyWithContext(specFile, locatorExpr, options) Promise~object~
+pickWithContext(specFile, failedLocatorExpr, options) Promise~object~
+loadLibrary() object
+saveToLibrary(pageUrl, elements) object
+findInLibrary(pageUrl) Array
+searchLibraryForMatch(failedLocator) Array
+replaceLocatorInSpec(specFile, old, new) boolean
+generatePOSkeleton(locators, className) string
+captureAriaSnapshot(url, options) Promise~string~
}
```

**图表来源**
- [src/utils/locator-picker.js:13-793](file://src/utils/locator-picker.js#L13-L793)

**章节来源**
- [src/utils/locator-picker.js:1-837](file://src/utils/locator-picker.js#L1-L837)

### 用例导入器（FileImporter）
- 多格式支持：XMind、Excel、Markdown。
- 统一输出：输出 testCases 与 metadata，供 AI 生成脚本使用。
- 增量更新：对 specs/ 目录做增量更新，避免重复生成。

```mermaid
flowchart TD
I["导入文件"] --> P{"解析器选择"}
P --> |XMind| X["解析 XMind"]
P --> |Excel| E["解析 Excel"]
P --> |Markdown| M["解析 Markdown"]
X --> O["统一输出"]
E --> O
M --> O
```

**图表来源**
- [src/utils/file-importer.js:50-796](file://src/utils/file-importer.js#L50-L796)

**章节来源**
- [src/utils/file-importer.js:1-797](file://src/utils/file-importer.js#L1-L797)

### AI 脚本生成与自愈
- AI 脚本生成：基于 ARIA 快照与页面结构，生成高质量 Playwright 脚本。
- 自愈诊断：结合截图、ARIA 快照与控制台日志，分析失败原因并生成修复建议。
- 修复流水线：自动修复定位器替换与全量修复，支持多轮验证。

```mermaid
sequenceDiagram
participant T as "测试执行器"
participant H as "AI 自愈诊断"
participant P as "页面上下文"
T->>H : 触发失败诊断
H->>P : 截图/ARIA 快照/控制台日志
P-->>H : 返回上下文
H-->>T : 根本原因与修复建议
T->>H : 生成修复代码
H-->>T : 返回修复后代码
```

**图表来源**
- [src/agents/test-healer.js:27-241](file://src/agents/test-healer.js#L27-L241)

**章节来源**
- [src/agents/test-generator.js:1-781](file://src/agents/test-generator.js#L1-L781)
- [src/agents/test-healer.js:1-329](file://src/agents/test-healer.js#L1-L329)

### 测试执行器（Runner）
- 多浏览器与多批次：支持 Chromium/Firefox/Webkit，分批执行测试。
- 录屏录制：使用 screencast API 录制带标注的操作视频。
- 报告合并：合并 blob 报告为统一 Playwright HTML 报告。

```mermaid
flowchart TD
S["启动执行器"] --> L["检查 AI 服务"]
L --> C["创建临时配置"]
C --> R["分批执行测试"]
R --> M["合并 blob 报告"]
M --> O["打开 Playwright 报告"]
```

**图表来源**
- [src/runner/index.js:387-508](file://src/runner/index.js#L387-L508)

**章节来源**
- [src/runner/index.js:1-1418](file://src/runner/index.js#L1-L1418)

## 依赖关系分析
- 录制器依赖 Playwright 启动浏览器、注入脚本与上下文 API。
- 适配器依赖 Playwright 的 page/frameLocator 与 DOM 检测能力。
- 工具与AI模块依赖 Ollama 本地模型与 Playwright 的 ariaSnapshot。
- 执行器依赖 Playwright CLI 与配置文件。

```mermaid
graph TB
REC["录制器"] --> PW["Playwright"]
AD1["EasyUI 适配器"] --> PW
AD2["gap-antd 适配器"] --> PW
RH["路由增强"] --> PW
LA["登录适配器"] --> PW
CAP["验证码识别"] --> OLL["Ollama"]
LP["定位器工具"] --> PW
FI["用例导入器"] --> FS["文件系统"]
TG["AI 脚本生成"] --> OLL
TH["AI 自愈诊断"] --> OLL
RUN["测试执行器"] --> PW
RUN --> CFG["Playwright 配置"]
```

**图表来源**
- [src/recorder/smart-recorder.js:6-12](file://src/recorder/smart-recorder.js#L6-L12)
- [src/recorder/smart-recorder-inject.js:1-10](file://src/recorder/smart-recorder-inject.js#L1-L10)
- [src/recorder/recorder-adapters.js:14-15](file://src/recorder/recorder-adapters.js#L14-L15)
- [src/recorder/captcha.js:10-14](file://src/recorder/captcha.js#L10-L14)
- [src/utils/locator-picker.js:6-9](file://src/utils/locator-picker.js#L6-L9)
- [src/utils/file-importer.js:12-16](file://src/utils/file-importer.js#L12-L16)
- [src/agents/test-generator.js:6-8](file://src/agents/test-generator.js#L6-L8)
- [src/agents/test-healer.js:14-15](file://src/agents/test-healer.js#L14-L15)
- [src/runner/index.js:11-16](file://src/runner/index.js#L11-L16)
- [playwright.config.ts:1-90](file://playwright.config.ts#L1-L90)
- [package.json:39-54](file://package.json#L39-L54)

**章节来源**
- [package.json:1-56](file://package.json#L1-L56)
- [playwright.config.ts:1-90](file://playwright.config.ts#L1-L90)

## 性能考虑
- 录制性能：通过注入脚本拦截事件，避免频繁 DOM 查询；合理设置等待策略，减少不必要的 waitForTimeout。
- 适配性能：EasyUI 与 gap-antd 适配器使用 DOM 特征快速检测，减少跨框架扫描成本。
- AI 性能：AI 生成与自愈诊断默认使用较低温度与较短超时，必要时可适当延长以提升质量。
- 执行性能：分批执行测试，避免一次性加载过多用例；启用并行与重试策略平衡稳定性与速度。

## 故障排查指南
- 录制失败：检查浏览器证书错误与 HTTPS 兼容模式；确认注入脚本已正确加载。
- 定位器失效：使用定位器工具验证定位器有效性；结合 ARIA 快照分析元素结构。
- 登录失败：检查登录页检测逻辑与认证状态；确认验证码识别流程。
- SPA 导航不稳定：使用路由增强模块生成 waitForURL；确保点击后等待导航完成。
- AI 诊断异常：检查 Ollama 服务健康状态；确认模型存在与可用。

**章节来源**
- [src/recorder/smart-recorder.js:46-61](file://src/recorder/smart-recorder.js#L46-L61)
- [src/utils/locator-picker.js:111-199](file://src/utils/locator-picker.js#L111-L199)
- [src/recorder/login-adapter.js:40-87](file://src/recorder/login-adapter.js#L40-L87)
- [src/recorder/route-handler.js:91-111](file://src/recorder/route-handler.js#L91-L111)
- [src/runner/index.js:313-324](file://src/runner/index.js#L313-L324)

## 结论
本智能录制器通过注入脚本与多框架适配器，实现了对复杂前端页面的稳定录制与回放。结合 AI 脚本生成与自愈诊断，显著提升了测试脚本的质量与维护效率。配合 Playwright 的强大生态，能够满足企业级自动化测试的需求。

## 附录
- 录制入口：npm run record
- 测试执行：npx playwright test
- 录屏录制：npm run screencast
- 定位器工具：npm run locate
- 元素库管理：在 tests 目录下维护元素库，支持搜索与替换

**章节来源**
- [package.json:6-28](file://package.json#L6-L28)
- [src/runner/index.js:649-708](file://src/runner/index.js#L649-L708)