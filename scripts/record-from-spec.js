/**
 * record-from-spec.js — 从测试用例 Markdown 规格文件自动录制
 *
 * 利用优化后的一体化录制功能（loginAdapter + HAR Tracing + BrowserContext lifecycle）：
 * 1. 解析 .md 规格文件，提取 URL/账号/密码/年度
 * 2. 打开浏览器，启动 SmartRecorder + HAR Tracing
 * 3. 检测登录页面，自动填充已知凭据（除验证码外）
 * 4. 等待用户手动输入验证码 + 确认登录
 * 5. 生成测试脚本 + HAR + setup 文件
 *
 * 用法: node scripts/record-from-spec.js <spec-file>
 * 示例: node scripts/record-from-spec.js "specs/60-TestCase-0001.md"
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const readline = require('readline');
const loginAdapter = require('../src/recorder/login-adapter');
const adapters = require('../src/recorder/recorder-adapters');
const routeHandler = require('../src/recorder/route-handler');
const Logger = require('../src/utils/logger');

const logger = new Logger({ moduleName: 'record-from-spec' });
const baseDir = process.cwd();
const testsDir = path.join(baseDir, 'tests');

function prompt(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise(resolve => rl.question(question, answer => { rl.close(); resolve(answer.trim()); }));
}

/**
 * 从简单 .md 规格文件中提取测试信息
 */
function parseTestCaseMd(filePath) {
  const content = fs.readFileSync(filePath, 'utf-8');
  const lines = content.split('\n');

  let url = '';
  let username = '';
  let password = '';
  let year = '';
  let captcha = '';

  for (const line of lines) {
    const t = line.trim();

    // URL: 打开浏览器访问登录页'http://...'
    const urlMatch = t.match(/['"](https?:\/\/[^'"]+)['"]/);
    if (urlMatch) url = urlMatch[1];

    // 输入用户名 xxx
    const userMatch = t.match(/输入用户名\s+(\S+)/);
    if (userMatch) username = userMatch[1];
    else {
      const userMatch2 = t.match(/输入(?:用户名|账号)[：:]\s*(\S+)/);
      if (userMatch2) username = userMatch2[1];
    }

    // 输入密码 xxx
    const passMatch = t.match(/输入密码\s+(\S+)/);
    if (passMatch) password = passMatch[1];

    // 年度选择 xxx
    const yearMatch = t.match(/年度选择\s+(\S+)/);
    if (yearMatch) year = yearMatch[1];

    // 输入验证码 xxx
    const captchaMatch = t.match(/输入验证码\s+(\S+)/);
    if (captchaMatch) captcha = captchaMatch[1];
  }

  return { url, username, password, year, captcha };
}

async function recordFromSpec() {
  const specPath = process.argv[2];
  if (!specPath || !fs.existsSync(specPath)) {
    console.error('用法: node scripts/record-from-spec.js <spec-file>');
    console.error('示例: node scripts/record-from-spec.js "specs/60-TestCase-0001.md"');
    process.exit(1);
  }

  // ═══ 1. 解析规格文件 ═══
  logger.info('');
  logger.info('正在解析测试规格文件: ' + specPath);
  const spec = parseTestCaseMd(specPath);
  logger.info('  目标URL: ' + (spec.url || '未指定'));
  logger.info('  账号: ' + (spec.username || '未指定'));
  logger.info('  密码: ' + (spec.password ? '****' : '未指定'));
  logger.info('  年度: ' + (spec.year || '未指定'));
  logger.info('  验证码: ' + (spec.captcha || '未指定'));

  if (!spec.url) {
    logger.error('未找到 URL，请检查规格文件格式');
    process.exit(1);
  }

  const scriptName = path.basename(specPath, '.md');
  const scriptPath = path.join(testsDir, scriptName + '.spec.ts');
  const setupPath = path.join(testsDir, scriptName + '.setup.ts');
  const harPath = path.join(testsDir, scriptName + '.har');

  if (!fs.existsSync(testsDir)) fs.mkdirSync(testsDir, { recursive: true });

  // ═══ 2. 生成登录 setup 脚本（使用 loginAdapter）═══
  logger.info('');
  logger.info('生成登录 setup 脚本...');
  const setupCode = loginAdapter.generateLoginSetup({
    url: spec.url,
    year: spec.year,
    username: spec.username,
    password: spec.password,
    captcha: spec.captcha,
    useAuthFile: true,
  });
  fs.writeFileSync(setupPath, setupCode, 'utf-8');
  logger.info('  Setup 已保存: ' + setupPath);

  // ═══ 3. 生成测试脚本（使用 loginAdapter + 预期结果）═══
  logger.info('生成测试脚本...');
  const loginCode = loginAdapter.generateLoginScript({
    url: spec.url,
    year: spec.year,
    username: spec.username,
    password: spec.password,
    captcha: spec.captcha,
    useAuthFile: false,
  });

  const testLines = [];
  testLines.push("import { test, expect } from '@playwright/test';");
  testLines.push('');
  testLines.push("test('" + (spec.captcha ? '登录成功-正确账号密码' : '登录成功-自动') + "', async ({ page }) => {");
  testLines.push('');
  // 缩进登录代码
  loginCode.split('\n').forEach(l => {
    if (l.trim()) testLines.push('  ' + l);
  });
  // 预期结果断言
  testLines.push('');
  testLines.push('  // === 预期结果验证 ===');
  testLines.push("  // 页面跳转到首页");
  testLines.push("  await expect(page).toHaveURL(url => !String(url).includes('/login'), { timeout: 30000 });");
  testLines.push("  await page.waitForLoadState('networkidle');");
  testLines.push("  // 右上角显示当前用户名");
  testLines.push("  await expect(page.getByText('" + spec.username + "').first()).toBeVisible({ timeout: 10000 });");
  testLines.push('});');
  testLines.push('');

  fs.writeFileSync(scriptPath, testLines.join('\n'), 'utf-8');
  logger.info('  测试脚本已保存: ' + scriptPath);

  // ═══ 4. 启动浏览器录制 + HAR Tracing ═══
  logger.info('');
  logger.info('╔' + '═'.repeat(48) + '╗');
  logger.info('║  即将打开浏览器执行登录录制...              ║');
  logger.info('║  会打开浏览器，自动填充已知凭据              ║');
  logger.info('║  验证码需您手动输入后点登录                   ║');
  logger.info('╚' + '═'.repeat(48) + '╝');
  logger.info('');

  const browser = await chromium.launch({
    headless: false,
    args: ['--ignore-certificate-errors'],
  });

  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    ignoreHTTPSErrors: true,
  });

  // ─── 注入 SmartSelector ═──
  const injectPath = path.join(baseDir, 'src', 'recorder', 'smart-recorder-inject.js');
  if (fs.existsSync(injectPath)) {
    await context.addInitScript(fs.readFileSync(injectPath, 'utf-8'));
  }

  const page = await context.newPage();

  // ─── HAR Tracing（Playwright 1.60+）═══
  logger.info('HAR Tracing 已启动: ' + path.basename(harPath));
  await context.tracing.startHar(harPath, {
    record: { content: 'attach', url: true, headers: true },
  });

  // ─── 导航到登录页 ═──
  const hasLoginPath = /\/login(\/|$)/.test(spec.url);
  const loginUrl = hasLoginPath ? spec.url : spec.url.replace(/\/+$/, '') + '/user/login';
  logger.info('正在打开: ' + loginUrl);
  await page.goto(loginUrl, { waitUntil: 'networkidle', timeout: 60000 });

  // ─── 自动填充已知凭据 ═──
  logger.info('自动填充已知凭据...');
  try {
    // 年度选择 — 兜底: bare combobox selectOption
    if (spec.year) {
      await page.waitForTimeout(500);
      // 优先 getByLabel（TreeSelect 模式），兜底 getByRole combobox selectOption
      const yearField = page.getByLabel('年度');
      if (await yearField.isVisible({ timeout: 3000 }).catch(() => false)) {
        await yearField.click();
        await page.waitForTimeout(300);
        await page.getByRole('option', { name: spec.year }).click().catch(() => {
          return page.getByRole('treeitem', { name: spec.year }).click().catch(() => {});
        });
        logger.info('  ✓ 年度已选择: ' + spec.year);
      } else {
        // 兜底 bare combobox（无 label，选项带"年"后缀）
        await page.getByRole('combobox').selectOption(spec.year + '年');
        logger.info('  ✓ 年度已选择（combobox）: ' + spec.year);
      }
    }

    // 账号 — 兜底: getByPlaceholder（placeholder 命名）
    if (spec.username) {
      // 优先 getByPlaceholder（placeholder="请输入用户名"），兜底 getByLabel 模糊匹配
      const userField = page.getByPlaceholder('请输入用户名');
      if (await userField.isVisible({ timeout: 3000 }).catch(() => false)) {
        await userField.click();
        await userField.fill(spec.username);
        logger.info('  ✓ 账号已填写: ' + spec.username);
      } else {
        // 兜底: getByLabel 模糊匹配
        const userField2 = page.getByLabel(/(请输入用户名|账号|用户名)/);
        if (await userField2.isVisible({ timeout: 3000 }).catch(() => false)) {
          await userField2.click();
          await userField2.fill(spec.username);
          logger.info('  ✓ 账号已填写（label兜底）: ' + spec.username);
        }
      }
    }

    // 密码 — 兜底: getByPlaceholder
    if (spec.password) {
      const passField = page.getByPlaceholder('请输入密码');
      if (await passField.isVisible({ timeout: 3000 }).catch(() => false)) {
        await passField.click();
        await passField.fill(spec.password);
        logger.info('  ✓ 密码已填写');
      } else {
        const passField2 = page.getByLabel(/(请输入密码|密码)/);
        if (await passField2.isVisible({ timeout: 3000 }).catch(() => false)) {
          await passField2.click();
          await passField2.fill(spec.password);
          logger.info('  ✓ 密码已填写（label兜底）');
        }
      }
    }

    // 验证码（如果已知）— 兜底: getByLabel
    if (spec.captcha) {
      // 优先 getByPlaceholder（placeholder="验证码"），兜底 getByLabel
      const captchaField = page.getByPlaceholder('验证码');
      if (await captchaField.isVisible({ timeout: 2000 }).catch(() => false)) {
        await captchaField.click();
        await captchaField.fill(spec.captcha);
        logger.info('  ✓ 验证码已填写: ' + spec.captcha);
      } else {
        const captchaField2 = page.getByLabel('验证码');
        if (await captchaField2.isVisible({ timeout: 2000 }).catch(() => false)) {
          await captchaField2.click();
          await captchaField2.fill(spec.captcha);
          logger.info('  ✓ 验证码已填写（label兜底）: ' + spec.captcha);
        }
      }
    }
  } catch (e) {
    logger.info('  自动填充提醒: ' + e.message + '（部分字段可能需要手动填写）');
  }

  // ═══ 5. 等待用户完成操作 ═══
  logger.info('');
  logger.info('已打开浏览器，请检查自动填充的凭据，手动输入验证码后点击登录。');
  logger.info('登录完成后，按 Enter 键停止录制并保存结果...');
  await prompt('');

  // ═══ 6. 停止 HAR Tracing ═══
  logger.info('正在停止 HAR Tracing...');
  try {
    await context.tracing.stopHar();
    logger.info('HAR 已保存: ' + harPath);
  } catch (e) {
    logger.warn('HAR Tracing 停止异常: ' + e.message);
  }

  // ═══ 7. 关闭浏览器 ═══
  await browser.close();
  logger.info('浏览器已关闭');

  // ═══ 8. 完成后处理 ═══
  if (fs.existsSync(scriptPath)) {
    let content = fs.readFileSync(scriptPath, 'utf-8');
    content = adapters.postProcessScript(content);
    content = routeHandler.enhanceNavigationScript(content);
    fs.writeFileSync(scriptPath, content, 'utf-8');
    logger.info('脚本后处理完成');
  }

  // ═══ 9. 输出总结 ═══
  logger.info('');
  logger.info('╔' + '═'.repeat(40) + '╗');
  logger.info('║  录制完成                                  ║');
  logger.info('╠' + '═'.repeat(40) + '╣');
  logger.info('║  测试脚本: ' + path.basename(scriptPath).padEnd(32) + '║');
  logger.info('║  Setup:    ' + path.basename(setupPath).padEnd(32) + '║');
  logger.info('║  HAR:      ' + path.basename(harPath).padEnd(32) + '║');
  logger.info('╚' + '═'.repeat(40) + '╝');
  logger.info('');

  // 回放提示
  logger.info('回放命令:');
  logger.info('  npx playwright test tests/' + path.basename(scriptPath));
  logger.info('');
  logger.info('查看 HAR:');
  logger.info('  npx playwright show-report ' + harPath);
}

recordFromSpec().catch(err => {
  logger.error('录制失败: ' + err.message + '\n' + err.stack);
  process.exit(1);
});
