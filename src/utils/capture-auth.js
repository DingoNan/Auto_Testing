#!/usr/bin/env node
/**
 * ============================================================
 *  📸 Playwright 登录态捕获工具
 *  一次人工登录，AI/自动化无限复用
 *
 *  用法: node src/utils/capture-auth.js
 *       也可: npm run capture-auth
 *
 *  原理: 人工在浏览器中完成登录 → 按回车 →
 *        Playwright 自动调用 storageState 保存
 *        Cookie + localStorage + sessionStorage 到 auth.json
 * ============================================================
 */
require('dotenv').config();
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const readline = require('readline');

// ---------- 配置 ----------
const CONFIG = {
  // 目标登录页
  loginUrl: process.env.LOGIN_URL || process.env.BASE_URL || 'http://172.16.21.242:8080/caic/#/caic-web/login',
  // 登录成功后跳转的页面（用于验证登录成功）
  verifyUrl: process.env.VERIFY_URL || process.env.BASE_URL || 'http://172.16.21.242:8080/caic/#/caic-web/workbench',
  // auth.json 保存路径
  authPath: path.resolve(__dirname, '../../', process.env.AUTH_STORAGE_PATH || 'auth.json'),
  // 浏览器语言
  locale: 'zh-CN',
};

// ---------- 打印横幅 ----------
function printBanner() {
  console.log('');
  console.log('  ╔══════════════════════════════════════════════════╗');
  console.log('  ║        🎭  Playwright 登录态捕获工具 v1.0        ║');
  console.log('  ║    一次人工登录 → AI/自动化无限复用登录态       ║');
  console.log('  ╚══════════════════════════════════════════════════╝');
  console.log('');
  console.log(`  🌐  目标系统: ${CONFIG.loginUrl}`);
  console.log(`  📂  保存路径: ${CONFIG.authPath}`);
  console.log('');
}

// ---------- 创建 readline 交互 ----------
function createPrompt() {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return {
    waitForEnter: () => new Promise((resolve) => {
      rl.question('  ✅ 登录成功后，按 [Enter] 回车键保存登录态... ', () => {
        resolve();
      });
    }),
    close: () => rl.close(),
  };
}

// ---------- 主流程 ----------
async function captureAuth() {
  printBanner();

  // 检查 auth.json 是否已存在，提示是否覆盖
  if (fs.existsSync(CONFIG.authPath)) {
    const stats = fs.statSync(CONFIG.authPath);
    const ageHours = ((Date.now() - stats.mtimeMs) / (1000 * 60 * 60)).toFixed(1);
    const sizeKB = (stats.size / 1024).toFixed(1);
    console.log(`  ⚠️  现有登录态: ${path.basename(CONFIG.authPath)} (${sizeKB} KB, ${ageHours} 小时前)`);
    console.log(`      覆盖将丢失旧的登录态。\n`);
  }

  // 启动浏览器（headed 模式，人工操作）
  console.log('  🚀  启动 Chromium 浏览器...\n');
  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext({
    locale: CONFIG.locale,
    storageState: undefined, // 不使用已有登录态，从头登录
  });
  const page = await context.newPage();

  // 导航到登录页
  await page.goto(CONFIG.loginUrl, { waitUntil: 'networkidle' });

  console.log('  ╔══════════════════════════════════════════════════╗');
  console.log('  ║   🔓  请在浏览器中完成登录操作                    ║');
  console.log('  ║      支持: 账号密码 / 验证码 / 扫码 / 多因素认证  ║');
  console.log('  ║                                                  ║');
  console.log('  ║  💡 如何确认登录成功？                            ║');
  console.log('  ║   • 页面成功跳转到工作台/首页                     ║');
  console.log('  ║   • 右上角显示用户名/头像                         ║');
  console.log('  ║   • 能正常浏览业务页面                            ║');
  console.log('  ╚══════════════════════════════════════════════════╝');
  console.log('');

  const prompt = createPrompt();

  // 等待用户按回车
  await prompt.waitForEnter();
  prompt.close();

  // 保存登录态
  console.log(`\n  💾  正在保存登录态到 ${path.basename(CONFIG.authPath)} ...`);
  await context.storageState({ path: CONFIG.authPath });

  // 验证保存结果（检查文件内容有效性，类似 global-setup.js 的做法）
  var authValid = false;
  if (fs.existsSync(CONFIG.authPath)) {
    const stats = fs.statSync(CONFIG.authPath);
    const sizeKB = (stats.size / 1024).toFixed(1);
    console.log(`  ✅  文件已保存 (${sizeKB} KB)`);
    console.log(`      📄 ${CONFIG.authPath}\n`);

    // 解析并验证内容
    try {
      const raw = fs.readFileSync(CONFIG.authPath, 'utf-8');
      const parsed = JSON.parse(raw);
      const cookieCount = (parsed.cookies || []).length;
      const originCount = (parsed.origins || []).length;
      const hasValidContent = cookieCount > 0 || originCount > 0;

      console.log(`  📦  内容详情:`);
      console.log(`      • Cookies: ${cookieCount} 个`);
      console.log(`      • Origins (localStorage/sessionStorage): ${originCount} 个`);
      if (hasValidContent) {
        console.log(`  ✅  登录态内容有效，可被测试脚本引用`);
        authValid = true;
      } else {
        console.log(`  ⚠️  auth.json 内容为空（无 Cookie 或 Storage），请重新登录`);
      }
    } catch (e) {
      console.log(`  ❌  auth.json 解析失败: ${e.message}，请重新捕获`);
    }
    console.log('');
  } else {
    console.error(`  ❌  保存失败！${CONFIG.authPath} 未生成。\n`);
  }

  // 清理
  await page.close();
  await context.close();
  await browser.close();

  console.log('  ──────────────────────────────────────────────');
  console.log('  🎉  捕获完成！');
  if (authValid) {
    console.log('  ✅  ' + path.basename(CONFIG.authPath) + ' 内容有效（含 Cookie/Storage），可供测试脚本引用');
  } else {
    console.log('  ⚠️  ' + path.basename(CONFIG.authPath) + ' 内容无效，请重新捕获');
  }
  console.log('');
  console.log('  📋  说明：capture-auth 仅产出 auth.json（登录态文件），不含 .ts 测试脚本');
  console.log('      测试脚本需要另外录制：npm run record');
  console.log('  ──────────────────────────────────────────────\n');
}

// ---------- 启动 ----------
captureAuth().catch((err) => {
  console.error('\n  ❌  捕获过程出错:', err.message);
  console.error('     请检查网络连接和目标系统是否可访问。\n');
  process.exit(1);
});
