/**
 * SmartRecorder — 自定义录制器
 * 适用于 EasyUI/antd/ElementUI 等传统框架的录制
 * 使用 Playwright + 注入脚本拦截 DOM 事件，生成框架友好的定位器
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const readline = require('readline');
const Logger = require('../utils/logger');

const logger = new Logger({ moduleName: 'smart-recorder' });

function prompt(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise(resolve => {
    rl.question(question, answer => { rl.close(); resolve(answer.trim()); });
  });
}

class SmartRecorder {
  /**
   * @param {object} options
   * @param {string} options.url - 目标 URL
   * @param {string} options.outputPath - 输出脚本路径
   * @param {string} [options.authFile] - auth.json 路径
   * @param {string} [options.viewport] - 视口尺寸 "1920,1080"
   */
  constructor(options) {
    this.url = options.url || '';
    this.outputPath = options.outputPath || '';
    this.authFile = options.authFile || null;
    this.viewport = options.viewport || '1920,1080';
    this.actions = [];
    this.browser = null;
    this.context = null;
    this.page = null;
  }

  /**
   * 启动录制
   */
  async start() {
    const [vw, vh] = this.viewport.split(',').map(Number);

    this.browser = await chromium.launch({
      headless: false,
      args: ['--ignore-certificate-errors'],
    });

    const contextOpts = {
      viewport: { width: vw || 1920, height: vh || 1080 },
      ignoreHTTPSErrors: true,
    };
    if (this.authFile && fs.existsSync(this.authFile)) {
      contextOpts.storageState = this.authFile;
      logger.info('已加载认证状态: ' + this.authFile);
    }

    this.context = await this.browser.newContext(contextOpts);
    this.page = await this.context.newPage();

    // ─── 注入 SmartSelector 脚本 ───
    const injectPath = path.join(__dirname, 'smart-recorder-inject.js');
    const injectCode = fs.readFileSync(injectPath, 'utf-8');
    await this.context.addInitScript(injectCode);

    // ─── 注册通信函数：接收浏览器端上报的操作 ───
    await this.context.exposeFunction('__recordAction', (action) => {
      this.actions.push(action);
      const ts = (action.timestamp / 1000).toFixed(1);
      const desc = action.description || action.type;
      const selector = action.selector || '';
      const val = action.value ? (' = ' + action.value) : '';
      console.log(`  [${ts}s] ${desc.padEnd(12)} ${selector}${val}`);
    });

    await this.context.exposeFunction('__flushActions', (actions) => {
      // 页面卸载前上报剩余操作
      this.actions = this.actions.concat(actions);
    });

    // ─── 导航到目标页 ───
    if (this.url) {
      logger.info('正在打开: ' + this.url);
      await this.page.goto(this.url, { waitUntil: 'networkidle', timeout: 60000 });
      logger.info('页面已加载');
    } else {
      logger.info('未指定 URL，将打开空白页。请在浏览器中手动导航');
      await this.page.goto('about:blank');
    }

    // ─── 在初始导航完成后设置导航监听（避免首次 load 误触）───
    this._setupNavigationHandler();
    this._setupPopupHandler();

    // ─── 启动录制 ───
    await this._ensureRecording();
    logger.info('录制已启动，请在浏览器中操作...');
  }

  /**
   * 设置页面导航监听器，导航后自动恢复录制
   * 使用 Playwright 1.60+ context.on('pageload') 统一监听所有页面
   */
  _setupNavigationHandler() {
    if (!this.context) return;
    let navTimer = null;
  
    // Playwright 1.60+: context.on('pageload') 捕获整个 BrowserContext 中所有页面的 load 事件
    // 相比之前 page.on('load') 只能监听单个页面，新 API 自动覆盖弹出窗口/新页签的导航
    this.context.on('pageload', async (page) => {
      if (navTimer) clearTimeout(navTimer);
      navTimer = setTimeout(async () => {
        if (page.isClosed()) return;
        const currentUrl = page.url();
        if (currentUrl && currentUrl !== 'about:blank') {
          // 记录导航操作
          this.actions.push({
            type: 'navigate',
            selector: "'" + currentUrl + "'",
            strategy: 'url',
            timestamp: Date.now(),
            url: currentUrl,
            description: '页面跳转',
          });
          console.log('  [nav] 跳转到: ' + currentUrl);
        }
        // 自动恢复录制（适用于任意页面，包括弹出窗口）
        await this._ensureRecordingOnPage(page);
      }, 1500);
    });
  
    // Playwright 1.60+: context.on('pageclose') 统一处理所有页面关闭
    this.context.on('pageclose', (page) => {
      logger.info('页面已关闭: ' + (page.url() || 'unknown'));
    });
  }

  /**
   * 设置新页签/弹窗监听器
   * 捕获 target="_blank" 或 window.open 打开的新页面
   * 导航恢复由 _setupNavigationHandler 中的 context.on('pageload') 统一处理
   */
  _setupPopupHandler() {
    if (!this.context) return;

    this.context.on('page', async (newPage) => {
      const url = newPage.url() || '新页签';
      logger.info('检测到新开页签: ' + url);

      // 记录新页面打开操作
      this.actions.push({
        type: 'newPage',
        selector: "'" + url + "'",
        strategy: 'popup',
        timestamp: Date.now(),
        url: url,
        description: '新开页面',
      });
      console.log('  [popup] 新开页面: ' + url);

      // 导航监听和录制恢复由 context.on('pageload') 统一处理
      // 无需再手动 waitForLoadState + __startSmartRecording
    });
  }

  /**
   * 确保录制正在进行（页面刚加载或导航后调用）
   */
  async _ensureRecording() {
    return this._ensureRecordingOnPage(this.page);
  }

  /**
   * 确保指定页面上的录制正在进行
   * @param {import('playwright').Page} page
   */
  async _ensureRecordingOnPage(page) {
    if (!page || page.isClosed()) return;
    try {
      // 等待页面执行上下文就绪
      await page.waitForLoadState('domcontentloaded', { timeout: 10000 });
      await page.evaluate(() => window.__startSmartRecording());
    } catch (e) {
      // 页面可能正在加载或已关闭，静默忽略
    }
  }

  /**
   * 停止录制并生成脚本
   * @returns {string} 生成的脚本内容
   */
  async stop() {
    // 尝试从页面获取录制的操作（页面可能已关闭）
    let pageActions = [];
    if (this.page && !this.page.isClosed()) {
      try {
        pageActions = await this.page.evaluate(() => window.__stopSmartRecording());
      } catch (e) {
        // 页面可能已关闭或执行上下文已销毁，使用已累积的操作
        logger.info('页面已关闭，使用已缓存的 ' + this.actions.length + ' 条操作');
      }
    }

    // 合并所有操作，按时间戳去重（防止 beforeunload + __recordAction 双重上报）
    const seenTimestamps = new Set();
    const deduped = [];
    const concatActions = this.actions.concat(pageActions);
    for (const a of concatActions) {
      const key = a.timestamp + '|' + a.type + '|' + (a.selector || '');
      if (!seenTimestamps.has(key)) {
        seenTimestamps.add(key);
        deduped.push(a);
      }
    }
    const allActions = deduped;
    logger.info('录制停止，共 ' + allActions.length + ' 条操作（原始 ' + concatActions.length + ' 条，去重 ' + (concatActions.length - allActions.length) + ' 条）');

    // 生成测试脚本
    const script = this._generateScript(allActions);

    if (this.outputPath) {
      fs.writeFileSync(this.outputPath, script, 'utf-8');
      logger.info('脚本已保存: ' + this.outputPath);
    }

    // 关闭浏览器
    if (this.browser) {
      try {
        await this.browser.close();
        logger.info('浏览器已关闭');
      } catch (e) {
        // 浏览器可能已经关闭了
      }
    }

    return script;
  }

  /**
   * 将录制的操作生成为 Playwright 测试脚本
   */
  _generateScript(actions) {
    if (!actions || actions.length === 0) {
      return '// 未录制到任何操作\n';
    }

    const lines = [];
    lines.push("import { test, expect } from '@playwright/test';");
    lines.push('');

    const authPath = path.join(process.cwd(), 'auth.json');
    if (this.authFile && fs.existsSync(authPath)) {
      lines.push('test.use({ storageState: \'auth.json\' });');
      lines.push('');
    }

    lines.push("test('录制测试', async ({ page }) => {");

    // 首条如果是导航，提取 URL 作为 goto
    let firstNav = true;
    for (const action of actions) {
      switch (action.type) {
        case 'navigate': {
          if (firstNav && action.url) {
            lines.push("  await page.goto('" + escapeScriptStr(action.url) + "');");
            lines.push("  await page.waitForURL('" + escapeScriptStr(action.url) + "');");
            firstNav = false;
          } else if (action.url) {
            lines.push("  await page.goto('" + escapeScriptStr(action.url) + "');");
            lines.push("  await page.waitForURL('" + escapeScriptStr(action.url) + "');");
          }
          break;
        }
        case 'newPage': {
          if (action.url && action.url !== '新页签') {
            lines.push("  // 新开页签");
            lines.push("  const page1 = await context.newPage();");
            lines.push("  await page1.goto('" + escapeScriptStr(action.url) + "');");
            lines.push("  await page1.waitForURL('" + escapeScriptStr(action.url) + "');");
          } else {
            lines.push("  // 新开页签（URL 需手动填写）");
            lines.push("  const [newPage] = await Promise.all([");
            lines.push("    context.waitForEvent('page'),");
            lines.push("    // TODO: 点击触发新页签的元素");
            lines.push("  ]);");
          }
          lines.push("  await page.waitForTimeout(500);");
          break;
        }
        case 'click': {
          // 检测是否 EasyUI 的组合操作（点击箭头 + 选择选项）
          lines.push("  await " + action.selector + ".click();");
          lines.push("  await page.waitForTimeout(500);");
          break;
        }
        case 'select': {
          // combobox 选择：点击箭头 → 等待下拉 → 点击选项
          lines.push("  await " + action.selector + ".click();");
          lines.push("  await page.waitForTimeout(300);");
          if (action.value) {
            lines.push("  await page.getByRole('option', { name: '" + escapeScriptStr(action.value) + "' }).click();");
          }
          break;
        }
        case 'fill': {
          lines.push("  await " + action.selector + ".click();");
          if (action.value) {
            lines.push("  await " + action.selector + ".fill('" + escapeScriptStr(action.value) + "');");
          }
          break;
        }
      }
      lines.push("  await page.waitForTimeout(200);");
    }

    // 添加注释
    if (actions.length > 0) {
      lines.push('');
      lines.push('  // === AI 诊断注释（录制共 ' + actions.length + ' 步）===');
    }

    lines.push('});');
    lines.push('');

    return lines.join('\n');
  }
}

function escapeScriptStr(str) {
  return str.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n');
}

module.exports = SmartRecorder;

// ═══ CLI 入口 ═══
if (require.main === module) {
  (async () => {
    const url = process.argv[2];
    if (!url) {
      console.log('用法: node src/recorder/smart-recorder.js <URL> [authFile]');
      console.log('示例: node src/recorder/smart-recorder.js https://example.com ./auth.json');
      process.exit(1);
    }
    const authFile = process.argv[3] || null;
    const outputPath = process.argv[4] || path.join(process.cwd(), 'tests', 'recorded-test.spec.ts');

    const recorder = new SmartRecorder({ url, authFile, outputPath });
    try {
      await recorder.start();
      console.log('\n按 Enter 键停止录制...');
      await prompt('');
      await recorder.stop();
    } catch (err) {
      console.error('录制异常:', err.message);
      if (recorder.browser) await recorder.browser.close();
    }
  })();
}
