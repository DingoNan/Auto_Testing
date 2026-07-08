## 1. 系统概述
本项目采用**自研轻量级日志模块** (`src/utils/logger.js`)，未引入第三方日志框架（如 Winston/Pino）。该模块支持多实例化、按模块分文件存储、自动轮转及控制台彩色输出，并针对 AI 交互场景提供了专用的结构化记录方法。

## 2. 核心实现与关键文件
- **核心类**: `src/utils/logger.js` - 定义了 `Logger` 类，封装了文件 I/O、日志级别过滤和格式化逻辑。
- **配置来源**: 优先读取构造函数参数，其次回退到环境变量 (`.env`)：
  - `LOG_DIR`: 日志根目录（默认 `logs/`）。
  - `LOG_LEVEL`: 最低记录级别（默认 `DEBUG`）。
  - `LOG_MAX_SIZE`: 单文件最大字节数（默认 10MB）。
- **主要使用方**:
  - `src/ollama/client.js`: 记录 AI 模型调用详情（Prompt/Response）。
  - `src/recorder/index.js`: 记录录制流程状态与诊断信息。
  - `src/runner/index.js`: 记录测试执行批次、失败诊断及修复过程。

## 3. 架构设计与约定
### 3.1 日志文件组织
- **命名规范**: `{moduleName}_{ISO-Timestamp}.log`。例如：`ai-client_2026-06-27T03-07-30-663Z.log`。
- **物理隔离**: 不同模块（如 `recorder`, `test-generator`, `runner`）拥有独立的日志文件，便于排查特定子系统的故障。
- **自动轮转**: 当文件大小超过 `LOG_MAX_SIZE` 时，系统会自动创建新的时间戳文件继续写入，防止单文件过大。

### 3.2 日志级别与输出
- **级别定义**: `DEBUG (0) < INFO (1) < WARN (2) < ERROR (3)`。
- **双重输出**: 
  - **文件**: 纯文本格式，包含完整的时间戳、级别、模块名和消息。
  - **控制台**: 启用 ANSI 颜色码（Debug: 青色, Info: 绿色, Warn: 黄色, Error: 红色），提升开发调试体验。

### 3.3 AI 交互专用日志
- **方法**: `logger.logAI(prompt, response, model)`。
- **触发条件**: 仅在 `LOG_LEVEL` 为 `DEBUG` 时生效。
- **内容结构**: 详细记录模型名称、Prompt 长度、Response 长度以及完整的交互文本，用于审计 AI 决策过程及调试提示词工程。

## 4. 开发者规范
1. **实例化**: 在每个模块顶部通过 `new Logger({ moduleName: 'your-module' })` 创建独立实例。
2. **级别选择**: 
   - 使用 `info` 记录关键流程节点（如“录制开始”、“测试通过”）。
   - 使用 `error` 记录异常堆栈或业务阻断错误。
   - 使用 `debug` 记录详细的中间变量或 AI 原始报文。
3. **环境配置**: 在生产或 CI 环境中，建议通过 `.env` 将 `LOG_LEVEL` 设置为 `INFO` 或 `WARN` 以减少磁盘 I/O 并隐藏敏感的 AI Prompt 细节。
4. **禁止直接使用 console**: 除非在极早期的初始化脚本中，否则应统一调用 Logger 实例，以确保日志能持久化到 `logs/` 目录。