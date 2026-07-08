/**
 * 定位器智能选取工具 — 增强版
 * 封装 Playwright 1.59+ 的 pickLocator() + normalize() API
 * 增加: 认证上下文、连续选取、定位器验证、元素库持久化
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const readline = require('readline');

const LIBRARY_PATH = path.join(process.cwd(), 'element-library.json');

class LocatorPicker {
  /**
   * 交互式选取模式 - 从页面点击选取元素
   * @param {string} url - 目标页面 URL
   * @param {object} options
   * @param {boolean} options.headless - 是否无头模式
   * @param {number} options.timeout - 页面加载超时
   * @param {string|null} options.authFile - auth.json 路径（登录态恢复）
   * @returns {Promise<object>} { locators: Array, url: string }
   */
  async pickFromPage(url, options = {}) {
    const { headless = false, timeout = 30000, authFile = null } = options;

    const browser = await chromium.launch({ headless });
    const contextOpts = { viewport: { width: 1920, height: 1080 }, ignoreHTTPSErrors: true };
    if (authFile && fs.existsSync(authFile)) {
      contextOpts.storageState = authFile;
      console.log(`🔑 已加载认证状态: ${authFile}`);
    }
    const context = await browser.newContext(contextOpts);
    const page = await context.newPage();

    try {
      await page.goto(url, { waitUntil: 'networkidle', timeout });
      console.log(`\n✅ 页面已加载: ${url}`);

      // 检测是否仍处于登录页（auth.json 可能已过期）
      const isLogin = await this._isLoginPage(page);
      if (isLogin) {
        console.log('  ⚠️  检测到页面为登录页，认证状态可能已失效');
        console.log('  💡 尝试重新加载页面以恢复会话...');
        await page.waitForTimeout(1000);
        await page.reload({ waitUntil: 'networkidle', timeout });
        const stillLogin = await this._isLoginPage(page);
        if (stillLogin) {
          console.log('  ⚠️  重新加载后仍为登录页，请重新捕获认证状态 (npm run capture-auth)');
        }
      }

      const locators = [];
      let keepPicking = true;

      while (keepPicking) {
        console.log('\n👉 在浏览器窗口中点击要选取的元素...');
        console.log('   (按 Esc 取消当前选取)');

        try {
          const loc = await page.pickLocator();
          const normalized = await loc.normalize();
          const normalizedStr = String(normalized);
          const analysis = this._analyzeLocator(normalizedStr);

          const entry = {
            selector: String(loc),
            normalized: normalizedStr,
            priority: analysis.priority,
            type: analysis.type,
            recommended: analysis.recommended,
          };

          console.log(`\n  ✅ 已选取: ${entry.normalized}`);
          console.log(`     类型: ${entry.type} (优先级 ${entry.priority})`);
          if (entry.recommended) {
            console.log(`     💡 ${entry.recommended}`);
          }

          locators.push(entry);

          // 询问是否继续选取
          const cont = await this._prompt('\n是否继续选取下一个元素？(y/n，默认 y)：') || 'y';
          keepPicking = cont === 'y';
        } catch (err) {
          if (err.message?.includes('canceled') ||
              err.message?.includes('Target closed') ||
              err.message?.includes('has been closed') ||
              err.message?.includes('browser has been closed')) {
            console.log('\n⏹️  选取已取消（浏览器可能已关闭）');
            break;
          }
          throw err;
        }
      }

      return { locators, url };
    } finally {
      await browser.close();
    }
  }

  /**
   * 验证定位器在当前页面上是否有效
   * @param {string} url - 页面 URL
   * @param {string} locatorExpr - 定位器表达式，如 getByRole('button',{name:'登录'})
   * @param {object} options
   * @param {string|null} options.authFile - auth.json 路径
   * @param {number} options.timeout - 等待超时
   * @returns {Promise<object>} { passed, screenshot, snapshot, error, isLoginPage }
   */
  async verifyLocator(url, locatorExpr, options = {}) {
    const { authFile = null, timeout = 15000, waitForLogin = false } = options;

    const browser = await chromium.launch({ headless: false });
    const contextOpts = { viewport: { width: 1920, height: 1080 }, ignoreHTTPSErrors: true };
    if (authFile && fs.existsSync(authFile)) {
      contextOpts.storageState = authFile;
      console.log(`🔑 已加载认证状态: ${authFile}`);
    }
    const context = await browser.newContext(contextOpts);
    const page = await context.newPage();

    try {
      await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
      console.log(`\n✅ 页面已加载: ${url}`);

      // 检测是否仍处于登录页（auth.json 可能已过期）
      let attempt = 0;
      while (await this._isLoginPage(page)) {
        attempt++;
        if (attempt === 1) {
          console.log('  ⚠️  检测到页面为登录页，尝试重新加载恢复会话...');
          await page.waitForTimeout(1000);
          await page.reload({ waitUntil: 'networkidle', timeout: 30000 });
        } else if (waitForLogin && attempt === 2) {
          console.log('\n  请在浏览器窗口中手动登录（浏览器将保持打开）');
          console.log('  登录完成后按 Enter 继续验证定位器...');
          await this._prompt('');
          await page.waitForTimeout(1500);
        } else {
          console.log('  ⚠️  重新加载后仍为登录页，认证状态已失效');
          console.log('  💡 请执行 npm run capture-auth 重新捕获认证状态');
          let snapshot = null;
          try {
            const body = page.locator('body');
            snapshot = await body.ariaSnapshot();
          } catch {}
          return {
            passed: false,
            screenshot: null,
            snapshot,
            error: '页面为登录页，认证状态已失效，请在页面上重新登录或执行 npm run capture-auth',
            isLoginPage: true,
          };
        }
      }

      // 解析定位器表达式为可执行的 Playwright 调用
      const targetLocator = this._parseLocatorExpr(page, locatorExpr);

      // 验证
      console.log(`🔍 正在验证: ${locatorExpr}`);
      try {
        await targetLocator.waitFor({ state: 'visible', timeout });
        const screenshot = await page.screenshot({ fullPage: true, path: null });
        console.log(`✅ 定位器有效，元素可见`);

        // 高亮元素
        try {
          const box = await targetLocator.boundingBox();
          if (box) {
            console.log(`   位置: (${Math.round(box.x)}, ${Math.round(box.y)}), 大小: ${Math.round(box.width)}x${Math.round(box.height)}`);
          }
        } catch {}

        return { passed: true, screenshot: screenshot.toString('base64') };
      } catch (waitErr) {
        console.log(`❌ 定位器失效: ${waitErr.message}`);

        // 捕获 ARIA 快照作为页面结构参考
        let snapshot = null;
        try {
          const body = page.locator('body');
          snapshot = await body.ariaSnapshot();
        } catch {}

        const screenshot = await page.screenshot({ fullPage: true, path: null });

        return {
          passed: false,
          screenshot: screenshot.toString('base64'),
          snapshot,
          error: waitErr.message,
        };
      }
    } finally {
      await browser.close();
    }
  }

  /**
   * 基于测试用例上下文的定位器验证
   * 读取 spec 文件，自动执行登录+导航步骤到达元素所在页面，再验证定位器
   * @param {string} specFile - 测试用例文件路径
   * @param {string} locatorExpr - 要验证的定位器表达式
   * @param {object} options - 选项 { authFile, timeout }
   */
  /**
   * 基于测试用例上下文的定位器验证（增强版）
   * 读取 spec 文件，提取 goto URL + 失败定位器**前**的导航点击步骤
   * 自动执行导航到达元素所在页面，再验证定位器
   */
  async verifyWithContext(specFile, locatorExpr, options = {}) {
    const { authFile = null, timeout = 15000 } = options;

    const specContent = fs.readFileSync(specFile, 'utf-8');
    const { gotoUrl, navigationSteps } = this._extractNavigationSteps(specContent, locatorExpr);

    if (!gotoUrl) {
      console.log('⚠️  无法从测试用例提取页面 URL');
      return { passed: false, error: '无法提取 URL' };
    }

    const browser = await chromium.launch({ headless: false });
    const contextOpts = { viewport: { width: 1920, height: 1080 }, ignoreHTTPSErrors: true };
    if (authFile && fs.existsSync(authFile)) {
      contextOpts.storageState = authFile;
      console.log(`🔑 已加载认证状态: ${authFile}`);
    }
    const context = await browser.newContext(contextOpts);
    const page = await context.newPage();

    try {
      console.log(`\n📍 正在模拟测试上下文导航...`);
      const navOk = await this._navigateToPageContext(page, gotoUrl, authFile);
      if (!navOk) {
        return { passed: false, error: '登录失败或无法加载页面', isLoginPage: true };
      }

      if (navigationSteps.length > 0) {
        console.log(`  执行 ${navigationSteps.length} 步导航操作...`);
        await this._executeNavigationSteps(page, navigationSteps);
      }

      console.log(`\n🔍 正在验证定位器: ${locatorExpr}`);
      const targetLocator = this._parseLocatorExpr(page, locatorExpr);
      try {
        await targetLocator.waitFor({ state: 'visible', timeout });
        console.log(`✅ 定位器有效，元素可见`);
        try {
          const box = await targetLocator.boundingBox();
          if (box) {
            console.log(`   位置: (${Math.round(box.x)}, ${Math.round(box.y)}), 大小: ${Math.round(box.width)}x${Math.round(box.height)}`);
          }
        } catch {}
        return { passed: true };
      } catch (waitErr) {
        console.log(`❌ 定位器失效: ${waitErr.message}`);
        let snapshot = null;
        let screenshot = null;
        try {
          snapshot = await page.locator('body').ariaSnapshot();
          screenshot = (await page.screenshot({ fullPage: true })).toString('base64');
        } catch {}
        return { passed: false, snapshot, screenshot, error: waitErr.message };
      }
    } finally {
      await browser.close();
    }
  }

  /**
   * 从测试用例上下文导航 + 交互式选取新定位器
   * 自动执行到失败元素位置，然后打开交互式选取工具
   */
  async pickWithContext(specFile, failedLocatorExpr, options = {}) {
    const { authFile = null } = options;

    const specContent = fs.readFileSync(specFile, 'utf-8');
    const { gotoUrl, navigationSteps } = this._extractNavigationSteps(specContent, failedLocatorExpr);

    if (!gotoUrl) {
      console.log('⚠️  无法从测试用例提取页面 URL');
      return null;
    }

    const browser = await chromium.launch({ headless: false });
    const contextOpts = { viewport: { width: 1920, height: 1080 }, ignoreHTTPSErrors: true };
    if (authFile && fs.existsSync(authFile)) {
      contextOpts.storageState = authFile;
      console.log(`🔑 已加载认证状态: ${authFile}`);
    }
    const context = await browser.newContext(contextOpts);
    const page = await context.newPage();

    try {
      console.log(`\n📍 正在执行用例到错误元素位置...`);
      const navOk = await this._navigateToPageContext(page, gotoUrl, authFile);
      if (!navOk) return null;

      if (navigationSteps.length > 0) {
        console.log(`  执行 ${navigationSteps.length} 步导航操作...`);
        const failCount = await this._executeNavigationSteps(page, navigationSteps);
        if (failCount > 0) {
          console.log(`\n⚠️  有 ${failCount}/${navigationSteps.length} 步导航失败，页面可能未到达目标位置`);
          console.log('  💡 请在浏览器中手动操作到元素所在页面（展开菜单等），然后按 Enter 继续选取');
          await this._prompt('');
        }
      }

      console.log('\n✅ 浏览器已就绪');
      console.log('👉 请在浏览器窗口中点击要选取的元素（按 Esc 取消）...');

      try {
        const loc = await page.pickLocator();
        const normalized = await loc.normalize();
        const normalizedStr = String(normalized);
        const analysis = this._analyzeLocator(normalizedStr);

        console.log(`\n✅ 已选取: ${normalizedStr}`);
        console.log(`  类型: ${analysis.type} (优先级 ${analysis.priority})`);

        return {
          selector: String(loc),
          normalized: normalizedStr,
          type: analysis.type,
          priority: analysis.priority,
        };
      } catch (pickErr) {
        console.log(`\n❌ 选取失败: ${pickErr.message}`);
        return null;
      }
    } finally {
      await browser.close();
    }
  }

  /**
   * 提取测试用例中的导航上下文
   * 从 spec 中提取 page.goto URL + 失败定位器之前的导航点击步骤
   */
  _extractNavigationSteps(specContent, failedLocatorExpr) {
    const lines = specContent.split('\n');
    let gotoUrl = null;
    const navigationSteps = [];

    for (const rawLine of lines) {
      const trimmed = rawLine.trim();

      // 遇到失败定位器行即停止
      if (failedLocatorExpr && trimmed.includes(failedLocatorExpr)) {
        break;
      }

      // 提取 goto URL
      const gotoMatch = trimmed.match(/page\.goto\(\s*['"]([^'"]+)['"]/);
      if (gotoMatch) {
        gotoUrl = gotoMatch[1];
        continue;
      }

      // 提取非断言的点击步骤
      if (trimmed.includes('.click()') &&
          !trimmed.startsWith('//') &&
          !trimmed.includes('expect(') &&
          !trimmed.includes('toBe(')) {
        const clickExprMatch = trimmed.match(/page\.((?:getBy\w+|locator)\([^)]+\)(?:\s*\.\w+(?:\([^)]*\)))*)\s*\.\s*click\(\)/);
        if (clickExprMatch) {
          const clean = clickExprMatch[1].replace(/\.first\(\)/g, '').replace(/\.last\(\)/g, '');
          navigationSteps.push({ type: 'click', expr: clean });
        }
      }
    }

    return { gotoUrl, navigationSteps };
  }

  /**
   * 导航到页面上下文（处理登录态）
   */
  async _navigateToPageContext(page, gotoUrl, authFile) {
    // 清理 URL 中的 /login 路径（SPA 登录后会重定向，带 /login 无法恢复会话）
    const cleanUrl = gotoUrl.replace(/\/login(?=\/|$|#)/, '').replace(/#\/[^#]*login[^#]*/, '#/');
    console.log(`  目标 URL: ${cleanUrl}`);
    await page.goto(cleanUrl, { waitUntil: 'networkidle', timeout: 30000 });

    let loginRetries = 0;
    while (await this._isLoginPage(page) && loginRetries < 3) {
      loginRetries++;
      console.log(`  ⚠️  检测到登录页，自动重试恢复会话（第 ${loginRetries} 次）...`);
      await page.waitForTimeout(1000);
      await page.reload({ waitUntil: 'networkidle', timeout: 30000 });
    }

    if (await this._isLoginPage(page)) {
      console.log('  ❌ 认证状态已失效，请重新执行 npm run capture-auth 捕获最新认证状态');
      return false;
    }
    return true;
  }

  /**
   * 安全执行导航步骤序列
   */
  async _executeNavigationSteps(page, steps) {
    let failCount = 0;
    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];
      if (step.type === 'click') {
        try {
          console.log(`  第 ${i + 1}/${steps.length} 步: 点击导航元素`);
          const locator = this._parseLocatorExpr(page, step.expr);
          await locator.click({ timeout: 5000 });
          await page.waitForTimeout(500);
        } catch (err) {
          failCount++;
          console.log(`  ⚠️  第 ${i + 1} 步导航失败: ${err.message.split('\n')[0]}`);
        }
      }
    }
    return failCount;
  }

  /**
   * 批量模式：通过脚本自动生成元素列表的定位器
   * @param {string} url - 页面 URL
   * @param {string[]} elementDescriptions - 要选取的元素描述数组
   */
  async pickMultiple(url, elementDescriptions = []) {
    const results = [];

    for (const desc of elementDescriptions) {
      console.log(`\n>>> 选取: ${desc}`);
      const result = await this.pickFromPage(url);
      if (result.locators.length > 0) {
        results.push({ description: desc, ...result.locators[0] });
      }
    }

    return results;
  }

  // ============ 元素库 CRUD ============

  /**
   * 加载元素库
   * @returns {object} { pages: Array }
   */
  loadLibrary() {
    try {
      if (fs.existsSync(LIBRARY_PATH)) {
        return JSON.parse(fs.readFileSync(LIBRARY_PATH, 'utf-8'));
      }
    } catch (err) {
      console.log(`⚠️ 读取元素库失败: ${err.message}`);
    }
    return { pages: [] };
  }

  /**
   * 保存元素到库
   * @param {string} pageUrl - 页面 URL
   * @param {Array} elements - 元素数组 [{ name, locator, type, priority }]
   */
  saveToLibrary(pageUrl, elements) {
    const library = this.loadLibrary();

    // 查找或创建页面分组
    const urlKey = new URL(pageUrl).pathname + new URL(pageUrl).hash;
    let pageGroup = library.pages.find(p => pageUrl.includes(p.urlPattern));
    if (!pageGroup) {
      const urlPattern = new URL(pageUrl).pathname.split('/').filter(Boolean).pop() || new URL(pageUrl).hostname;
      pageGroup = { url: pageUrl, urlPattern, elements: [] };
      library.pages.push(pageGroup);
    }

    // 合并/更新元素
    const now = new Date().toISOString();
    for (const elem of elements) {
      const existing = pageGroup.elements.find(e => e.name === elem.name);
      if (existing) {
        existing.locator = elem.locator;
        existing.type = elem.type;
        existing.priority = elem.priority;
        existing.lastVerifiedAt = now;
        existing.verifiedCount = (existing.verifiedCount || 0) + 1;
      } else {
        pageGroup.elements.push({
          name: elem.name,
          locator: elem.locator,
          type: elem.type,
          priority: elem.priority,
          createdAt: now,
          lastVerifiedAt: now,
          verifiedCount: 1,
        });
      }
    }

    fs.writeFileSync(LIBRARY_PATH, JSON.stringify(library, null, 2), 'utf-8');
    console.log(`📚 元素库已保存 (${LIBRARY_PATH})`);
    return library;
  }

  /**
   * 在元素库中查找匹配页面的元素
   * @param {string} pageUrl - 页面 URL
   * @returns {Array} 匹配的元素列表
   */
  findInLibrary(pageUrl) {
    const library = this.loadLibrary();
    const matches = library.pages.filter(p => pageUrl.includes(p.urlPattern));
    return matches.flatMap(m => m.elements);
  }

  /**
   * 在元素库中查找与失败定位器匹配的元素
   * 基于 locator 文本相似度匹配，返回可能的修复建议
   * @param {string} failedLocator - 失败的定位器表达式
   * @returns {Array} 匹配元素列表 [{ pageUrl, name, locator, matchType }]
   */
  searchLibraryForMatch(failedLocator) {
    const library = this.loadLibrary();
    const matches = [];

    // 从失败定位器中提取关键词用于模糊匹配
    const failedMatch = failedLocator ? failedLocator.match(/['"]([^'"]+)['"]/) : null;
    const failedText = failedMatch ? failedMatch[1] : '';

    for (const group of library.pages) {
      for (const elem of group.elements) {
        // 检查元素名或 locator 是否含有关键词
        const locatorMatch = elem.locator === failedLocator;
        const textMatch = failedText && (elem.locator.includes(failedText) || elem.name.includes(failedText));

        if (locatorMatch || textMatch) {
          matches.push({
            pageUrl: group.url,
            name: elem.name,
            locator: elem.locator,
            type: elem.type,
            lastVerifiedAt: elem.lastVerifiedAt,
            matchType: locatorMatch ? '精确匹配' : '文本匹配',
          });
        }
      }
    }

    return matches;
  }

  /**
   * 替换 spec 文件中的失败定位器为新定位器
   * @param {string} specFile - 测试用例文件路径
   * @param {string} oldLocatorExpr - 旧定位器表达式
   * @param {string} newLocatorExpr - 新定位器表达式
   * @returns {boolean} 是否成功
   */
  replaceLocatorInSpec(specFile, oldLocatorExpr, newLocatorExpr) {
    const content = fs.readFileSync(specFile, 'utf-8');

    if (!content.includes(oldLocatorExpr)) {
      console.log(`⚠️  文件中未找到定位器: ${oldLocatorExpr}`);
      return false;
    }

    const escapedOld = oldLocatorExpr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const newContent = content.replace(new RegExp(escapedOld, 'g'), newLocatorExpr);

    fs.writeFileSync(specFile, newContent, 'utf-8');
    console.log(`✅ 已更新定位器: ${oldLocatorExpr}`);
    console.log(`  → 新定位器: ${newLocatorExpr}`);
    return true;
  }

  /**
   * 在已有页面上执行交互式定位器选取
   * @param {Page} page - 已导航的 Playwright Page 实例
   * @returns {Promise<Array>} 选取的定位器列表
   */
  async pickOnExistingPage(page) {
    const locators = [];
    let keepPicking = true;

    while (keepPicking) {
      console.log('\n👉 在浏览器窗口中点击要选取的元素...');
      console.log('   (按 Esc 取消当前选取)');

      try {
        const loc = await page.pickLocator();
        const normalized = await loc.normalize();
        const normalizedStr = String(normalized);
        const analysis = this._analyzeLocator(normalizedStr);

        const entry = {
          selector: String(loc),
          normalized: normalizedStr,
          priority: analysis.priority,
          type: analysis.type,
          recommended: analysis.recommended,
        };

        console.log(`\n  ✅ 已选取: ${entry.normalized}`);
        console.log(`     类型: ${entry.type} (优先级 ${entry.priority})`);
        if (entry.recommended) {
          console.log(`     💡 ${entry.recommended}`);
        }
        locators.push(entry);

        const cont = await this._prompt('\n是否继续选取下一个元素？(y/n，默认 y)：') || 'y';
        keepPicking = cont === 'y';
      } catch (err) {
        if (err.message?.includes('canceled') ||
            err.message?.includes('Target closed') ||
            err.message?.includes('has been closed')) {
          console.log('\n⏹️  选取已取消');
          break;
        }
        throw err;
      }
    }

    return locators;
  }

  // ============ 页面工具 ============

  /**
   * 页面抓取 ARIA Snapshot
   * @param {string} url
   * @param {object} options
   * @param {string|null} options.authFile
   * @returns {Promise<string>} ARIA 快照文本
   */
  async captureAriaSnapshot(url, options = {}) {
    const { authFile = null } = options;
    const browser = await chromium.launch({ headless: true });
    const contextOpts = { ignoreHTTPSErrors: true };
    if (authFile && fs.existsSync(authFile)) {
      contextOpts.storageState = authFile;
    }
    const context = await browser.newContext(contextOpts);
    const page = await context.newPage();
    try {
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      await page.waitForLoadState('networkidle');

      const body = page.locator('body');
      const snapshot = await body.ariaSnapshot();
      return snapshot;
    } finally {
      await browser.close();
    }
  }

  /**
   * 将选取结果保存为 PO 类骨架
   * @param {object[]} locators - 选取的定位器数组
   * @param {string} className - PO 类名
   * @returns {string} PO 类代码
   */
  generatePOSkeleton(locators, className = 'PageObject') {
    const lines = [
      `import { type Page, type Locator } from '@playwright/test';`,
      '',
      `export class ${className} {`,
      `  readonly page: Page;`,
      '',
      `  constructor(page: Page) {`,
      `    this.page = page;`,
      `  }`,
      '',
    ];

    for (const loc of locators) {
      const varName = this._locatorToVarName(loc.normalized);
      lines.push(`  get ${varName}(): Locator {`);
      lines.push(`    return this.page.${loc.normalized};`);
      lines.push(`  }`);
      lines.push('');
    }

    lines.push(`  async load() {`);
    lines.push(`    await this.page.goto('${locators[0]?.url || ''}');`);
    lines.push(`  }`);
    lines.push(`}`);

    return lines.join('\n');
  }

  // ============ 内部方法 ============

  /**
   * 检测当前页面是否为登录页（通过 ARIA 快照识别登录表单关键字）
   */
  async _isLoginPage(page) {
    try {
      const body = page.locator('body');
      const snapshot = await body.ariaSnapshot();
      const loginKeywords = ['账号', '密码', '登录', '用户名', 'password', 'login', 'signin'];
      const matchCount = loginKeywords.filter(k => snapshot.includes(k)).length;
      // 如果命中 2 个及以上关键字，认为当前是登录页
      return matchCount >= 2;
    } catch {
      return false;
    }
  }

  _prompt(question) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    return new Promise(resolve => {
      rl.question(question, answer => { rl.close(); resolve(answer.trim().toLowerCase()); });
    });
  }

  /**
   * 将定位器字符串表达式解析为 page 上的方法调用
   * 例: "getByRole('button', { name: '登录' })" → page.getByRole('button', { name: '登录' })
   */
  _parseLocatorExpr(page, expr) {
    // 尝试作为 Playwright 链式调用表达式解析
    const match = expr.trim().match(/^(getBy\w+)\((.+)\)$/);
    if (match) {
      const methodName = match[1];
      const argsStr = match[2];
      try {
        // 安全方式: 用 Function 构造器解析参数
        const args = new Function(`return [${argsStr}];`)();
        if (Array.isArray(args) && typeof page[methodName] === 'function') {
          return page[methodName](...args);
        }
      } catch {}
    }

    // fallback: 作为 CSS 选择器
    console.log('⚠️ 无法解析定位器表达式，尝试作为 CSS 选择器');
    return page.locator(expr);
  }

  /**
   * 分析定位器类型和优先级
   * @param {string} locatorStr
   * @returns {{ priority: number, type: string, recommended: string|null }}
   */
  _analyzeLocator(locatorStr) {
    if (/getByTestId|data-test/i.test(locatorStr)) {
      return { priority: 1, type: 'data-test', recommended: null };
    }
    if (/getByRole/i.test(locatorStr)) {
      return { priority: 2, type: 'role', recommended: null };
    }
    if (/getByText|getByLabel/i.test(locatorStr)) {
      return { priority: 3, type: 'text/label', recommended: null };
    }
    if (/getByPlaceholder/i.test(locatorStr)) {
      return { priority: 4, type: 'placeholder', recommended: null };
    }
    if (locatorStr.startsWith('css=') || locatorStr.startsWith('.') || locatorStr.startsWith('#')) {
      return {
        priority: 5,
        type: 'CSS',
        recommended: '建议给元素添加 data-test 属性，用 getByTestId 替代',
      };
    }
    if (locatorStr.startsWith('xpath=') || locatorStr.startsWith('//')) {
      return {
        priority: 6,
        type: 'XPath',
        recommended: 'XPath 脆弱，建议添加 data-test 属性后用 getByTestId',
      };
    }
    return { priority: 99, type: 'unknown', recommended: null };
  }

  _locatorToVarName(locatorStr) {
    const match = locatorStr.match(/['"]([^'"]+)['"]/);
    if (!match) return 'element';

    let name = match[1]
      .replace(/[^a-zA-Z0-9\u4e00-\u9fa5]/g, ' ')
      .trim()
      .split(/\s+/)
      .map((word, i) => i === 0 ? word.toLowerCase() : word.charAt(0).toUpperCase() + word.slice(1))
      .join('');

    name = name.replace(/[\u4e00-\u9fa5]/g, '');
    if (!name) return 'element';

    return name;
  }
}

module.exports = LocatorPicker;

// ============ CLI 入口 ============
if (require.main === module) {
  (async () => {
    const url = process.argv[2];
    if (!url) {
      console.log('用法: node src/utils/locator-picker.js <页面URL> [authFile路径]');
      console.log('示例: node src/utils/locator-picker.js https://example.com ./auth.json');
      process.exit(1);
    }

    const authFile = process.argv[3] || null;
    const picker = new LocatorPicker();
    const result = await picker.pickFromPage(url, { authFile, timeout: 60000 });

    console.log('\n' + '='.repeat(50));
    console.log('📋 定位器收集结果:');
    console.log('='.repeat(50));

    result.locators.forEach((loc, i) => {
      console.log(`\n[${i + 1}] ${loc.normalized}`);
      console.log(`    类型: ${loc.type} (优先级: ${loc.priority})`);
    });

    // 询问是否保存到元素库
    const save = await picker._prompt('\n是否保存到元素库？(y/n，默认 n)：');
    if (save === 'y') {
      const elements = result.locators.map((loc, i) => ({
        name: `${loc.type}_${i + 1}`,
        locator: loc.normalized,
        type: loc.type,
        priority: loc.priority,
      }));
      picker.saveToLibrary(url, elements);
    }

    // 生成 PO 骨架
    console.log('\n' + '='.repeat(50));
    console.log('🏗️  PO 类骨架:');
    console.log('='.repeat(50));
    console.log(picker.generatePOSkeleton(result.locators));
  })();
}
