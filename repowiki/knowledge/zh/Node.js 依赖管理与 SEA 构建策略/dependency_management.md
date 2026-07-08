## 1. 依赖管理系统
该项目采用 **npm** 作为标准的包管理工具，配合 **package-lock.json** (lockfileVersion 3) 实现依赖版本的严格锁定。所有第三方库均通过公共 NPM 仓库（registry.npmjs.org）获取，未配置私有源或 Vendor 目录。

### 核心依赖分类
- **测试引擎**: `playwright` (^1.60.0) 和 `@playwright/test` (^1.60.0) 是项目的核心，负责浏览器自动化与测试执行。
- **AI 与 OCR**: `tesseract.js` (^6.0.1) 用于图像识别，配合自定义的 AI Agent 逻辑（位于 `src/agents`）。
- **数据处理**: `xlsx` (^0.18.5) 处理 Excel 用例导入导出，`fast-xml-parser` 处理 XML 数据。
- **开发工具链**: 
  - `esbuild`: 用于在构建独立可执行文件（SEA）时快速打包依赖。
  - `nexe`: 提供传统的 Node.js 应用打包方案（作为 SEA 的备选）。
  - `postject`: 用于将打包后的 Blob 注入到 Node.js 运行时中，生成单文件 exe。
  - `@playwright/mcp`: 集成 Model Context Protocol，支持 AI 智能体交互。

## 2. 版本控制与锁定
- **语义化版本**: `package.json` 中使用 `^` 前缀（如 `^1.60.0`），允许次版本号的自动更新，但在 CI/CD 或团队协作中，`package-lock.json` 确保了所有环境安装的依赖树完全一致。
- **Alpha 版本依赖**: 注意到 `@playwright/mcp` 依赖了特定 alpha 版本的 `playwright-core` (`1.61.0-alpha-...`)，这表明项目紧跟 Playwright 的最新实验性功能，可能存在一定的稳定性风险，需关注官方正式版的迭代。

## 3. 工程化构建与依赖剥离
项目采用了 **Node.js SEA (Single Executable Applications)** 技术将应用打包为独立的 `.exe` 文件（`test_runner.exe`, `script_recorder.exe`）。

### 构建流程中的依赖处理
在 `scripts/build-sea.js` 中，定义了明确的**外部依赖（External Dependencies）**策略：
```javascript
--external:playwright 
--external:playwright-core 
--external:@playwright/test 
--external:tesseract.js 
--external:sharp
```
- **剥离重型二进制**: Playwright 和 Tesseract.js 包含大量的二进制文件和浏览器驱动，不适合直接打包进 SEA 的 Blob 中。构建脚本将它们标记为 `external`，意味着生成的 exe 在运行时仍需依赖本地 `node_modules` 中这些库的存在，或者需要在部署环境中预装。
- **轻量级打包**: 业务逻辑代码（`src/` 下的 JS 文件）通过 `esbuild` 打包进 exe，实现了业务代码的二进制化保护与简化分发。

## 4. 开发者规范
1. **依赖安装**: 必须使用 `npm install` 以确保 `package-lock.json` 同步更新。禁止手动修改 `node_modules`。
2. **版本升级**: 升级 Playwright 时需同步检查 `@playwright/test` 和 `@playwright/mcp` 的版本兼容性，特别是涉及浏览器二进制文件的更新，需运行 `npx playwright install`。
3. **构建产物**: 运行 `npm run build` 生成的 exe 文件并非完全“零依赖”，在目标机器上仍需确保 Node.js 环境（如果 SEA 未完全静态链接）或必要的 `node_modules` 文件夹（针对被 external 的库）存在。
4. **环境隔离**: 项目通过 `.env` 和 `dotenv` 管理运行时配置，不将敏感信息（如认证状态 `auth.json`）纳入版本控制，但依赖的配置结构需在团队间保持一致。