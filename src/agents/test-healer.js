/**
 * AI 测试自愈 Agent — 增强版（基于文章 2 的自动修复流水线）
 *
 * 完整流程：测试失败 → 截图 → 读页面 ARIA 结构 → 读控制台日志 →
 *           LLM 综合分析 → 生成修复方案 → 输出修复代码 → 写入文件
 *
 * 对比文章 2 的 MCP + Python 版本，本版使用：
 * - page.ariaSnapshot() 替代 MCP browser_snapshot（功能等价，更轻量）
 * - Ollama 本地 LLM 替代云端模型
 * - Node.js 替代 Python
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const OllamaClient = require('../ollama/client');

class TestHealerAgent {
  constructor() {
    this.ollama = new OllamaClient();
  }

  /**
   * 捕获失败时的页面上下文
   * @param {object} page - Playwright page 对象
   * @returns {Promise<object>} { screenshot, snapshot, consoleLogs, url }
   */
  async capturePageContext(page) {
    const context = {
      screenshot: null,
      snapshot: null,
      consoleLogs: [],
      url: page.url(),
    };

    // 1. 截图
    try {
      const screenshotPath = path.resolve(process.cwd(), 'logs', `failure_${Date.now()}.png`);
      const dir = path.dirname(screenshotPath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      await page.screenshot({ path: screenshotPath, fullPage: true });
      context.screenshot = screenshotPath;
      console.log(`[Healer] 截图已保存: ${screenshotPath}`);
    } catch (err) {
      console.log(`[Healer] 截图失败: ${err.message}`);
    }

    // 2. 捕获 ARIA 页面结构快照（代替 MCP browser_snapshot）
    try {
      const body = page.locator('body');
      context.snapshot = await body.ariaSnapshot();
      console.log(`[Healer] ARIA 快照获取成功 (${context.snapshot.length} 字符)`);
    } catch (err) {
      console.log(`[Healer] ARIA 快照获取失败: ${err.message}`);
    }

    // 3. 读取控制台日志
    try {
      context.consoleLogs = page._consoleMessages
        ? page._consoleMessages.slice(-50).map(m => m.text || String(m))
        : [];
      console.log(`[Healer] 控制台日志: ${context.consoleLogs.length} 条`);
    } catch {
      context.consoleLogs = [];
    }

    return context;
  }

  /**
   * 增强诊断：结合错误信息 + 页面结构 + 控制台日志综合分析
   * @param {object} failureInfo - 失败信息
   * @param {object} pageContext - 页面上下文（来自 capturePageContext）
   * @returns {Promise<object>} { rootCause, fixSuggestion, confidence, raw }
   */
  async diagnose(failureInfo, pageContext) {
    // ===== 步骤 0：截图视觉分析（云 AI 模式不支持 vision，仅本地 Ollama 模式可启用）=====
    let visionContext = '';
    if (!this.ollama._isCloudMode() && failureInfo.screenshotPath && fs.existsSync(failureInfo.screenshotPath)) {
      try {
        const imgBuffer = fs.readFileSync(failureInfo.screenshotPath);
        const base64 = imgBuffer.toString('base64');
        console.log('[Healer] 正在分析失败截图中的页面内容...');
        const visionResult = await this.ollama.vision(base64,
          '这是测试失败时的页面截图。请分析并回答：\n'
          + '1. 页面上是否有任何错误提示、弹窗、警告或失败消息？如果有，完整的错误文本是什么？\n'
          + '2. 页面当前显示的是什么内容？（弹窗/表单/列表页/空白页/加载中）\n'
          + '3. 是否有"编码重复"、"名称已存在"、"已存在"、"失败"、"错误"、"格式"等业务校验错误？\n'
          + '只返回你从截图中观察到的事实，不要推测。如果没有错误提示，请说明页面正常显示的内容。');
        visionContext = visionResult.response || '';
        if (visionContext.length > 0) {
          console.log('[Healer] 截图视觉分析完成，发现内容: ' + visionContext.substring(0, 100).replace(/\n/g, ' '));
        }
      } catch (err) {
        console.log('[Healer] 截图视觉分析不可用: ' + err.message);
      }
    } else if (this.ollama._isCloudMode() && failureInfo.screenshotPath) {
      console.log('[Healer] 云 AI 模式不支持视觉分析，使用增强文本诊断');
    }

    const systemPrompt = `你是一个 Playwright 测试诊断与修复专家。
分析测试失败信息，找出根本原因，并给出具体的修复建议。

## 常见失败原因（按概率排序）
1. 定位器失效 —— 页面元素的选择器变了，需要更新 getByRole/getByText/getByTestId
2. 等待不足 —— 页面未完全加载就操作，需要增加 waitForURL/waitForSelector
3. 元素被遮挡 —— Modal/Drawer/Popover 覆盖了目标元素，需要先关闭或 force:true
4. iframe 上下文问题 —— 元素在 iframe 内，需要先切换到 iframe
5. 认证过期 —— Cookie/Token 失效，需要重新捕获 auth.json
6. 网络超时 —— 请求响应慢，需要增加 timeout
7. **测试数据冲突 —— 新增/提交时编码、名称重复导致业务校验失败（如"编码重复"、"已存在"），需要更换测试数据**
8. 权限不足 —— 当前用户无操作权限，需要切换账号或检查角色
9. 前置条件未满足 —— 缺少必要的关联数据（如先创建父级菜单再创建子项）

## 关键诊断逻辑
- **截图视觉分析结果优先于文本错误消息**：如果 AI 视觉分析发现页面上有业务错误提示文本，以视觉结果为准
- 如果错误消息是"找不到成功提示"（如找不到"新增成功"），且最后一步操作是"提交/保存/确定"，
  强烈怀疑是服务端校验失败（编码重复、必填项校验等），而不是定位器问题
- 常见模式：点击"确定"后服务端返回"编码重复"→ 这是测试数据冲突，需要修改测试数据而非定位器

## 修复建议要求
- 给出具体的代码变更（哪个文件、哪一行、改成什么）
- 优先使用 getByRole/getByText 等语义化定位器
- 考虑添加适当的等待策略（waitForURL、waitForSelector）
- 如果元素被遮挡，建议使用 .first() 或 force: true
- 如果是测试数据冲突，建议使用含时间戳的唯一值，例如：\`Test0001_\${Date.now()}\`
- 注意：DOM 片段或 ARIA 快照中可能包含页面上的错误提示信息（如"编码重复"、"名称已存在"等），仔细检查这些文本以确定真实失败原因`;

    const promptParts = [
      '## 测试失败诊断',
      `测试名称: ${failureInfo.testName || '未知'}`,
      `错误消息: ${failureInfo.errorMessage || '未知'}`,
      `错误位置: ${failureInfo.errorLocation || '未知'}`,
    ];

    // 注入截图视觉分析结果（让 AI 看到页面上实际发生的情况）
    if (visionContext && visionContext.length > 0) {
      promptParts.push('\n## AI 截图视觉分析结果（基于失败时刻的截图）');
      promptParts.push('以下内容是 AI 视觉模型从失败截图中识别到的页面状态，请以此为主要依据分析失败原因：');
      promptParts.push(visionContext);
    } else {
      promptParts.push('（注意：截图视觉分析不可用，请仅基于错误消息和 ARIA 快照分析）');
    }

    if (pageContext) {
      if (pageContext.url) {
        promptParts.push(`失败 URL: ${pageContext.url}`);
      }
      if (pageContext.snapshot) {
        promptParts.push(`\n## 页面 ARIA 结构（当前实时状态）`);
        promptParts.push(pageContext.snapshot.substring(0, 3000));
      }
      if (pageContext.consoleLogs && pageContext.consoleLogs.length > 0) {
        promptParts.push(`\n## 控制台日志（最近的 ${Math.min(pageContext.consoleLogs.length, 20)} 条）`);
        promptParts.push(pageContext.consoleLogs.slice(-20).join('\n'));
      }
    }

    if (failureInfo.domSnippet) {
      promptParts.push('\n## DOM 片段（错误上下文，包含页面 ARIA 结构和文本）');
      promptParts.push(failureInfo.domSnippet.substring(0, 2000));
      // 提取页面可见文本（用于检测错误提示，如"编码重复"等）
      const pageTextMatch = failureInfo.domSnippet.match(/- text: ([^\n]+)/g);
      if (pageTextMatch) {
        const allTexts = pageTextMatch.map(function(m) { return m.replace('- text: ', '').trim(); }).filter(Boolean);
        if (allTexts.length > 0) {
          promptParts.push('\n## 页面可见文本（用于检测错误提示信息）');
          promptParts.push(allTexts.join('\n'));
        }
      }
    }

    // 注入测试源码（让 AI 看到实际代码，给出精确修复）
    if (failureInfo.errorLocation) {
      // 从 errorLocation 中提取文件路径（格式: "路径:行号" 或 "路径:"）
      let testFilePath = failureInfo.errorLocation.replace(/:\d*$/, '').trim();
      // 如果路径包含 .ai-backup- 标记，还原为原始文件名
      if (testFilePath.includes('.ai-backup-')) {
        testFilePath = testFilePath.replace(/\.ai-backup-\d+/, '');
      }
      try {
        if (fs.existsSync(testFilePath)) {
          const testSource = fs.readFileSync(testFilePath, 'utf8');
          promptParts.push('\n## 测试源码（AI 修复请基于此源码给出具体行级修改）');
          promptParts.push('文件: ' + testFilePath);
          promptParts.push('```typescript');
          promptParts.push(testSource);
          promptParts.push('```');
        }
      } catch (err) {
        // 静默失败，不影响主诊断
      }
    }

    promptParts.push('\n请分析失败原因，按以下格式输出：');
    promptParts.push('根本原因: [一句话说明]');
    promptParts.push('修复方案: [具体的代码变更]');
    promptParts.push('置信度: [高/中/低]');

    const result = await this.ollama.generate(promptParts.join('\n'), {
      system: systemPrompt,
      temperature: 0.3,
      maxTokens: 4096,
    });

    return this._parseDiagnosis(result.response);
  }

  /**
   * 自动修复流水线：捕获上下文 → 诊断 → 生成修复 → 返回结果
   * @param {object} page - Playwright page 对象（失败时的页面）
   * @param {object} failureInfo - 失败信息
   * @returns {Promise<object>} { diagnosis, fixSuggestion, pageContext }
   */
  async autoFix(page, failureInfo) {
    console.log('\n[Healer] 🔧 启动自动修复流水线...');

    // 步骤 1：捕获页面上下文
    console.log('[Healer] 步骤 1/3: 捕获失败页面上下文...');
    const pageContext = await this.capturePageContext(page);
    failureInfo.screenshotPath = pageContext.screenshot;

    // 步骤 2：AI 诊断
    console.log('[Healer] 步骤 2/3: AI 诊断失败原因...');
    const diagnosis = await this.diagnose(failureInfo, pageContext);

    console.log(`[Healer] 根本原因: ${diagnosis.rootCause}`);
    console.log(`[Healer] 修复建议: ${(diagnosis.fixSuggestion || '').substring(0, 200)}`);
    console.log(`[Healer] 置信度: ${diagnosis.confidence}`);

    // 步骤 3：如果提供了失败代码，生成具体修复
    let fixedCode = null;
    if (failureInfo.failedCode) {
      console.log('[Healer] 步骤 3/3: 生成修复代码...');
      fixedCode = await this.suggestFix(failureInfo.failedCode, diagnosis);
      if (fixedCode) {
        console.log('[Healer] ✅ 修复代码已生成');
      }
    }

    return { diagnosis, fixSuggestion: diagnosis.fixSuggestion, pageContext, fixedCode };
  }

  /**
   * 根据诊断结果生成修复后的代码
   * @param {string} currentCode - 当前失败的测试代码
   * @param {object} diagnosis - 诊断结果
   * @returns {Promise<string>} 修复后的代码
   */
  async suggestFix(currentCode, diagnosis) {
    const prompt = `以下 Playwright 测试代码运行时失败：

\`\`\`typescript
${currentCode}
\`\`\`

## 诊断结果
根本原因: ${diagnosis.rootCause}
修复方案: ${diagnosis.fixSuggestion}

## 要求
1. 基于诊断结果修复代码中的问题
2. 保持原有测试逻辑不变
3. 只修复导致失败的部分（定位器、等待策略、交互方式）
4. 使用语义化定位器（getByRole/getByText/getByTestId）
5. 输出完整的修复后代码

请输出修复后的完整代码，用 \`\`\`typescript 包裹。`;

    const result = await this.ollama.generate(prompt, {
      temperature: 0.2,
      maxTokens: 4096,
    });

    // 提取代码块
    const codeMatch = result.response.match(/```(?:typescript|ts)?\s*([\s\S]*?)```/);
    return codeMatch ? codeMatch[1].trim() : result.response.trim();
  }

  /**
   * 修复定位器（原有功能的增强版）
   * @param {string} currentSelector - 当前定位器
   * @param {string} pageHtml - 页面 HTML 片段
   * @returns {Promise<string>} 建议的新定位器
   */
  async suggestLocator(currentSelector, pageHtml) {
    const prompt = `当前定位器: ${currentSelector}

页面 HTML:
${pageHtml.substring(0, 3000)}

这个定位器导致元素查找失败，请基于页面 HTML 给出一个新的、更可靠的 Playwright 定位器。
使用 getByRole/getByText/getByLabel/getByPlaceholder/getByTestId 等语义化定位器。
只返回定位器代码，不要额外说明。`;

    const result = await this.ollama.generate(prompt, {
      temperature: 0.2,
      maxTokens: 1024,
    });

    return (result.response || '').trim();
  }

  // ============ 内部辅助 ============

  /**
   * 解析诊断结果
   */
  _parseDiagnosis(raw) {
    // 标准化：去除 Markdown 格式（**粗体**、## 标题），统一为"字段: 内容"的格式
    const normalized = raw
      .replace(/\*\*/g, '')
      .replace(/^##\s*(根本原因|修复方案|修复建议|置信度)\s*$/gm, (match, p1) => p1 + '：')
      .trim();

    const rootCauseMatch = normalized.match(/根本原因[：:]\s*(.+?)(?:\n|$)/);
    const fixMatch = normalized.match(/修复(?:方案|建议)[：:]\s*([\s\S]*?)(?:置信度[：:]|$)/);
    const confidenceMatch = normalized.match(/置信度[：:]\s*(\S+)/);

    return {
      raw,
      rootCause: rootCauseMatch ? rootCauseMatch[1].trim() : '无法确定',
      fixSuggestion: fixMatch ? fixMatch[1].trim() : '请手动检查',
      confidence: confidenceMatch ? confidenceMatch[1] : '中等',
    };
  }
}

module.exports = TestHealerAgent;
