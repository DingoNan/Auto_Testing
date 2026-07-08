该仓库采用**基于 AI 的自愈（Self-Healing）与诊断驱动**的错误处理架构，而非传统的同步异常抛出/捕获模式。核心逻辑集中在测试执行失败后的**异步诊断、视觉分析与自动修复**流程中。

### 1. 核心策略：AI 驱动的闭环修复
系统不依赖硬编码的 `try-catch` 块来处理业务逻辑错误，而是通过 Playwright Reporter 捕获测试失败信号，触发 AI Agent 进行根因分析并生成修复代码。

*   **多模态诊断**：结合错误堆栈、页面 ARIA 快照（Accessibility Tree）、控制台日志以及**截图视觉分析**（本地 Ollama Vision 模型）来综合判断失败原因（如：定位器失效、元素遮挡、数据冲突、网络超时）。
*   **迭代式修复**：支持最多 3 轮的自动修复尝试。每轮修复后会自动重新执行测试验证，若失败则记录修复历史并进入下一轮，避免重复无效方案。
*   **精准定位器替换**：在全面重写代码前，优先尝试提取失败定位器并调用 AI 建议新定位器进行“微创”替换，降低修复风险。

### 2. 关键组件与文件
*   **`src/agents/test-healer.js`**：自愈核心引擎。负责捕获页面上下文（截图/ARIA/Logs），调用 LLM 进行诊断 (`diagnose`)，并生成修复代码 (`suggestFix`)。
*   **`src/reporter/custom-reporter.js`**：自定义报告器。在 `onTestEnd` 中拦截失败状态，提取错误消息并进行初步分类（超时、Strict Mode、Locator 失败等），为 AI 诊断提供结构化输入。
*   **`src/runner/index.js`**：执行控制器。包含 `autoRepairScript` 函数， orchestrates 备份、修复、验证和回滚流程。
*   **`src/utils/locator-picker.js`**：交互式调试工具。提供 `verifyLocator` 和 `pickWithContext`，允许开发者在失败上下文中手动选取或验证元素，辅助人工排查。
*   **`src/ollama/client.js`**：AI 客户端。封装了对本地 Ollama 和云端 DeepSeek 的请求，包含基础的超时处理和 JSON 解析错误捕获。

### 3. 错误分类与处理约定
*   **测试运行时错误**：由 Playwright 原生抛出，被 Custom Reporter 捕获。常见类型包括：
    *   `TimeoutError`：等待超时。
    *   `StrictModeViolation`：定位器匹配到多个元素。
    *   `LocatorNotFound`：元素不存在。
*   **AI 交互错误**：在 `src/ollama/client.js` 中，网络请求错误通过 Promise `reject` 传递，调用方需自行处理（如重试或降级）。
*   **文件系统错误**：在日志写入、报告生成等环节广泛使用 `try-catch` 包裹 `fs` 操作，确保辅助功能失败不影响主测试流程（Fail-safe）。

### 4. 开发者规范
*   **禁止静默吞没关键错误**：在工具类（如 Logger, FileImporter）中，非关键 IO 错误应记录日志但不中断流程；关键业务错误应抛出或返回明确的状态对象。
*   **利用 ARIA 快照**：在编写或调试测试时，应优先参考 ARIA 快照中的语义化信息（Role, Name）来构建定位器，以提高脚本的健壮性。
*   **修复历史感知**：AI 修复时会传入 `repairHistory`，开发者在手动介入时应参考历史记录，避免引入已验证无效的修改。