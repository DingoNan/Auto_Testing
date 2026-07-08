/**
 * login-adapter.js — framework-web 登录流程适配
 *
 * 处理 framework-web 登录特有的多步骤流程：
 * 1. 选择区划 (region)
 * 2. 选择年度 (year)
 * 3. 输入账号 + 密码
 * 4. 点击登录
 *
 * Task 8 — Login 流程适配
 */

const path = require('path');
const fs = require('fs');

// ═══════════════════════════════════════════════════════════════
// 常量
// ═══════════════════════════════════════════════════════════════

/** framework-web 登录页面路径 */
const LOGIN_PATHS = ['/user/login', '/login'];

/** 默认登录凭据（从环境变量读取，避免硬编码） */
const DEFAULT_CREDENTIALS = {
  region: process.env.FW_REGION || '',
  year: process.env.FW_YEAR || '',
  username: process.env.FW_USERNAME || '',
  password: process.env.FW_PASSWORD || '',
};

// ═══════════════════════════════════════════════════════════════
// 登录页面检测
// ═══════════════════════════════════════════════════════════════

/**
 * 检测 URL 是否为 framework-web 登录页面
 * @param {string} url
 * @returns {boolean}
 */
function isLoginPage(url) {
  if (!url) return false;
  try {
    const u = new URL(url);
    return LOGIN_PATHS.includes(u.pathname);
  } catch (e) {
    return LOGIN_PATHS.some(p => url.includes(p));
  }
}

/**
 * 检测页面是否已登录
 * @param {import('playwright').Page} page
 * @returns {Promise<boolean>}
 */
async function isLoggedIn(page) {
  try {
    const result = await page.evaluate(() => {
      // 检测登录后的特征：用户头像、工作台等
      return !!(
        document.querySelector('.gap-layout') ||
        document.querySelector('.gap-avatar') ||
        document.querySelector('.gap-dropdown-trigger') ||
        document.cookie.includes('SESSION') ||
        document.cookie.includes('token')
      );
    });
    return result;
  } catch (e) {
    return false;
  }
}

/**
 * 快速检测页面登录状态（超时短，不阻塞）
 * @param {import('playwright').Page} page
 * @returns {Promise<boolean>}
 */
async function quickCheckLogin(page) {
  try {
    return await page.evaluate(() => {
      return !document.querySelector('.gap-form-item') ||
             !document.querySelector('input[type="password"]');
    });
  } catch (e) {
    return false;
  }
}

// ═══════════════════════════════════════════════════════════════
// 登录脚本生成
// ═══════════════════════════════════════════════════════════════

/**
 * 生成 framework-web 登录 Playwright 代码
 *
 * 流程:
 * 1. 打开登录页面
 * 2. 选择区划（如果有区划选择器）
 * 3. 选择年度（如果有年度选择器）
 * 4. 输入账号
 * 5. 输入密码
 * 6. 点击登录按钮
 * 7. 等待跳转到首页
 *
 * @param {object} options - 登录配置
 * @param {string} options.url - 系统 URL
 * @param {string} [options.region] - 区划
 * @param {string} [options.year] - 年度
 * @param {string} [options.username] - 账号
 * @param {string} [options.password] - 密码
 * @param {boolean} [options.useAuthFile] - 是否保存认证状态
 * @returns {string} Playwright 代码片段
 */
function generateLoginScript(options) {
  const {
    url = '',
    region = DEFAULT_CREDENTIALS.region,
    year = DEFAULT_CREDENTIALS.year,
    username = DEFAULT_CREDENTIALS.username,
    password = DEFAULT_CREDENTIALS.password,
    captcha = '',
    useAuthFile = false,
  } = options;

  const lines = [];
  lines.push('// ═══ framework-web 登录流程 ═══');

  // 1. 导航到登录页（如果 URL 已包含 /login 则不重复追加）
  const hasLoginPath = /\/login(\/|$)/.test(url);
  const loginUrl = url ? (hasLoginPath ? url : `${url.replace(/\/+$/, '')}/user/login`) : '/user/login';
  lines.push(`await page.goto('${loginUrl}');`);
  lines.push(`await page.waitForURL('${loginUrl}', { timeout: 30000 });`);
  lines.push("await page.waitForLoadState('networkidle');");

  // 2. 选择区划（如果有）
  if (region) {
    lines.push('');
    lines.push('// 选择区划');
    lines.push(`await page.getByLabel('区划').click();`);
    lines.push("await page.waitForTimeout(300);");
    lines.push(`await page.getByRole('treeitem', { name: '${escapeStr(region)}' }).click();`);
  }

  // 3. 选择年度（如果有）
  // 注意：不同系统年度控件不同——gap-antd 用 TreeSelect（role=treeitem），
  // 有的系统用 bare combobox（role=combobox，选项带"年"后缀）
  if (year) {
    lines.push('');
    lines.push('// 选择年度');
    lines.push('// 优先尝试 label 方式（gap-antd TreeSelect），兜底 bare combobox selectOption');
    lines.push(`if (await page.getByLabel('年度').isVisible().catch(() => false)) {`);
    lines.push(`  await page.getByLabel('年度').click();`);
    lines.push("  await page.waitForTimeout(300);");
    lines.push(`  await page.getByRole('option', { name: '${escapeStr(year)}' }).click();`);
    lines.push('} else {');
    lines.push(`  await page.getByRole('combobox').selectOption('${escapeStr(year)}年');`);
    lines.push('}');
  }

  // 4. 输入账号（兼容多种方式：placeholder / aria-label / label）
  if (username) {
    lines.push('');
    lines.push('// 输入账号');
    lines.push('// 优先用 getByPlaceholder（多数财政系统用 placeholder 作为字段名），兜底 getByRole');
    lines.push(`if (await page.getByPlaceholder('请输入用户名').isVisible().catch(() => false)) {`);
    lines.push(`  await page.getByPlaceholder('请输入用户名').click();`);
    lines.push(`  await page.getByPlaceholder('请输入用户名').fill('${escapeStr(username)}');`);
    lines.push('} else {');
    lines.push(`  await page.getByLabel(/(请输入用户名|账号|用户名)/).click();`);
    lines.push(`  await page.getByLabel(/(请输入用户名|账号|用户名)/).fill('${escapeStr(username)}');`);
    lines.push('}');
  }

  // 5. 输入密码（兼容多种方式）
  if (password) {
    lines.push('');
    lines.push('// 输入密码');
    lines.push(`if (await page.getByPlaceholder('请输入密码').isVisible().catch(() => false)) {`);
    lines.push(`  await page.getByPlaceholder('请输入密码').click();`);
    lines.push(`  await page.getByPlaceholder('请输入密码').fill('${escapeStr(password)}');`);
    lines.push('} else {');
    lines.push(`  await page.getByLabel(/(请输入密码|密码)/).click();`);
    lines.push(`  await page.getByLabel(/(请输入密码|密码)/).fill('${escapeStr(password)}');`);
    lines.push('}');
  }

  // 6. 输入验证码（如果有）
  // 注意：页面验证码字段可能来自 placeholder='验证码'（getByPlaceholder）或 aria-label/label（getByLabel）
  if (captcha) {
    lines.push('');
    lines.push('// 输入验证码');
    lines.push('// 优先 getByPlaceholder（placeholder 命名），兜底 getByLabel（aria-label/label 命名）');
    lines.push(`if (await page.getByPlaceholder('验证码').isVisible().catch(() => false)) {`);
    lines.push(`  await page.getByPlaceholder('验证码').click();`);
    lines.push(`  await page.getByPlaceholder('验证码').fill('${escapeStr(captcha)}');`);
    lines.push('} else {');
    lines.push(`  await page.getByLabel('验证码').click();`);
    lines.push(`  await page.getByLabel('验证码').fill('${escapeStr(captcha)}');`);
    lines.push('}');
  }

  // 7. 点击登录按钮
  lines.push('');
  lines.push('// 点击登录');
  lines.push("await page.getByRole('button', { name: '登录' }).click();");

  // 8. 等待跳转（String(url) 兼容 Playwright TS 类型）
  lines.push('');
  lines.push('// 等待登录完成');
  lines.push("await page.waitForURL(url => !String(url).includes('/login'), { timeout: 30000 });");
  lines.push("await page.waitForLoadState('networkidle');");

  // 9. 可选：保存认证状态
  if (useAuthFile) {
    lines.push('');
    lines.push('// 保存认证状态');
    lines.push("await context.storageState({ path: 'auth.json' });");
  }

  lines.push('// ═══ 登录完成 ═══');
  lines.push('');

  return lines.join('\n');
}

/**
 * 生成 login setup 脚本（用于 test.use 的 storageState）
 * 配合 global setup 或 test isolation 使用
 *
 * @param {object} options - 同 generateLoginScript
 * @returns {string} 完整的 setup 脚本内容
 */
function generateLoginSetup(options) {
  const loginCode = generateLoginScript(options);

  const lines = [];
  lines.push("import { test as setup, expect } from '@playwright/test';");
  lines.push('');
  lines.push("const authFile = 'playwright/.auth/user.json';");
  lines.push('');
  lines.push("setup('authenticate', async ({ page }) => {");
  lines.push('');

  // 缩进登录代码
  const indented = loginCode.split('\n').map(l => l ? '  ' + l : '').join('\n');
  lines.push(indented);

  lines.push('  // 保存认证状态');
  lines.push("  await page.context().storageState({ path: authFile });");
  lines.push('});');
  lines.push('');

  return lines.join('\n');
}

/**
 * 从当前页面提取登录凭据（用于录制过程中自动捕获）
 * @param {import('playwright').Page} page
 * @returns {Promise<{region: string, year: string, username: string, hasPasswordField: boolean}>}
 */
async function captureLoginContext(page) {
  try {
    return await page.evaluate(() => {
      // 检查是否有区划选择器
      const regionLabel = document.querySelector('.gap-form-item-label:has-text("区划")');
      const yearLabel = document.querySelector('.gap-form-item-label:has-text("年度")');
      const usernameInput = document.querySelector('input[type="text"], input:not([type="password"])');
      const passwordInput = document.querySelector('input[type="password"]');

      return {
        hasRegion: !!regionLabel,
        hasYear: !!yearLabel,
        hasUsernameField: !!usernameInput,
        hasPasswordField: !!passwordInput,
        regionLabel: regionLabel ? (regionLabel.textContent || '').trim() : '',
        yearLabel: yearLabel ? (yearLabel.textContent || '').trim() : '',
      };
    });
  } catch (e) {
    return { hasRegion: false, hasYear: false, hasUsernameField: false, hasPasswordField: false };
  }
}

// ═══════════════════════════════════════════════════════════════
// 工具函数
// ═══════════════════════════════════════════════════════════════

function escapeStr(str) {
  if (typeof str !== 'string') return '';
  return str.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n');
}

// ═══════════════════════════════════════════════════════════════
// 导出
// ═══════════════════════════════════════════════════════════════

module.exports = {
  // 常量
  LOGIN_PATHS,
  DEFAULT_CREDENTIALS,

  // 检测
  isLoginPage,
  isLoggedIn,
  quickCheckLogin,
  captureLoginContext,

  // 脚本生成
  generateLoginScript,
  generateLoginSetup,
};
