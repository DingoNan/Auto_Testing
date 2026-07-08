## 1. 核心架构概述
该项目采用**多层级、多源融合**的配置管理模式，通过环境变量（`.env`）、静态 JSON 配置文件（`config/default.json`）以及框架原生配置（`playwright.config.ts`）实现运行时参数的灵活控制。系统支持本地 Ollama 与云端 DeepSeek AI 服务的无缝切换，并具备完善的日志轮转与认证状态管理机制。

## 2. 配置层级与优先级
配置加载遵循以下优先级顺序：
1. **环境变量 (Environment Variables)**：最高优先级，通过 `dotenv` 库在应用启动时注入。用于存储敏感信息（如 API Key）、环境差异参数（如 `BASE_URL`）及动态开关（如 `CLOUD_AI_ENABLED`）。
2. **Playwright 框架配置 (`playwright.config.ts`)**：负责测试执行层面的全局设定，包括浏览器上下文、超时时间、重试策略及报告输出路径。它直接读取 `process.env` 中的变量。
3. **应用默认配置 (`config/default.json`)**：提供业务逻辑的基准参数，如 AI 模型温度、录制器视口尺寸、FFmpeg 转换设置等。这些值通常在代码中作为 `process.env` 缺失时的兜底（Fallback）。
4. **AI 提示词模板体系 (`prompt-templates/index.json`)**：定义了 AI 生成测试用例时的项目上下文、默认 System Prompt 及场景化模板映射，属于“语义配置”层。
5. **智能体编排配置 (`opencode.json`)**：定义 GitHub Copilot/OpenCode 智能体的行为模式、可用工具集及关联的 Prompt 文件路径。

## 3. 关键配置模块详解

### 3.1 环境变量管理 (`.env`)
- **敏感信息管理**：`DEEPSEEK_API_KEY` 等密钥严禁硬编码，必须通过 `.env` 注入。
- **AI 服务切换**：通过 `CLOUD_AI_ENABLED=true/false` 决定 `OllamaClient` 是调用本地 `OLLAMA_HOST` 还是云端 `DEEPSEEK_API_BASE`。
- **认证复用**：`AUTH_STORAGE_PATH` 指定 Playwright 认证状态文件（`auth.json`）的路径，实现登录态跨用例共享。

### 3.2 静态配置 (`config/default.json`)
- **目录规范**：统一定义了 `tests`, `logs`, `specs`, `reports` 等核心目录的相对路径，确保工程结构的一致性。
- **性能调优**：包含 `ai.timeout` (120s), `runner.retries` (1次), `ffmpeg.timeout` (300s) 等影响执行稳定性的关键阈值。

### 3.3 动态配置加载逻辑
- **Logger 模块**：`src/utils/logger.js` 在实例化时优先读取 `process.env.LOG_LEVEL` 和 `LOG_DIR`，若不存在则回退到 `config/default.json` 或代码默认值。
- **OllamaClient**：`src/ollama/client.js` 构造函数中实现了复杂的三元表达式逻辑：`options.host || process.env.OLLAMA_HOST || 'http://localhost:11434'`，确保了配置的灵活性。

## 4. 开发者规范与最佳实践
1. **敏感数据隔离**：所有密码、API Key 必须放入 `.env` 并加入 `.gitignore`。提交代码前务必检查是否泄露。
2. **配置兜底原则**：在编写新模块时，应遵循 `Options > Env Var > Default Config > Hardcoded Fallback` 的取值链，避免直接硬编码魔法数字。
3. **认证状态维护**：定期运行 `npm run capture-auth` 更新 `auth.json`。若 `auth.json` 超过 24 小时未更新，`global-setup.js` 会发出警告。
4. **模板扩展**：新增业务场景时，应在 `prompt-templates/` 下新增 `.md` 文件，并在 `index.json` 中注册，以便 AI 自动匹配生成策略。