# AI修复API

<cite>
**本文引用的文件**
- [src/runner/index.js](file://src/runner/index.js)
- [src/agents/test-healer.js](file://src/agents/test-healer.js)
- [src/ollama/client.js](file://src/ollama/client.js)
- [src/utils/logger.js](file://src/utils/logger.js)
- [src/utils/locator-picker.js](file://src/utils/locator-picker.js)
- [scripts/optimize-locators.js](file://scripts/optimize-locators.js)
- [playwright.config.ts](file://playwright.config.ts)
- [package.json](file://package.json)
- [tests/UC-XT-12-02-内设机构管理-增删改查.spec.ts](file://tests/UC-XT-12-02-内设机构管理-增删改查.spec.ts)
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
本文件面向“AI修复API”的使用者与维护者，系统化阐述 autoRepairScript() 方法的完整实现与使用方式。内容涵盖：
- 方法参数说明（specFile、failureInfo、logFilePath、baseDir）
- 修复轮次控制机制与最大轮次限制
- 备份文件管理策略与回滚机制
- 定位器替换策略与全量修复生成
- AI诊断与修复的核心流程：文件备份、诊断分析、定位器优先替换、全量修复生成、验证执行
- 修复历史记录、错误处理与故障排除
- 集成示例与最佳实践

## 项目结构
本项目围绕 Playwright 测试框架与本地/云端 LLM（Ollama/DeepSeek）构建了“AI自愈”能力，关键目录与文件如下：
- runner：测试执行与AI修复编排入口
- agents：AI诊断与修复代理（TestHealerAgent）
- ollama：AI客户端封装（本地Ollama与云端DeepSeek）
- utils：日志、定位器选取与优化等工具
- scripts：定位器优化与批量处理脚本
- tests：示例测试用例
- 配置：Playwright与项目脚本配置

```mermaid
graph TB
subgraph "运行器"
R["src/runner/index.js"]
end
subgraph "AI代理"
H["src/agents/test-healer.js"]
end
subgraph "AI客户端"
C["src/ollama/client.js"]
end
subgraph "工具"
L["src/utils/logger.js"]
P["src/utils/locator-picker.js"]
O["scripts/optimize-locators.js"]
end
subgraph "测试与配置"
T["tests/*.spec.ts"]
PC["playwright.config.ts"]
PJ["package.json"]
end
R --> H
H --> C
R --> L
R --> PC
R --> T
P --> R
O --> R
PJ --> R
```

图表来源
- [src/runner/index.js:108-310](file://src/runner/index.js#L108-L310)
- [src/agents/test-healer.js:17-329](file://src/agents/test-healer.js#L17-L329)
- [src/ollama/client.js:15-533](file://src/ollama/client.js#L15-L533)
- [src/utils/logger.js:11-101](file://src/utils/logger.js#L11-L101)
- [src/utils/locator-picker.js:13-794](file://src/utils/locator-picker.js#L13-L794)
- [scripts/optimize-locators.js:1-238](file://scripts/optimize-locators.js#L1-L238)
- [playwright.config.ts:1-90](file://playwright.config.ts#L1-L90)
- [package.json:1-56](file://package.json#L1-L56)

章节来源
- [src/runner/index.js:108-310](file://src/runner/index.js#L108-L310)
- [src/agents/test-healer.js:17-329](file://src/agents/test-healer.js#L17-L329)
- [src/ollama/client.js:15-533](file://src/ollama/client.js#L15-L533)
- [src/utils/logger.js:11-101](file://src/utils/logger.js#L11-L101)
- [src/utils/locator-picker.js:13-794](file://src/utils/locator-picker.js#L13-L794)
- [scripts/optimize-locators.js:1-238](file://scripts/optimize-locators.js#L1-L238)
- [playwright.config.ts:1-90](file://playwright.config.ts#L1-L90)
- [package.json:1-56](file://package.json#L1-L56)

## 核心组件
- autoRepairScript(specFile, failureInfo, logFilePath, baseDir)
  - 修复轮次控制：最多3轮，逐轮尝试定位器优先替换与全量修复
  - 备份与回滚：每轮开始前备份原文件，失败或达到最大轮次时恢复
  - 诊断与修复：通过 TestHealerAgent 调用 Ollama/DeepSeek 生成修复建议
  - 验证执行：可选地重新执行测试验证修复效果
- TestHealerAgent
  - 捕获页面上下文（截图、ARIA快照、控制台日志）
  - 增强诊断：结合视觉分析、错误消息、ARIA结构与源码生成诊断
  - 修复建议：基于诊断生成具体代码修复
- OllamaClient
  - 统一本地Ollama与云端DeepSeek的调用接口
  - 健康检查、模型可用性判断、文本/视觉生成
- Logger
  - 统一日志管理，支持文件轮转与AI交互详情记录
- 定位器工具
  - 定位器优先级与优化建议
  - 交互式定位器选取与替换

章节来源
- [src/runner/index.js:110-310](file://src/runner/index.js#L110-L310)
- [src/agents/test-healer.js:27-329](file://src/agents/test-healer.js#L27-L329)
- [src/ollama/client.js:15-533](file://src/ollama/client.js#L15-L533)
- [src/utils/logger.js:11-101](file://src/utils/logger.js#L11-L101)
- [src/utils/locator-picker.js:13-794](file://src/utils/locator-picker.js#L13-L794)
- [scripts/optimize-locators.js:17-32](file://scripts/optimize-locators.js#L17-L32)

## 架构总览
AI修复API的整体流程由“运行器”编排，调用“AI代理”进行诊断与修复，底层通过“AI客户端”访问本地或云端LLM。

```mermaid
sequenceDiagram
participant Runner as "运行器<br/>src/runner/index.js"
participant Healer as "AI代理<br/>TestHealerAgent"
participant Ollama as "AI客户端<br/>OllamaClient"
participant FS as "文件系统"
participant PW as "Playwright"
Runner->>FS : "备份原文件.ai-backup-时间戳"
Runner->>Healer : "构造 TestHealerAgent()"
Runner->>Healer : "diagnose(failureInfo, pageContext)"
Healer->>Ollama : "generate(prompt, options)"
Ollama-->>Healer : "诊断结果"
Healer-->>Runner : "诊断对象"
Runner->>Runner : "定位器优先替换可选"
alt "未命中定位器替换"
Runner->>Healer : "suggestFix(currentCode, diagnosis)"
Healer->>Ollama : "generate(prompt)"
Ollama-->>Healer : "修复代码"
Healer-->>Runner : "修复代码"
Runner->>FS : "写入修复后的代码"
end
Runner->>PW : "可选：重新执行测试验证"
PW-->>Runner : "验证输出"
Runner->>FS : "根据结果决定回滚或保留"
```

图表来源
- [src/runner/index.js:110-310](file://src/runner/index.js#L110-L310)
- [src/agents/test-healer.js:75-241](file://src/agents/test-healer.js#L75-L241)
- [src/ollama/client.js:362-410](file://src/ollama/client.js#L362-L410)

## 详细组件分析

### autoRepairScript() 方法详解
- 方法签名与参数
  - specFile：待修复的测试脚本绝对路径（.spec.ts）
  - failureInfo：失败信息对象，包含测试名称、错误消息、错误位置、截图路径、DOM片段等
  - logFilePath：日志文件路径
  - baseDir：项目根目录，用于创建临时配置与执行测试
- 修复轮次控制
  - 最大轮次：3轮
  - 每轮开始打印轮次信息并记录日志
  - 若某轮生成的修复代码与原文件相同或为空，则判定为无效修复并跳出
- 备份与回滚
  - 每轮开始前复制原文件为 .ai-backup-时间戳.spec.ts
  - 若异常或达到最大轮次，将原文件内容写回，恢复至初始状态
- 诊断与修复
  - 首次诊断：若未提供诊断，先进行诊断（传入修复历史，避免重复无效方案）
  - 定位器优先替换：尝试基于页面上下文与错误位置进行定位器替换
  - 全量修复：若定位器替换未命中，临时提升LLM超时（300秒）生成修复代码
- 验证执行
  - 用户可选择验证修复后脚本
  - 通过创建临时 Playwright 配置，执行指定测试文件
  - 收集输出并更新 failureInfo（如提取最新错误消息）

```mermaid
flowchart TD
Start(["进入 autoRepairScript"]) --> Init["初始化轮次与诊断变量<br/>设置最大轮次=3"]
Init --> Loop{"轮次 < 最大轮次？"}
Loop --> |否| MaxRounds["达到最大轮次<br/>恢复原文件并结束"]
Loop --> |是| Backup["备份原文件为 .ai-backup-时间戳"]
Backup --> FirstDiagnose{"是否已有诊断？"}
FirstDiagnose --> |否| Diagnose["调用 TestHealerAgent.diagnose()"]
FirstDiagnose --> |是| SkipDiagnose["跳过诊断"]
Diagnose --> LocatorReplace["尝试定位器优先替换"]
SkipDiagnose --> LocatorReplace
LocatorReplace --> TargetedApplied{"定位器替换是否命中？"}
TargetedApplied --> |是| Verify["询问是否验证修复"]
TargetedApplied --> |否| FullFix["生成全量修复代码临时提升超时"]
FullFix --> Write["写入修复后的代码"]
Write --> Verify
Verify --> Choice{"用户选择验证？"}
Choice --> |否| End(["结束"])
Choice --> |是| ReRun["创建临时配置并重新执行测试"]
ReRun --> Collect["收集输出并更新 failureInfo"]
Collect --> NextRound["记录本轮修复历史并进入下一轮"]
NextRound --> Loop
MaxRounds --> End
```

图表来源
- [src/runner/index.js:110-310](file://src/runner/index.js#L110-L310)

章节来源
- [src/runner/index.js:110-310](file://src/runner/index.js#L110-L310)

### TestHealerAgent 诊断与修复
- 页面上下文捕获
  - 截图：保存失败截图
  - ARIA快照：使用 page.locator('body').ariaSnapshot() 获取页面结构
  - 控制台日志：截取最近若干条日志
- 增强诊断
  - 本地模式支持视觉分析（OCR/视觉模型）
  - 云端模式降级为文本诊断
  - 综合错误消息、ARIA结构、控制台日志与测试源码生成诊断
- 修复建议
  - suggestFix：基于诊断生成具体修复代码
  - suggestLocator：针对失效定位器给出替代建议
- 自动修复流水线
  - capturePageContext → diagnose → suggestFix → 返回结果

```mermaid
classDiagram
class TestHealerAgent {
+constructor()
+capturePageContext(page) object
+diagnose(failureInfo, pageContext) object
+autoFix(page, failureInfo) object
+suggestFix(currentCode, diagnosis) string
+suggestLocator(currentSelector, pageHtml) string
-_parseDiagnosis(raw) object
}
class OllamaClient {
+checkHealth() object
+generate(prompt, options) object
+vision(imageBase64, prompt) object
}
TestHealerAgent --> OllamaClient : "使用"
```

图表来源
- [src/agents/test-healer.js:17-329](file://src/agents/test-healer.js#L17-L329)
- [src/ollama/client.js:15-533](file://src/ollama/client.js#L15-L533)

章节来源
- [src/agents/test-healer.js:27-329](file://src/agents/test-healer.js#L27-L329)
- [src/ollama/client.js:285-410](file://src/ollama/client.js#L285-L410)

### OllamaClient 健康检查与模型可用性
- 模式切换：本地Ollama或云端DeepSeek
- 健康检查：checkHealth 返回可用性、模型存在性与消息
- 文本/视觉生成：generate、vision 统一封装
- 超时与流式：支持超时设置与流式回调

章节来源
- [src/ollama/client.js:285-410](file://src/ollama/client.js#L285-L410)
- [src/ollama/client.js:418-530](file://src/ollama/client.js#L418-L530)

### 定位器替换策略与优化
- 定位器优先级映射：data-test(getByTestId) > role(getByRole) > text/label(getByText/getByLabel) > placeholder(getByPlaceholder) > CSS > XPath
- 交互式定位器选取：支持 pickFromPage/pickOnExistingPage，返回标准化定位器
- 定位器替换：在 .spec.ts 中替换旧定位器为新定位器
- 批量优化：扫描 .spec.ts 文件，统计各类低质量定位器并给出建议

章节来源
- [src/utils/locator-picker.js:13-794](file://src/utils/locator-picker.js#L13-L794)
- [scripts/optimize-locators.js:17-32](file://scripts/optimize-locators.js#L17-L32)
- [scripts/optimize-locators.js:89-110](file://scripts/optimize-locators.js#L89-L110)

## 依赖关系分析
- 运行器依赖
  - TestHealerAgent：用于诊断与修复
  - Logger：统一日志输出与轮转
  - Playwright：创建临时配置并执行测试
- AI代理依赖
  - OllamaClient：统一访问本地/云端LLM
- 工具依赖
  - 定位器工具：辅助定位器替换与优化
  - 批量优化脚本：定位器健康度评估与建议

```mermaid
graph LR
Runner["src/runner/index.js"] --> Healer["src/agents/test-healer.js"]
Runner --> Logger["src/utils/logger.js"]
Runner --> PWConf["playwright.config.ts"]
Healer --> Ollama["src/ollama/client.js"]
Runner --> Locator["src/utils/locator-picker.js"]
Runner --> Optimize["scripts/optimize-locators.js"]
Runner --> Tests["tests/*.spec.ts"]
```

图表来源
- [src/runner/index.js:108-310](file://src/runner/index.js#L108-L310)
- [src/agents/test-healer.js:17-329](file://src/agents/test-healer.js#L17-L329)
- [src/ollama/client.js:15-533](file://src/ollama/client.js#L15-L533)
- [src/utils/logger.js:11-101](file://src/utils/logger.js#L11-L101)
- [src/utils/locator-picker.js:13-794](file://src/utils/locator-picker.js#L13-L794)
- [scripts/optimize-locators.js:1-238](file://scripts/optimize-locators.js#L1-L238)
- [playwright.config.ts:1-90](file://playwright.config.ts#L1-L90)

章节来源
- [src/runner/index.js:108-310](file://src/runner/index.js#L108-L310)
- [src/agents/test-healer.js:17-329](file://src/agents/test-healer.js#L17-L329)
- [src/ollama/client.js:15-533](file://src/ollama/client.js#L15-L533)
- [src/utils/logger.js:11-101](file://src/utils/logger.js#L11-L101)
- [src/utils/locator-picker.js:13-794](file://src/utils/locator-picker.js#L13-L794)
- [scripts/optimize-locators.js:1-238](file://scripts/optimize-locators.js#L1-L238)
- [playwright.config.ts:1-90](file://playwright.config.ts#L1-L90)

## 性能考量
- LLM超时控制
  - 定位器替换阶段：常规超时
  - 全量修复阶段：临时提升至300秒，平衡修复质量与等待时间
- 日志与文件IO
  - 备份文件每次轮次写入，建议定期清理历史备份
  - Logger支持文件大小轮转，避免日志过大
- 测试验证
  - 通过临时配置仅运行单个测试文件，减少无关干扰
  - 可选择是否带界面执行，平衡调试与效率

## 故障排除指南
- AI服务不可用
  - 使用 checkAIService 或 OllamaClient.checkHealth() 检查可用性
  - 本地模式需确保Ollama服务已启动且模型存在
  - 云端模式需配置API密钥与基础URL
- 修复无效或未生成代码
  - 若返回代码与原文件相同，表示AI未生成有效修复，会记录警告并跳出
  - 建议检查失败信息完整性（错误消息、错误位置、截图、ARIA快照）
- 定位器替换失败
  - 确认页面上下文与错误位置信息准确
  - 可使用定位器优化脚本与交互式选取工具辅助
- 回滚与备份
  - 出错或达到最大轮次时会自动恢复原文件
  - 建议保留备份文件以便人工比对差异

章节来源
- [src/runner/index.js:313-324](file://src/runner/index.js#L313-L324)
- [src/agents/test-healer.js:75-206](file://src/agents/test-healer.js#L75-L206)
- [src/ollama/client.js:285-343](file://src/ollama/client.js#L285-L343)

## 结论
autoRepairScript() 提供了稳健的AI驱动测试脚本修复能力，具备轮次控制、备份回滚、定位器优先替换与全量修复生成等机制。配合 TestHealerAgent 的增强诊断与 OllamaClient 的统一接口，可在本地或云端LLM环境下高效完成自动化修复。建议在CI/CD中谨慎启用自动验证，并结合定位器优化与交互式选取工具持续提升稳定性。

## 附录

### 使用示例（集成AI修复功能）
- 基本调用
  - 准备 failureInfo（包含测试名称、错误消息、错误位置、截图路径等）
  - 准备 logFilePath 与 baseDir
  - 调用 autoRepairScript(specFile, failureInfo, logFilePath, baseDir)
- 示例流程
  - 读取测试失败输出，构造 failureInfo
  - 调用 autoRepairScript 进行修复
  - 选择是否验证修复并重新执行测试
  - 根据验证结果决定保留或回滚

章节来源
- [src/runner/index.js:110-310](file://src/runner/index.js#L110-L310)
- [tests/UC-XT-12-02-内设机构管理-增删改查.spec.ts:1-147](file://tests/UC-XT-12-02-内设机构管理-增删改查.spec.ts#L1-L147)