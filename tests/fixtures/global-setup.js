/**
 * 全局 Setup - 认证状态检查
 *
 * 功能：
 * 1. 检查 auth.json 是否存在
 * 2. 报告文件大小和生成时长
 * 3. 超过 24 小时给出建议重新捕获的警告
 * 4. 不存在时给出捕获指引
 */
const fs = require('fs');
const path = require('path');

module.exports = async () => {
  const authPath = process.env.AUTH_STORAGE_PATH
    ? path.resolve(process.cwd(), process.env.AUTH_STORAGE_PATH)
    : path.resolve(__dirname, '../../auth.json');

  console.log('');
  console.log('  ╔══════════════════════════════════════════╗');
  console.log('  ║   🔐 认证状态检查 (globalSetup)         ║');
  console.log('  ╚══════════════════════════════════════════╝');

  if (!fs.existsSync(authPath)) {
    console.log('  ⚠️  auth.json 不存在！');
    console.log('');
    console.log('  📋 请先运行捕获命令：');
    console.log('     npm run capture-auth');
    console.log('     或者设置环境变量跳过认证：');
    console.log('     $env:AUTH_STORAGE_PATH=""');
    console.log('');
    console.log('  💡 测试将执行降级登录流程（自动使用账号密码登录）');
    console.log('');
    return;
  }

  const stats = fs.statSync(authPath);
  const ageHours = (Date.now() - stats.mtimeMs) / (1000 * 60 * 60);
  const sizeKB = (stats.size / 1024).toFixed(1);

  console.log(`  ✅ 认证文件: ${path.basename(authPath)}`);
  console.log(`  📏 大小: ${sizeKB} KB`);

  // 检查 auth.json 是否为空（只有空壳）
  const content = fs.readFileSync(authPath, 'utf-8');
  const parsed = JSON.parse(content);
  const hasCookies = parsed.cookies && parsed.cookies.length > 0;
  const hasStorage = parsed.origins && parsed.origins.length > 0;

  if (!hasCookies && !hasStorage) {
    console.log('  ⚠️  auth.json 为空（无有效的 Cookie 或 Storage）');
    console.log('  📋 请重新运行捕获命令：npm run capture-auth');
    console.log('  💡 测试将执行降级登录流程');
  } else if (ageHours > 24) {
    console.log(`  ⏰ 生成于 ${Math.floor(ageHours)} 小时前，建议重新捕获`);
    console.log('  📋 运行: npm run capture-auth');
  } else if (ageHours > 1) {
    console.log(`  ⏰ ${Math.floor(ageHours)} 小时前生成，有效期良好`);
  } else {
    console.log('  ⏰ 刚刚生成，有效期良好');
  }
  console.log('');
};
