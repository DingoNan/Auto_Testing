/**
 * AI 测试脚本生成 Agent
 * 根据自然语言描述生成 Playwright 测试脚本
 * 支持 ARIA Snapshot 页面结构感知 (Playwright 1.59+)
 */
const OllamaClient = require('../ollama/client');
const { chromium } = require('playwright');
const Logger = require('../utils/logger');

const logger = new Logger({ moduleName: 'test-generator' });

class TestGeneratorAgent {
  constructor() {
    this.ollama = new OllamaClient();
  }

  /**
   * 抓取页面 ARIA 快照，用于 AI 理解页面结构
   * @param {string} url - 目标页面 URL
   * @returns {Promise<{snapshot: string, title: string}>}
   */
  async capturePageStructure(url) {
    logger.info('正在抓取页面 ARIA 快照: ' + url)
    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({
      viewport: { width: 1920, height: 1080 },
    });
    try {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForLoadState('networkidle');
      const title = await page.title();
      const body = page.locator('body');
      // Playwright 1.60+ boxes 选项: 为每个元素附加 [box=x,y,w,h] 空间位置
      // 使 AI 能理解元素的布局关系（如"登录按钮在表单右下角"）
      const snapshot = await body.ariaSnapshot({ boxes: true });

      // 同时捕获 iframe 内部结构
      var iframeSnapshots = [];
      var frames = page.frames();
      for (var fi = 0; fi < frames.length; fi++) {
        var f = frames[fi];
        if (f !== page.mainFrame()) {
          try {
            var fSnapshot = await f.locator('body').ariaSnapshot({ boxes: true });
            iframeSnapshots.push({ url: f.url().substring(0, 200), snapshot: fSnapshot.substring(0, 2000) });
          } catch (e) {
            // 跨域 iframe 无法访问
          }
        }
      }

      logger.info('ARIA 快照获取成功 (' + snapshot.length + ' 字符, ' + iframeSnapshots.length + ' 个 iframe)');
      return { snapshot: snapshot, title: title, iframes: iframeSnapshots };
    } catch (err) {
      logger.warn('ARIA 快照抓取失败: ' + err.message)
      return { snapshot: null, title: '' };
    } finally {
      await browser.close();
    }
  }

  /**
   * 根据需求描述生成 Playwright 测试脚本或 PO 类
   * @param {string} description - 测试需求自然语言描述
   * @param {object} options - 可选参数 { url, auth, outputType }
   * @param {string} options.outputType - 'test' (测试脚本) / 'po' (PO类) / 'auto' (自动)
   * @returns {Promise<object>} { script, filePath, snapshot }
   */
  async generate(description, options = {}) {
    const { url, auth, outputType = 'auto' } = options;

    // 如果有 URL，抓取页面结构
    let pageStructure = null;
    if (url) {
      pageStructure = await this.capturePageStructure(url);
    }

    // 构建 System Prompt（含 ARIA 快照上下文）
    const systemPrompt = `你是一个 Playwright 自动化测试专家。
请根据用户描述生成完整的 Playwright TypeScript 测试代码。

## 定位器优先级规则（重要）
按照以下优先级使用定位器，生成最高质量的代码：
1. getByTestId('...') — 最稳定，优先使用（如果页面有 data-test 属性）
2. getByRole('button', { name: '...' }) — 语义化定位，可访问性友好
3. getByText('...') / getByLabel('...') — 文本直观定位
4. getByPlaceholder('...') — 输入框占位符定位
5. page.locator('css-selector') — CSS 选择器兜底
6. XPath — 避免使用

## 输出类型
${outputType === 'po' || (outputType === 'auto' && url) ? `生成完整的 Page Object 类代码，包含：
- 定位器属性（get 方法）
- load() 方法
- 根据页面元素推断的业务操作方法

## 严格约束（非常重要）
- 只输出纯 PO 类代码，禁止混入测试脚本代码
- 禁止输出 import { test, expect } from '@playwright/test'
- 禁止输出 test('...', async ({ page }) => { ... }) 测试块
- 只输出 export class / class 定义及其相关方法` : `生成完整的测试脚本代码，包含：
- import { test, expect } from '@playwright/test'
- test.use({ storageState }) 如果需要登录
- 使用语义化定位器
- 包含必要的 expect 断言
- 添加清晰的中文注释`}

只输出 TypeScript 代码，不要包含额外说明。`;

    // 构建用户 Prompt
    const promptParts = [
      `## 测试需求`,
      description,
    ];

    if (url) {
      promptParts.push(`\n## 目标页面`);
      promptParts.push(`URL: ${url}`);
    }

    if (pageStructure && pageStructure.snapshot) {
      promptParts.push(`\n## 页面标题`);
      promptParts.push(pageStructure.title || 'N/A');
      promptParts.push(`\n## 页面 ARIA 结构快照`);
      promptParts.push(`以下是目标页面的可访问性树结构（含每个元素的 bounding box 坐标），反映了页面上所有可交互元素及其空间位置：`);
      promptParts.push('```');
      promptParts.push(pageStructure.snapshot.substring(0, 4000)); // 限制长度
      promptParts.push('```');
      promptParts.push(`\n请基于以上页面结构，为每个交互元素生成最优定位器。`);
    }

    if (auth) {
      promptParts.push(`\n需要登录认证（测试前执行 seed.spec.ts 生成 auth.json，复用认证状态）`);
    }

    promptParts.push(`\n请生成可直接运行的 TypeScript 代码。`);

    const prompt = promptParts.join('\n');

    const result = await this.ollama.generate(prompt, {
      system: systemPrompt,
      temperature: 0.2,
      maxTokens: 8192,
    });

    var parsed = this._parseScript(result.response);

    // PO 模式：过滤混入的测试脚本代码
    if (outputType === 'po' && parsed.script) {
      parsed.script = this._filterPOOutput(parsed.script);
    }

    return {
      ...parsed,
      snapshot: pageStructure?.snapshot,
    };
  }

 /**
   * 判断测试用例是否为 API 测试（仅 API 调用，无需页面 UI）
   */
  _isApiTestCase(tc) {
    var apiKeywords = ['POST ', 'GET ', 'PUT ', 'DELETE ', 'API', 'http://', 'https://', 'token', 'Bearer'];
    // UI 操作关键词——如果步骤中包含这些词，说明是页面操作测试，不是纯 API 测试
    var uiKeywords = ['打开浏览器', '点击', '输入', '选择', '页面跳转', '导航到', '滚动', 'hover',
                     '拖拽', '上传', '下载', '切换', '滚动到', '选取', '勾选'];
    var allSteps = tc.steps.join(' ').toLowerCase();

    // 调试日志
    console.log('[DEBUG _isApiTestCase] id=' + tc.id + ', steps=' + JSON.stringify(tc.steps) + ', allSteps=' + allSteps.substring(0, 100));

    // UI 关键词覆盖：步骤中有浏览器操作描述则视为 UI 测试
    for (var ui = 0; ui < uiKeywords.length; ui++) {
      var kw = uiKeywords[ui].toLowerCase();
      if (allSteps.indexOf(kw) !== -1) {
        console.log('[DEBUG _isApiTestCase] 命中 UI 关键词: "' + uiKeywords[ui] + '"');
        return false;
      }
    }

    for (var ai = 0; ai < apiKeywords.length; ai++) {
      var akw = apiKeywords[ai].toLowerCase();
      if (allSteps.indexOf(akw) !== -1) {
        console.log('[DEBUG _isApiTestCase] 命中 API 关键词: "' + apiKeywords[ai] + '"');
        return true;
      }
    }

    console.log('[DEBUG _isApiTestCase] 未命中任何关键词，默认返回 false (UI)');
    return false;
  }

  /**
   * 从测试步骤中提取反引号包裹的字面值，作为"必须使用"的真实数据
   * 例如："输入 `admin`" → "admin"
   */
  _extractStepValues(steps) {
    var values = [];
    var seen = {};
    for (var i = 0; i < steps.length; i++) {
      var matches = steps[i].match(/`([^`]+)`/g);
      if (matches) {
        for (var j = 0; j < matches.length; j++) {
          var val = matches[j].replace(/`/g, '').trim();
          // 跳过纯变量名（如 {token}）
          if (val.indexOf('{') !== -1 || val.indexOf('}') !== -1) continue;
          // 跳过纯 CSS/选择器内容
          if (val.indexOf('.') !== -1 && val.indexOf(' ') === -1 && val.length > 20) continue;
          if (!seen[val]) {
            seen[val] = true;
            values.push(val);
          }
        }
      }
    }
    return values;
  }

  /**
   * 检测并清理 AI 生成脚本中的占位符数据
   * 查找 'your_xxx', 'placeholder' 等模式并替换为实际数据或警告
   */
  _sanitizePlaceholders(script, envData) {
    if (!script) return script;

    var placeholderPatterns = [
      /'your_\w+'/gi,
      /'your-\w+'/gi,
      /'placeholder'/gi,
      /'your\s+\w+'/gi,
      /'test_\w+'/gi,
      /\/\/\s*替换为.+$/gm,
    ];

    var hasPlaceholder = false;
    var cleaned = script;

    for (var p = 0; p < placeholderPatterns.length; p++) {
      var match = cleaned.match(placeholderPatterns[p]);
      if (match) {
        hasPlaceholder = true;
        // 用已知的测试数据替换
        if (envData && envData.credentials && envData.credentials.length >= 2) {
          cleaned = cleaned.replace(/'your_username'/gi, "'" + envData.credentials[0] + "'");
          cleaned = cleaned.replace(/'your_password'/gi, "'" + envData.credentials[1] + "'");
          cleaned = cleaned.replace(/'your-username'/gi, "'" + envData.credentials[0] + "'");
          cleaned = cleaned.replace(/'your-password'/gi, "'" + envData.credentials[1] + "'");
        }
      }
    }

    if (hasPlaceholder) {
      logger.warn('AI 输出含占位符，已尝试自动替换。请检查脚本确认数据正确。')
    }
    return cleaned;
  }

  /**
   * 根据结构化测试用例生成 Playwright 测试脚本
   * @param {object} tc - 解析后的测试用例 { id, title, steps[], expected[] }
   * @param {object} options - { url, auth, pageStructure, skipSnapshot, envData }
   * @returns {Promise<object>} { script, filePath }
   */
  async generateFromTestCase(tc, options = {}) {
    const { url, auth, pageStructure: cachedStructure, skipSnapshot, envData } = options;

    // 判断是否为 API 测试用例（无需页面 UI）
    var isApiOnly = this._isApiTestCase(tc);

    // 获取页面结构：优先使用缓存，否则抓取（API 测试跳过）
    let pageStructure = null;
    if (cachedStructure) {
      pageStructure = cachedStructure;
    } else if (url && !skipSnapshot && !isApiOnly) {
      pageStructure = await this.capturePageStructure(url);
    }

    // 构建步骤文本
    const stepsText = tc.steps.map(function(s, i) { return (i + 1) + '. ' + s; }).join('\n');
    const expectedText = tc.expected.join('\n');

    // === 提取必须使用的真实数据 ===
    var stepValues = this._extractStepValues(tc.steps);
    var requiredData = [];
    if (stepValues.length > 0) {
      requiredData.push('以下值直接从测试步骤中提取，必须原样使用（禁止替换或修改）：');
      stepValues.forEach(function(v) { requiredData.push('  - "' + v + '"'); });
    }
    if (envData && envData.credentials && envData.credentials.length >= 2) {
      requiredData.push('');
      requiredData.push('系统测试账号：');
      requiredData.push('  - 账号: "' + envData.credentials[0] + '"');
      requiredData.push('  - 密码: "' + envData.credentials[1] + '"');
    }
    if (envData && envData.testData && envData.testData.length > 0) {
      requiredData.push('');
      requiredData.push('测试数据表（可供参考）：');
      envData.testData.forEach(function(d) {
        if (d.account) requiredData.push('  - 账号: "' + d.account + '" / 密码: "' + d.password + '"');
      });
    }

    var systemPrompt = '你是一个 Playwright 自动化测试专家。\n'
      + '请根据测试用例生成完整的 Playwright TypeScript 测试代码。\n\n';

    if (isApiOnly) {
      systemPrompt += '## 测试类型: API 测试\n'
        + '此测试用例为纯 API 测试，不需要页面 UI 操作。\n'
        + '使用 page.request.post() / page.request.get() 进行 HTTP 请求。\n'
        + '不需要 import { test, expect } 之外的库。\n\n';
    } else {
     systemPrompt += '## 测试类型: UI 操作测试\n'
        + '此测试用例需要在浏览器中执行页面操作，使用 Playwright 的 UI 方法：\n'
        + '- 导航: page.goto(url) / page.waitForURL(pattern)\n'
        + '- 等待: page.waitForLoadState(\'networkidle\')，**禁止使用 page.waitForTimeout()**\n'
        + '- 输入: page.getByPlaceholder(...).fill(value) / page.getByLabel(...).fill(value)\n'
        + '- 点击: page.getByRole(\'button\', { name: \'...\' }).click() / page.getByText(\'...\').click()\n'
        + '- 选择: page.getByRole(\'combobox\').selectOption(value)\n'
        + '**禁止使用 page.request.post() / page.request.get() 等 API 方式，这是一个 UI 测试。**\n\n'
        + '## Playwright 1.60+ 新特性利用\n'
        + '本系统已集成 Playwright 1.60+ 的 ariaSnapshot({ boxes: true }) 功能，\n'
        + '已为目标页面抓取了含 bounding box 坐标的 ARIA 可访问性树结构（见下文 "页面 ARIA 结构快照" 部分）。\n'
        + '请充分利用此结构信息：\n'
        + '- 从 ARIA 树中提取每个元素的 role、name、坐标，生成精准的 getByRole 定位器\n'
        + '- 对于表格、树、列表等复合组件，利用 ARIA 树中的层次关系选择正确元素\n'
        + '- 坐标信息可辅助判断元素在页面上的顺序和可见性\n\n'
        + '## 定位器优先级规则\n'
        + '1. getByRole(...) — 语义化定位，优先使用（充分利用 ARIA 树信息）\n'
        + '2. getByTitle(...) / getByRole(\'link\', ...) — title 属性或 <a> 链接文本定位（菜单项首选，精确唯一）\n'
        + '3. getByText(...) — 文本定位（⚠️ 页面中文本可能重复，使用后必须加 .first() 防止 strict mode 报错）\n'
        + '4. getByLabel(...) / getByPlaceholder(...) — 表单字段标签定位\n'
        + '5. page.locator(...) — CSS 选择器兜底\n\n'
        + '## 禁止使用的写法（违反则代码不合格）\n'
        + '- **禁止使用 text=xxx 选择器**（如 text=\'添加\'），用 getByText / getByRole 代替\n'
        + '- **禁止直接 page.click(\'input[...]\')**，先用 getByPlaceholder / getByLabel 定位后再 .click()\n'
        + '- **禁止 page.waitForTimeout(N)**，用 page.waitForLoadState / page.waitForURL 代替\n'
        + '- **禁止 page.fill(\'input[...]\', value)**，先用 getByPlaceholder / getByLabel 定位后再 .fill()\n'
        + '- **禁止 getByText(...) 不带 .first()** — 页面文本常重复，必须 getByText(...).first()\n'
        + '- **禁止在 iframe 内容元素上直接用 page.getBy...** — 必须通过 frameLocator 或 contentFrame 访问\n\n'
        + '## 页面交互注意事项\n'
        + '- 登录操作后，必须用 page.waitForURL() 或 page.waitForLoadState() 等待页面跳转完成\n'
        + '- 菜单树/侧栏导航中，如果目标菜单项在折叠的子菜单下，需要先点击父级菜单项展开\n'
        + '- 点击操作优先用 getByRole(\'button\', { name: \'...\' }) 或 getByTitle(\'...\')，避免使用 getByText(...) 导致多匹配\n'
        + '- 某些框架（如 EasyUI）用 `<a>` 标签模拟按钮，此时按钮的 role 是 \'link\' 而非 \'button\'，应当优先从 ARIA 树判断实际 role\n'
        + '- 如果点击元素会打开新页签/弹窗（如 target=\"_blank\"），使用 await Promise.all([ page.waitForEvent(\'popup\'), ...click() ]) 捕获新页面\n'
        + '- 优先使用 getByTitle() 定位菜单项（title 属性通常比文本更稳定）\n'
        + '- 避免使用可能动态变化的 ID（如 _easyui_textbox_input20），优先用 role/name/title 等稳定属性\n'
        + '- 如果使用 getByText(...) 命中多个元素，必须用 .first() 取第一个或 .filter() 增加过滤条件\n\n'
        + '## iframe 处理规则（重要）\n'
        + '注意：页面导航后（如点击打开新页签/弹窗），新页面中可能包含 iframe 内嵌内容。\n'
        + 'iframe 内部的元素必须通过以下方式访问：\n'
        + '- 使用 page.frameLocator(\'#iframeId\') 获取 iframe 定位器，然后在其上执行 .getByRole() /.locator() 等操作\n'
        + '- 或者 page.locator(\'#iframeId\').contentFrame() 获取 iframe 的 Frame 对象\n'
        + '- 示例: page.frameLocator(\'#iframe8\').getByRole(\'link\', { name: \'添加\' }).click()\n'
        + '- **绝对不能直接在 page 上操作 iframe 内部的元素**\n\n';
    }

    systemPrompt += '## 生成规则（严格遵守）\n'
      + '- 操作顺序必须严格遵循测试步骤\n'
      + '- 必须包含预期结果的 expect 断言\n'
      + '- 添加清晰的中文注释\n'
      + '- **以下「必须使用的测试数据」中的值必须原样出现在代码中，禁止替换为 your_xxx 等占位符**\n'
      + '- 如果是 API 请求，URL、请求体中的值必须与测试步骤完全一致\n'
      + '- 只输出 TypeScript 代码，不要包含额外说明';

    var promptParts = [
      '## 测试用例: ' + tc.title,
      '',
      '### 操作步骤',
      stepsText,
    ];

    if (expectedText && expectedText.trim()) {
      promptParts.push('');
      promptParts.push('### 预期结果');
      promptParts.push(expectedText);
    }

    // 注入"必须使用的测试数据"块（关键改进）
    if (requiredData.length > 0) {
      promptParts.push('');
      promptParts.push('## 必须使用的测试数据（违反此规则的代码将被视为无效）');
      promptParts.push(requiredData.join('\n'));
    }

    if (url && !isApiOnly) {
      promptParts.push('');
      promptParts.push('## 目标页面');
      promptParts.push('URL: ' + url);
    }

    if (pageStructure && pageStructure.snapshot && !isApiOnly) {
      promptParts.push('');
      promptParts.push('## 页面标题');
      promptParts.push(pageStructure.title || 'N/A');
      promptParts.push('');
      promptParts.push('## 页面 ARIA 结构快照');
      promptParts.push(pageStructure.snapshot.substring(0, 4000));

      // 注入 iframe 内部结构（如果有）
      if (pageStructure.iframes && pageStructure.iframes.length > 0) {
        promptParts.push('');
        promptParts.push('## iframe 内部结构（共 ' + pageStructure.iframes.length + ' 个）');
        for (var ifi = 0; ifi < pageStructure.iframes.length; ifi++) {
          var ifr = pageStructure.iframes[ifi];
          promptParts.push('### iframe #' + (ifi + 1) + ' (URL: ' + ifr.url + ')');
          promptParts.push(ifr.snapshot);
        }
        promptParts.push('');
        promptParts.push('**注意：页面上有 iframe 内嵌元素。与这些元素交互时，必须先通过 .contentFrame() 或 .frameLocator() 进入对应 iframe 才能操作。**');
      }
    }

    if (auth) {
      promptParts.push('');
      promptParts.push('需要登录认证（使用 auth.json 复用认证状态）');
    }

    promptParts.push('');
    promptParts.push('请生成可直接运行的 TypeScript 代码。');

    const prompt = promptParts.join('\n');

    try {
      const result = await this.ollama.generate(prompt, {
        system: systemPrompt,
        temperature: 0.2,
        maxTokens: 8192,
      });

      var parsed = this._parseScript(result.response);

      // 后处理：清理占位符
      if (parsed.script) {
        parsed.script = this._sanitizePlaceholders(parsed.script, envData);
      }

      // 后校验：UI 测试生成了 API 代码→ 警告并尝试用 AI 重新生成（最多重试 1 次）
      if (parsed.script && !isApiOnly && /page\.request\.(post|get|put|delete|fetch)\(/.test(parsed.script)) {
        logger.warn('⚠️ AI 生成了 API 风格的代码，但该测试用例被分类为 UI 测试，尝试重新生成...');
        try {
          // 在 prompt 中追加更强的警告
          const retryPrompt = prompt + '\n\n## ⚠️ 重要修正\n**此测试用例需要浏览器页面操作，必须使用 page.goto() 导航页面，使用 fill()/click() 操作元素。禁止使用 page.request.post() 等 API 调用方式。**';
          const retryResult = await this.ollama.generate(retryPrompt, {
            system: systemPrompt,
            temperature: 0.1, // 更低的温度，减少随机性
            maxTokens: 8192,
          });
          parsed = this._parseScript(retryResult.response);
          if (parsed.script && /page\.request\.(post|get|put|delete|fetch)\(/.test(parsed.script)) {
            logger.warn('⚠️ 重试后 AI 仍然生成了 API 代码，将保留最后一次结果（可能需要手动修正）');
          } else {
            logger.info('✅ 重试成功，AI 已生成正确的 UI 操作代码');
          }
        } catch (retryErr) {
          logger.error('重试生成失败: ' + retryErr.message);
        }
      }

      // 后校验：页面上有 iframe 但生成的代码没有用到 contentFrame / frameLocator 时报警
      if (parsed.script && !isApiOnly && pageStructure && pageStructure.iframes && pageStructure.iframes.length > 0) {
        if (!/contentFrame|frameLocator|content\(\)/.test(parsed.script)) {
          logger.warn('⚠️ 页面包含 ' + pageStructure.iframes.length + ' 个 iframe，但生成代码未使用 frameLocator/contentFrame。如果回放失败请检查是否需要 iframe 操作。');
        }
      }

      return {
        ...parsed,
        snapshot: pageStructure?.snapshot,
      };
    } catch (err) {
      logger.error('生成失败: ' + err.message)
      return { script: null, raw: null };
    }
  }

  /**
   * 从 LLM 响应中提取脚本代码
   */
  _parseScript(raw) {
    // 尝试提取代码块
    const codeBlockRegex = /```(?:typescript|ts)?\s*[\s\S]*?```/g;
    const matches = raw.match(codeBlockRegex);

    if (matches) {
      const code = matches.map(m =>
        m.replace(/```(?:typescript|ts)?/g, '').replace(/```/g, '').trim()
      ).join('\n\n');
      return { script: code, raw };
    }

    return { script: raw, raw };
  }

  /**
   * 过滤 PO 类输出中的测试脚本代码（AI 可能混入 test 块）
   * @param {string} script - 原始脚本内容
   * @returns {string} 过滤后的纯 PO 类代码
   */
  _filterPOOutput(script) {
    var lines = script.split('\n');
    var cleanLines = [];
    var inTestBlock = false;

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];

      // 检测 test 块开始：test('...', async ({ page }) => {
      if (/^\s*test\(/.test(line) && /\)\s*=>\s*\{/.test(line)) {
        inTestBlock = true;
        continue;
      }

      // 检测 test 块结束：});
      if (inTestBlock && /^\s*\}\)/.test(line)) {
        inTestBlock = false;
        continue;
      }

      // 跳过 test 块内的内容
      if (inTestBlock) continue;

      // 跳过 test 相关的 import
      if (/^import\s+\{[^}]*test[^}]*\}\s+from/.test(line)) continue;

      cleanLines.push(line);
    }

    return cleanLines.join('\n');
  }

  /**
   * 将生成的脚本保存到 tests 目录
   * @param {string} script - 测试脚本内容
   * @param {string} name - 脚本名称（不含扩展名）
   * @param {object} options - 可选参数 { outputType }
   * @param {string} options.outputType - 'test' (.spec.ts) / 'po' (.po.ts)
   * @returns {string} 保存路径
   */
  async saveScript(script, name, options = {}) {
    const fs = require('fs');
    const p = require('path');
    const testsDir = p.resolve(process.cwd(), 'tests');

    if (!fs.existsSync(testsDir)) {
      fs.mkdirSync(testsDir, { recursive: true });
    }

    var outputType = options.outputType || 'test';
    var ext = outputType === 'po' ? '.po.ts' : '.spec.ts';
    const fileName = `${name}${ext}`;
    const filePath = p.join(testsDir, fileName);
    fs.writeFileSync(filePath, script, 'utf-8');
    var typeLabel = outputType === 'po' ? 'PO 类' : '测试脚本';
    logger.info(typeLabel + '已保存: ' + filePath)
    return filePath;
  }

  // ============================================================
  // 双层引擎：从精确记录生成脚本（零 Token 模式）
  // ============================================================

  /**
   * 从精确的操作步骤记录生成 Playwright 脚本
   * 输入已明确的操作序列，直接转换为代码，无需 AI 参与
   *
   * @param {Array<{action: string, locator: string, value?: string, description?: string}>} steps
   * @param {object} [options]
   * @param {string} [options.url] - 目标页面 URL
   * @param {boolean} [options.useAI=false] - 当步骤复杂时是否降级使用 AI
   * @param {string} [options.testName] - 测试名称
   * @returns {Promise<string>} 完整的 Playwright TypeScript 脚本
   */
  async generateFromRecordedSteps(steps, options = {}) {
    const { url, useAI = false, testName } = options;

    // 如果启用 AI 或步骤不含有效定位器，降级到 AI 模式
    if (useAI || steps.some(s => !s.locator && s.action !== 'navigate')) {
      return this._generateFromStepsWithAI(steps, options);
    }

    // 零 Token 模式：直接生成代码
    const scriptLines = [];
    scriptLines.push("import { test, expect } from '@playwright/test';");
    scriptLines.push('');

    if (url) {
      scriptLines.push(`const TEST_URL = '${url}';`);
      scriptLines.push('');
    }

    const testTitle = testName || '测试流程';
    scriptLines.push(`test('${testTitle}', async ({ page }) => {`);

    if (url) {
      scriptLines.push('  await page.goto(TEST_URL);');
      scriptLines.push('  await page.waitForLoadState(\'networkidle\');');
      scriptLines.push('');
    }

    for (const step of steps) {
      if (step.description) {
        scriptLines.push(`  // ${step.description}`);
      }

      switch (step.action) {
        case 'navigate':
          scriptLines.push(`  await page.goto('${step.value || url}');`);
          scriptLines.push('  await page.waitForLoadState(\'networkidle\');');
          break;
        case 'click':
          if (step.locator) scriptLines.push(`  await page.${step.locator}.click();`);
          break;
        case 'fill':
          if (step.locator && step.value !== undefined) scriptLines.push(`  await page.${step.locator}.fill('${step.value}');`);
          break;
        case 'press':
          if (step.locator && step.value) scriptLines.push(`  await page.${step.locator}.press('${step.value}');`);
          break;
        case 'selectOption':
          if (step.locator && step.value) scriptLines.push(`  await page.${step.locator}.selectOption('${step.value}');`);
          break;
        case 'check':
          if (step.locator) scriptLines.push(`  await page.${step.locator}.check();`);
          break;
        case 'hover':
          if (step.locator) scriptLines.push(`  await page.${step.locator}.hover();`);
          break;
        case 'waitForUrl':
          if (step.value) scriptLines.push(`  await page.waitForURL('${step.value}');`);
          break;
        case 'waitForTimeout':
          scriptLines.push(`  await page.waitForTimeout(${step.value || 1000});`);
          break;
        case 'expectVisible':
          if (step.locator) scriptLines.push(`  await expect(page.${step.locator}).toBeVisible();`);
          break;
        case 'expectHidden':
          if (step.locator) scriptLines.push(`  await expect(page.${step.locator}).toBeHidden();`);
          break;
        case 'expectText':
          if (step.locator && step.value) scriptLines.push(`  await expect(page.${step.locator}).toHaveText('${step.value}');`);
          break;
        case 'expectUrl':
          if (step.value) scriptLines.push(`  await expect(page).toHaveURL('${step.value}');`);
          break;
        default:
          return this._generateFromStepsWithAI(steps, options);
      }
    }

    scriptLines.push('});');
    scriptLines.push('');

    return scriptLines.join('\n');
  }

  /**
   * 使用 AI 从操作记录生成脚本（降级模式）
   * 严格遵循"禁止修改定位器和测试数据"原则
   */
  async _generateFromStepsWithAI(steps, options) {
    const { url, testName } = options;
    const stepsJson = JSON.stringify(steps, null, 2);

    const systemPrompt = '你是一个 Playwright 自动化测试专家。\n'
      + '根据提供的操作步骤记录生成完整的 Playwright TypeScript 测试代码。\n\n'
      + '## 严格约束（非常重要）\n'
      + '- **禁止修改任何已提供的定位器**\n'
      + '- **禁止修改测试数据** — 输入值必须原样使用\n'
      + '- **禁止添加虚构的定位器或页面元素**\n'
      + '- 只添加：中文注释、expect 断言、wait 等待\n'
      + '- 如果缺少某些步骤的定位器，根据步骤描述内容合理补充\n'
      + '- 只输出 TypeScript 代码，不要包含额外说明';

    const promptParts = [
      '## 操作步骤记录', '```json', stepsJson, '```',
    ];
    if (url) { promptParts.push('', '## 目标页面', 'URL: ' + url); }
    if (testName) { promptParts.push('', '## 测试名称', testName); }
    promptParts.push('', '请生成可直接运行的 TypeScript 代码。');

    const result = await this.ollama.generate(promptParts.join('\n'), {
      system: systemPrompt,
      temperature: 0.1,
      maxTokens: 8192,
    });

    var parsed = this._parseScript(result.response);
    return parsed.script || result.response;
  }

  // ============================================================
  // 定位器修复建议（失败回退 LLM 模式）
  // ============================================================

  /**
   * 当定位器执行失败时，结合页面 ARIA 快照给出修复建议
   *
   * @param {string} failedLocator - 失败的定位器表达式
   * @param {string|object} pageSnapshot - 当前页面的 ARIA 快照或 URL
   * @returns {Promise<Array<{locator: string, confidence: number, reason: string}>>}
   */
  async suggestLocatorFix(failedLocator, pageSnapshot) {
    let snapshot = pageSnapshot;
    if (typeof pageSnapshot === 'string' && (pageSnapshot.startsWith('http://') || pageSnapshot.startsWith('https://'))) {
      const structure = await this.capturePageStructure(pageSnapshot);
      snapshot = structure.snapshot;
      if (!snapshot) {
        return [{ locator: failedLocator, confidence: 0, reason: '无法访问目标页面' }];
      }
    }

    if (!snapshot) {
      return [{ locator: failedLocator, confidence: 0, reason: '缺少页面快照，无法分析' }];
    }

    const snapshotStr = typeof snapshot === 'string' ? snapshot : snapshot.snapshot || '';
    const systemPrompt = '你是一个 Playwright 定位器修复专家。\n'
      + '只输出 JSON 数组，不要包含任何其他内容。';

    const prompt = '## 失败的定位器\n```\n' + failedLocator + '\n```\n\n'
      + '## 当前页面 ARIA 快照\n```\n' + snapshotStr.substring(0, 6000) + '\n```\n\n'
      + '请从 ARIA 快照中找到与目标元素最匹配的节点，输出备选定位器列表。\n'
      + '格式（只输出 JSON 数组）：\n'
      + '```json\n'
      + '[\n'
      + '  { "locator": "page.getByRole(\\"button\\", { name: \\"登录\\" })", "confidence": 0.95, "reason": "唯一匹配的登录按钮" }\n'
      + ']\n```\n\n'
      + '最多 5 个候选，按置信度排序；无法匹配则输出 []';

    try {
      const result = await this.ollama.generate(prompt, {
        system: systemPrompt,
        temperature: 0.1,
        maxTokens: 4096,
      });

      var suggestions = this._parseLocatorSuggestions(result.response);
      return suggestions || [];
    } catch (err) {
      logger.error('定位器修复分析失败: ' + err.message);
      return [{ locator: failedLocator, confidence: 0, reason: 'AI 分析异常: ' + err.message }];
    }
  }

  /**
   * 解析 AI 返回的定位器建议列表
   */
  _parseLocatorSuggestions(response) {
    try {
      var jsonMatch = response.match(/\[[\s\S]*?\]/);
      if (jsonMatch) {
        var parsed = JSON.parse(jsonMatch[0]);
        if (Array.isArray(parsed)) {
          return parsed.map(s => ({
            locator: s.locator || '',
            confidence: typeof s.confidence === 'number' ? s.confidence : 0,
            reason: s.reason || '',
          })).filter(s => s.locator && s.confidence > 0);
        }
      }
    } catch (e) {
      try {
        var fixed = response.replace(/'/g, '"').replace(/,([\s]*[\]\}])/g, '$1');
        var parsed = JSON.parse(fixed.match(/\[[\s\S]*?\]/)[0]);
        if (Array.isArray(parsed)) {
          return parsed.map(s => ({
            locator: s.locator || '',
            confidence: typeof s.confidence === 'number' ? s.confidence : 0,
            reason: s.reason || '',
          })).filter(s => s.locator && s.confidence > 0);
        }
      } catch (e2) { /* 两次都失败 */ }
    }
    return null;
  }
}

module.exports = TestGeneratorAgent;
