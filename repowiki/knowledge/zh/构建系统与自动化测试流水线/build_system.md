## 1. 核心构建与执行体系
该项目采用 **Node.js + Playwright** 技术栈，通过 `npm` 脚本统一管理生命周期。核心构建逻辑分为两类：
- **常规测试执行**：基于 `playwright.config.ts` 配置，支持多浏览器（Chromium, Firefox, WebKit）并行测试、重试机制及全量产物采集（截图、视频、Trace）。
- **独立可执行文件 (SEA) 构建**：利用 Node.js 20+ 的 **Single Executable Applications (SEA)** 特性，结合 `esbuild` 打包与 `postject` 注入，将测试运行器 (`runner`) 和录制器 (`recorder`) 编译为 Windows 平台的 `.exe` 独立程序，实现零依赖分发。

## 2. 关键配置文件与脚本
- **`package.json`**：定义了完整的工程化命令，包括 `test:auto`（自动化批量执行）、`build:all`（双目标 SEA 构建）以及 `clean`（产物清理）。
- **`playwright.config.ts`**：全局测试中枢，配置了超时策略、认证状态复用 (`auth.json`)、自定义报告生成器路径以及浏览器启动参数（如禁用安全策略以适配内网环境）。
- **`scripts/build-sea.js`**：核心构建脚本，自动化完成“源码 Bundling -> Blob 生成 -> Node.exe 复制 -> Blob 注入”的复杂流程。
- **`scripts/run-tests.js`**：自动化测试调度器，解决 Windows 环境下中文文件名编码问题，并自动解析测试结果日志。
- **`.github/workflows/copilot-setup-steps.yml`**：CI 初始化流程，负责在 Ubuntu 环境中安装 Node.js 依赖及 Playwright 浏览器驱动。

## 3. 架构约定与设计决策
- **产物隔离**：测试报告按运行批次隔离存储在 `playback-reports/run-{timestamp}/` 目录下，包含步骤明细 (`steps.json`) 与截图，便于历史回溯与对比。
- **认证持久化**：通过 `globalSetup` 在测试前捕获并保存登录状态至 `auth.json`，避免在每个用例中重复执行登录操作，提升执行效率。
- **跨平台兼容处理**：在 `run-tests.js` 中针对 Windows 平台动态生成 UTF-8 编码的 `.bat` 临时文件来调用 `npx`，规避了 `cmd.exe` 处理中文路径时的乱码风险。
- **外部依赖排除**：在 SEA 构建过程中，显式排除了 `playwright`、`tesseract.js` 等大型原生模块，确保生成的 exe 体积可控且运行时能正确调用系统级浏览器。

## 4. 开发者规范
- **构建前置条件**：执行 `npm run build` 前需确保本地 Node.js 版本 >= 20，且已安装 `esbuild` 和 `postject`。
- **测试执行建议**：日常调试使用 `npm run test:ui` 或 `npm run test:debug`；批量回归测试应使用 `npm run test:auto` 以触发自动化日志记录。
- **产物管理**：定期运行 `npm run clean` 清理 `logs/`、`test-results/` 及历史报告，防止磁盘空间被大量截图和视频占用。
- **环境配置**：敏感信息（如 `BASE_URL`）应通过 `.env` 文件管理，严禁硬编码在 `playwright.config.ts` 中。