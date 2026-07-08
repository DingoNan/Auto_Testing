/**
 * 项目初始化脚本
 * 一键安装依赖、初始化 Playwright、创建目录结构
 */
const { exec } = require('child_process');
const fs = require('fs');
const path = require('path');

const PROJECT_DIR = process.cwd();

const REQUIRED_DIRS = [
  'src/recorder',
  'src/runner',
  'src/agents',
  'src/ollama',
  'tests',
  'tests/fixtures',
  'specs',
  'logs',
  'playwright-report',
  'test-results',
  'scripts',
];

async function runCommand(command, description) {
  return new Promise((resolve, reject) => {
    console.log(`\n[${description}] 开始...`);
    const proc = exec(command, { cwd: PROJECT_DIR }, (error, stdout) => {
      if (error) {
        console.error(`[${description}] 失败: ${error.message}`);
        reject(error);
      } else {
        console.log(`[${description}] 完成`);
        if (stdout) console.log(stdout.substring(0, 500));
        resolve(stdout);
      }
    });
    proc.stdout?.on('data', data => process.stdout.write(data));
    proc.stderr?.on('data', data => process.stderr.write(data));
  });
}

async function init() {
  console.log('='.repeat(50));
  console.log('  Auto Testing v2.0 - 项目初始化');
  console.log('='.repeat(50));
  console.log(`项目路径: ${PROJECT_DIR}`);

  // 1. 检查 Node.js 版本
  const nodeVersion = process.version;
  console.log(`\nNode.js 版本: ${nodeVersion}`);
  const major = parseInt(nodeVersion.slice(1).split('.')[0]);
  if (major < 18) {
    console.warn('警告: 建议使用 Node.js 18+，当前版本 ' + nodeVersion);
  }

  // 2. 创建必要目录
  console.log('\n[创建目录] 开始...');
  REQUIRED_DIRS.forEach(dir => {
    const dirPath = path.join(PROJECT_DIR, dir);
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
      console.log(`  已创建: ${dir}`);
    }
  });
  console.log('[创建目录] 完成');

  // 3. 安装 npm 依赖
  try {
    await runCommand('npm install', '安装 npm 依赖');
  } catch {
    console.warn('npm install 失败，请手动运行 npm install');
  }

  // 4. 安装 Playwright 浏览器
  try {
    await runCommand('npx playwright install chromium', '安装 Playwright 浏览器');
  } catch {
    console.warn('Playwright 浏览器安装失败，请手动运行 npx playwright install');
  }

  // 5. 检查 Ollama 服务
  console.log('\n[检查 Ollama] 开始...');
  const http = require('http');
  const req = http.get('http://localhost:11434/api/tags', (res) => {
    let data = '';
    res.on('data', chunk => data += chunk);
    res.on('end', () => {
      try {
        const models = JSON.parse(data).models || [];
        console.log(`  Ollama 服务: 运行中 (可用模型: ${models.length} 个)`);
        models.forEach(m => console.log(`    - ${m.name}`));
      } catch {
        console.log('  Ollama 服务: 正在运行');
      }
    });
  });
  req.on('error', () => {
    console.log('  Ollama 服务: 未运行（如需 AI 功能请启动 ollama serve）');
  });
  req.end();

  // 6. 初始化 Playwright Test Agents（如果 playwright 版本支持）
  try {
    await runCommand('npx playwright init-agents --loop=opencode 2>&1 || echo "Agents init skipped"', '初始化 Test Agents');
  } catch {
    console.log('  Playwright Test Agents 初始化已跳过（版本不支持时自动忽略）');
  }

  console.log('\n' + '='.repeat(50));
  console.log('  初始化完成！');
  console.log('='.repeat(50));
  console.log('\n常用命令:');
  console.log('  npm start        - 启动测试执行器');
  console.log('  npm run record   - 启动录制器');
  console.log('  npm test         - 运行 Playwright 测试');
  console.log('  npm run test:ui  - UI 模式运行测试');
}

init().catch(err => {
  console.error(`初始化失败: ${err.message}`);
  process.exit(1);
});
