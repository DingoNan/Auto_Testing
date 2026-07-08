## 1. 系统/方法概述
本项目是一个 **AI 驱动的自动化测试编排平台**，其核心逻辑位于后端（Node.js）和测试执行层（Playwright），**不包含传统意义上的用户交互型前端应用**（如 React/Vue SPA）。因此，不存在全局的 CSS 方法论（如 BEM）、组件库（如 Ant Design）或设计令牌系统。

然而，项目包含一个 **自生成的 HTML 测试报告模块** (`src/reporter`)，该模块通过 JavaScript 动态生成包含内联 CSS 的 HTML 文件，用于展示测试结果、截图和错误分析。这是项目中唯一涉及“前端样式”的部分。

## 2. 关键文件与位置
- **核心报告生成器**: `src/reporter/report-generator.js`
  - 负责生成自定义 HTML 报告，包含所有内联 CSS 样式。
  - 定义了报告的视觉结构、颜色体系和响应式布局。
- **对比报告生成器**: `src/reporter/compare-generator.js`
  - 用于生成多次运行结果的对比报告，同样采用内联 CSS 方案。
- **Playwright 原生报告**: `playwright-report/`
  - 由 Playwright 框架自动生成，使用其内置的样式和资源（位于 `playwright-report/trace/assets/`），项目未对其进行定制。

## 3. 架构与约定
### 3.1 样式实现方式
- **内联 CSS (Inline Styles)**: 所有自定义报告的样式均直接嵌入在 HTML 的 `<style>` 标签中，由 `report-generator.js` 中的模板字符串生成。
- **无外部依赖**: 不依赖任何 CSS 预处理器（Sass/Less）或外部样式表文件，确保报告文件是自包含的（self-contained），便于离线查看和分享。

### 3.2 视觉设计规范
- **色彩体系**:
  - **成功/通过**: `#10b981` (Emerald Green)
  - **失败/错误**: `#ef4444` (Red)
  - **主要/强调**: `#6366f1` (Indigo)
  - **背景色**: `#f0f2f5` (Light Gray)
  - **卡片背景**: `#ffffff` (White)
  - **文本色**: `#1e293b` (Dark Slate)
- **布局策略**:
  - 采用 **卡片式设计 (Card-based Layout)**，每个测试用例或统计项作为一个独立卡片。
  - 使用 **CSS Grid** 和 **Flexbox** 进行响应式布局，适配不同屏幕宽度。
  - 最大容器宽度限制为 `1200px`，居中显示。
- **字体**:
  - 使用系统字体栈: `-apple-system, 'Segoe UI', Roboto, sans-serif`，确保在各平台上的原生渲染效果。

### 3.3 交互设计
- **折叠/展开**: 测试用例详情支持点击标题折叠/展开，通过简单的 JavaScript 切换 CSS 类名 (`collapsed`) 实现。
- **悬停效果**: 卡片和按钮包含轻微的 `hover` 状态变化（如背景色变深、阴影增加）。

## 4. 开发者指南
- **修改报告样式**: 如需调整报告视觉效果，请直接修改 `src/reporter/report-generator.js` 中的 `buildHTML` 函数内的 `<style>` 模板字符串。
- **保持一致性**: 若新增其他 HTML 输出功能（如对比报告），请复用现有的色彩变量和布局模式，以保持视觉一致性。
- **避免外部依赖**: 为保持报告文件的便携性，严禁引入外部 CSS 文件或 CDN 链接。
- **响应式适配**: 所有新增强样式需考虑移动端适配，利用 `@media` 查询调整网格列数和字体大小。