/**
 * 测试执行器主模块
 * 交互式选择并运行 Playwright 测试，集成 AI 失败分析和报告
 */
require('dotenv').config();

const { exec, spawn, execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { chromium } = require('playwright');
const TestHealerAgent = require('../agents/test-healer');
const LocatorPicker = require('../utils/locator-picker');
const Logger = require('../utils/logger');
const { generateReport } = require('../reporter/report-generator');
const { generateCompareReport } = require('../reporter/compare-generator');

const logger = new Logger({ moduleName: 'runner' });

// ============ 工具函数 ============

function prompt(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise(resolve => {
    rl.question(question, answer => { rl.close(); resolve(answer.trim()); });
  });
}

function checkAndCreateDirs(baseDir) {
  const requiredDirs = ['tests', 'logs', 'playwright-report', 'test-results', 'playback-reports', 'blob-reports'];
  let allExist = true;
  requiredDirs.forEach(dir => {
    const dirPath = path.join(baseDir, dir);
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
      console.log(`已创建目录: ${dirPath}`);
      allExist = false;
    }
  });
  if (allExist) console.log('所需目录均存在。');
}

function getTestFiles(testsDir) {
  if (!fs.existsSync(testsDir)) return [];
  var files = fs.readdirSync(testsDir);

  // 检测误存为 .spec.ts 的 PO 类文件（不含 test() 块的 .spec.ts）
  var poInSpecFiles = files.filter(function(f) {
    return (f.endsWith('.spec.ts') || f.endsWith('.spec.js'));
  }).filter(function(f) {
    var content = fs.readFileSync(path.join(testsDir, f), 'utf-8');
    // 包含 class 定义但没有 test() 块 → 很可能是 PO 类误用 .spec.ts
    return /\bclass\s+\w+/.test(content) && !/\btest\(/.test(content);
  });

  if (poInSpecFiles.length > 0) {
    console.log('');
    console.log('  ⚠️  检测到以下文件可能是 PO 类但被保存为 .spec.ts（会导致 "No tests found"）：');
    poInSpecFiles.forEach(function(f) {
      var poName = f.replace(/\.spec\.ts$/, '.po.ts').replace(/\.spec\.js$/, '.po.js');
      console.log('    ' + f + '  → 建议重命名为 ' + poName);
    });
    console.log('  重命名后可避免影响测试执行，PO 类文件不会被 Playwright 扫描。');
    console.log('');
  }

  return files
    .filter(function(f) { return f.endsWith('.spec.ts') || f.endsWith('.spec.js'); })
    .map(function(f, i) { return { id: i + 1, name: f }; });
}

function logToFile(message, logFilePath, level = 'INFO') {
  const ts = new Date().toISOString();
  const msg = `[${ts}] [${level}] ${message}`;
  try {
    fs.appendFileSync(logFilePath, msg + '\n', 'utf-8');
  } catch (e) {
    console.error(`[logToFile ERROR] 写入日志失败: ${e.message}`);
  }
  console.log(msg);
}

function filterNpmWarnings(data) {
  return !data.includes('npm WARN config global');
}

function stripAnsiCodes(str) {
  return str.replace(/\x1b\[[0-9;]*m/g, '');
}

// ============ Playwright 工具 ============

function installPlaywrightBrowsers(logFilePath) {
  return new Promise((resolve, reject) => {
    logToFile('正在安装 Playwright 浏览器...', logFilePath, 'INFO');
    exec('npx playwright install chromium', (error, stdout) => {
      if (error) {
        logToFile(`浏览器安装失败: ${error.message}`, logFilePath, 'ERROR');
        reject(error);
      } else {
        logToFile('浏览器安装成功。', logFilePath, 'INFO');
        resolve();
      }
    });
  });
}

// ============ AI 自动修复（增强版：定位器优先替换 + 修复历史传递）============

async function autoRepairScript(specFile, failureInfo, logFilePath, baseDir) {
  const MAX_REPAIR_ROUNDS = 3;
  let currentRound = 0;
  let diagnosis = null;
  const repairHistory = []; // 记录每轮修复尝试，供后续诊断参考

  while (currentRound < MAX_REPAIR_ROUNDS) {
    currentRound++;
    console.log(`\n🔧 第 ${currentRound}/${MAX_REPAIR_ROUNDS} 轮 AI 修复...`);
    logToFile(`开始第 ${currentRound} 轮 AI 修复: ${specFile}`, logFilePath, 'INFO');

    // 1. 备份原文件
    const backupPath = specFile.replace(/\.spec\.ts$/, `.ai-backup-${Date.now()}.spec.ts`);
    const specContent = fs.readFileSync(specFile, 'utf-8');
    fs.writeFileSync(backupPath, specContent, 'utf-8');
    console.log(`📦 已备份原文件: ${path.basename(backupPath)}`);

    // 2. 在文件开头添加修复标注注释
    const repairMarker = `// AI回放修复 (第${currentRound}轮, ${new Date().toLocaleString()})\n`;

    // 3. 读取测试代码，调 AI 生成修复方案
    try {
      const healer = new TestHealerAgent();
      // 如果没有 diagnosis，先做诊断（传入修复历史，避免重复无效方案）
      if (!diagnosis) {
        console.log('🤖 正在分析失败原因...');
        diagnosis = await healer.diagnose(failureInfo, null, repairHistory);
        console.log(`  根本原因: ${diagnosis.rootCause}`);
        console.log(`  置信度: ${diagnosis.confidence}`);
      }

      // === 新增：优先尝试精准定位器替换（低风险，避免全量重写）===
      let targetedFixApplied = false;
      let failingLocator = null;
      const errMsg = (failureInfo.errorMessage || '') + ' ' + (diagnosis.raw || '');
      // 从错误信息中提取失败定位器模式
      const locMatch = errMsg.match(/page\.locator\(['"](.+?)['"]\)/) ||
                       errMsg.match(/(getByRole\([^)]+\))/) ||
                       errMsg.match(/(getByText\([^)]+\))/) ||
                       errMsg.match(/(getByLabel\([^)]+\))/) ||
                       errMsg.match(/(getByPlaceholder\([^)]+\))/);
      if (locMatch) { failingLocator = locMatch[1] || locMatch[0]; }
      // 兜底：从错误消息反引号内容提取
      if (!failingLocator) {
        const btMatch = errMsg.match(/`([^`]+)`/);
        if (btMatch) { failingLocator = btMatch[1]; }
      }

      if (failingLocator && specContent.indexOf(failingLocator) !== -1) {
        console.log(`🔍 检测到失败定位器: ${failingLocator.substring(0, 100)}`);
        try {
          const { chromium } = require('playwright');
          const browser = await chromium.launch({ headless: true });
          const page = await browser.newPage();
          const urlMatch = specContent.match(/page\.goto\(['"](.+?)['"]\)/);
          let pageHtml = '';
          if (urlMatch) {
            await page.goto(urlMatch[1], { waitUntil: 'domcontentloaded', timeout: 15000 }).catch(function() {});
            await page.waitForTimeout(2000);
            pageHtml = await page.content().catch(function() { return ''; });
          }
          const newLocator = await healer.suggestLocator(failingLocator, pageHtml);
          await browser.close();

          if (newLocator && newLocator !== failingLocator && newLocator.length < 200) {
            console.log(`💡 AI 建议替换为: ${newLocator.substring(0, 100)}`);
            let updatedCode;
            // 🐛 修复：检测 failingLocator 是否在 page.locator('...') 内部
            // 如果是，且新定位器是完整 Playwright 方法，替换整个 .locator() 表达式
            // 避免生成 page.locator('... > page.getByRole(...)') 的语法错误
            const escapedFailing = failingLocator.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const locatorCallRegex = new RegExp("page\\.locator\\(['\"][^'\"]*" + escapedFailing + "[^'\"]*['\"]\\)");
            const inLocatorCall = locatorCallRegex.test(specContent);
            const isPlaywrightMethod = /^(page\.|getBy|locator\()/.test(newLocator);
            if (inLocatorCall && isPlaywrightMethod && !failingLocator.startsWith('page.')) {
              // 替换整个 page.locator('...') 为新定位器方法
              console.log('  ⚡ 检测到 locator() 上下文，替换完整表达式');
              updatedCode = specContent.replace(locatorCallRegex, newLocator);
            } else {
              // 普通字符串级替换
              updatedCode = specContent.split(failingLocator).join(newLocator);
            }
            if (updatedCode !== specContent) {
              fs.writeFileSync(specFile, repairMarker + '// 定位器替换: ' + failingLocator + ' → ' + newLocator + '\n' + updatedCode, 'utf-8');
              console.log('✅ 已执行精准定位器替换修复');
              targetedFixApplied = true;
            }
          } else {
            console.log('ℹ️ AI 未建议有效替换，继续全量修复');
          }
        } catch (locErr) {
          console.log(`⚠️ 定位器替换异常: ${locErr.message}，继续全量修复`);
        }
      }

      // === 全量修复（仅当定位器替换未命中时）===
      let fixedCode = null;
      if (!targetedFixApplied) {
        console.log('🤖 正在生成修复后代码（可能需要 1-3 分钟，请耐心等待）...');
        // 代码生成需要更长时间，临时提高超时到 300s
        const origTimeout = healer.ollama.timeout;
        healer.ollama.timeout = 300000;
        fixedCode = await healer.suggestFix(specContent, diagnosis);
        healer.ollama.timeout = origTimeout;

        if (!fixedCode || fixedCode === specContent.trim()) {
          console.log('⚠️  AI 未能生成有效修复，跳过此轮');
          logToFile(`第 ${currentRound} 轮修复: AI 未生成有效修复`, logFilePath, 'WARN');
          repairHistory.push({ round: currentRound, diagnosis: diagnosis, fixAttempt: null, exitCode: -1 });
          break;
        }

        // 4. 写入修复后代码（保留标注注释）
        fs.writeFileSync(specFile, repairMarker + fixedCode, 'utf-8');
        console.log(`✅ 修复代码已写入: ${specFile}`);
      }
      logToFile(`第 ${currentRound} 轮修复: AI 修复已写入文件`, logFilePath, 'INFO');

      // 5. 询问是否验证
      const verifyChoice = (await prompt('\n是否验证修复后脚本？(y/n，默认 y)：') || 'y').toLowerCase();
      if (verifyChoice !== 'y') {
        console.log('💡 跳过验证，修复完成');
        return;
      }

      // 6. 重新执行该测试
      console.log(`\n🔄 正在重新执行测试以验证修复...`);
      logToFile(`第 ${currentRound} 轮验证: 重新执行测试`, logFilePath, 'INFO');

      const testFileName = path.basename(specFile);
      const tempConfig = createTempConfig(baseDir, [testFileName]);
      const args = ['playwright', 'test', '--config', path.basename(tempConfig), '--headed', '--project=chromium'];

      const shellCmd = process.env.comspec || 'cmd.exe';
      const child = spawn(shellCmd, ['/c', 'npx', ...args], { cwd: baseDir });

      let verifyOutput = '';
      child.stdout.on('data', d => {
        const t = typeof d === 'string' ? d : d.toString('utf-8');
        if (filterNpmWarnings(t)) verifyOutput += stripAnsiCodes(t);
      });
      child.stderr.on('data', d => {
        const t = typeof d === 'string' ? d : d.toString('utf-8');
        if (filterNpmWarnings(t)) verifyOutput += stripAnsiCodes(t);
      });

      const exitCode = await new Promise(resolve => child.on('close', resolve));

      // 清理临时配置
      try { fs.unlinkSync(tempConfig); } catch {}

      // 记录修复历史（供下一轮诊断参考）
      repairHistory.push({
        round: currentRound,
        diagnosis: diagnosis,
        fixAttempt: targetedFixApplied ? '定位器替换: ' + (failingLocator || '') : (fixedCode || '').substring(0, 300),
        exitCode: exitCode,
      });

      if (exitCode === 0) {
        console.log(`\n🎉 第 ${currentRound} 轮修复验证通过！测试已通过`);
        logToFile(`第 ${currentRound} 轮修复: 验证通过`, logFilePath, 'INFO');
        return;
      } else {
        console.log(`\n❌ 第 ${currentRound} 轮修复验证未通过`);
        logToFile(`第 ${currentRound} 轮修复: 验证失败`, logFilePath, 'WARN');

        // 恢复备份文件供下一轮修复
        fs.writeFileSync(specFile, specContent, 'utf-8');

        if (currentRound < MAX_REPAIR_ROUNDS) {
          console.log('🔄 将在原文件基础上继续下一轮修复...');
          // 重置诊断，但保留 repairHistory（下一轮诊断会看到历史）
          diagnosis = null;
          // 更新 failureInfo 以包含本轮新的输出
          const newFailureMatch = verifyOutput.match(/(?:FAIL|✖|×|✘)\s*\d+\s*\[.+?\]\s*›\s*(.+?)\n[\s\S]*?(?:Error|错误)[：:]\s*([^\n]+)/);
          if (newFailureMatch) {
            failureInfo.errorMessage = newFailureMatch[2]?.trim();
          }
          logToFile(`第 ${currentRound} 轮修复历史已记录（共 ${repairHistory.length} 条）`, logFilePath, 'INFO');
        } else {
          console.log(`\n⚠️  已达最大修复次数 (${MAX_REPAIR_ROUNDS} 轮)，修复未完全通过`);
          console.log('💡 建议: 手动检查定位器问题，或使用元素排查工具重新选取元素');
          logToFile(`已达最大修复次数，建议手动修复`, logFilePath, 'WARN');

          // 恢复原始文件
          fs.writeFileSync(specFile, specContent, 'utf-8');
          console.log(`📦 已恢复原始文件: ${path.basename(specFile)}`);
          console.log(`📦 备份文件保留: ${path.basename(backupPath)}`);
        }
      }
    } catch (repairErr) {
      console.log(`\n⚠️  AI 修复失败: ${repairErr.message}`);
      logToFile(`第 ${currentRound} 轮修复异常: ${repairErr.message}`, logFilePath, 'ERROR');
      // 恢复原文件
      fs.writeFileSync(specFile, specContent, 'utf-8');
      break;
    }
  }
}

// ============ AI 服务检查 ============

async function checkAIService() {
  try {
    const aiClient = new (require('../ollama/client'));
    const health = await aiClient.checkHealth();
    console.log(health.message);
    if (!health.available || !health.modelExists) {
      console.log('  💡 AI 功能（失败诊断/脚本生成）将降级为手动模式');
    }
  } catch {
    // 静默失败，不影响主流程
  }
}

// ============ AI 诊断 ============

async function analyzeFailure(failureInfo, logFilePath) {
  try {
    logToFile('正在调用 AI 诊断测试失败原因...', logFilePath, 'INFO');
    const healer = new TestHealerAgent();

    // 如果提取到了 error-context.md，作为 domSnippet 传入以丰富 AI 分析
    const diagnoseOptions = {
      testName: failureInfo.testName,
      errorMessage: failureInfo.errorMessage,
      errorLocation: failureInfo.errorLocation,
      screenshotPath: failureInfo.screenshotPath,
      domSnippet: failureInfo.errorContext,  // error-context.md 含 ARIA 快照和源码
    };

    const diagnosis = await healer.diagnose(diagnoseOptions);
    logToFile(`AI 诊断结果:`, logFilePath, 'INFO');
    logToFile(`  根本原因: ${diagnosis.rootCause}`, logFilePath, 'INFO');
    logToFile(`  修复建议: ${(diagnosis.fixSuggestion || '').substring(0, 200)}`, logFilePath, 'INFO');
    logToFile(`  置信度: ${diagnosis.confidence}`, logFilePath, 'INFO');

    console.log(`\n🤖 AI 诊断结果:`);
    console.log(`  根本原因: ${diagnosis.rootCause}`);
    console.log(`  置信度: ${diagnosis.confidence}`);
    if (diagnosis.fixSuggestion) {
      console.log(`  修复建议: ${diagnosis.fixSuggestion.substring(0, 300)}${diagnosis.fixSuggestion.length > 300 ? '...' : ''}`);
    }

    return diagnosis;
  } catch (error) {
    logToFile(`AI 诊断失败: ${error.message}`, logFilePath, 'WARN');
    console.log(`\n⚠️ AI 诊断失败: ${error.message}`);
    return null;
  }
}

// ============ 报告服务 ============

function openReport(baseDir) {
  const reportDir = path.join(baseDir, 'playwright-report');
  if (fs.existsSync(reportDir)) {
    const indexFile = path.join(reportDir, 'index.html');
    console.log(`📊 Playwright 原生报告: ${indexFile}`);
    // 直接打开 index.html，不走 HTTP 服务
    // start 打开文件后立即返回，不阻塞主流程，无后台服务残留
    exec(`start "" "${indexFile}"`);
  } else {
    console.log('未找到 Playwright 原生报告，请在测试执行后查看');
  }
}

// ============ 生成临时配置文件 ============

/**
 * 创建临时 Playwright 配置 JS 文件，过滤仅运行选中的测试文件
 * 
 * 为什么需要这个？
 * Playwright CLI 在 Windows 上接收中文文件名参数时无法匹配测试文件。
 * 将中文文件名写入配置文件（UTF-8），CLI 只传 ASCII 参数即可绕过此限制。
 */
function createTempConfig(baseDir, selectedFiles, runName, batchIndex) {
  const configPath = path.join(baseDir, `_run_config_${Date.now()}.js`);

  const runNameOption = runName ? `, runName: '${runName}'` : '';
  const blobOutputDir = batchIndex !== undefined
    ? `./blob-reports/batch-${batchIndex}`
    : `./blob-reports/run-${Date.now()}`;
  const blobFileName = `report.zip`;

  const configContent = `
const { defineConfig, devices } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests',
  testMatch: ${JSON.stringify(selectedFiles.map(f => `**/${f}`))},
  timeout: 120 * 1000,
  expect: { timeout: 15000 },
  fullyParallel: true,
  workers: process.env.CI ? 1 : '50%',
  retries: process.env.CI ? 2 : 1,
  globalSetup: require.resolve('./tests/fixtures/global-setup.js'),
  globalTeardown: require.resolve('./tests/fixtures/global-teardown.js'),
  reporter: [
    ['list'],
    ['./src/reporter/custom-reporter.js', { outputDir: './playback-reports'${runNameOption}}],
    ['blob', { outputDir: '${blobOutputDir}', fileName: '${blobFileName}' }]
  ],
  use: {
    baseURL: process.env.BASE_URL || 'http://172.16.21.242:8080/caic/#/caic-web/login',
    headless: true,
    viewport: { width: 1920, height: 1080 },
    ignoreHTTPSErrors: true,
    actionTimeout: 30000,
    navigationTimeout: 30000,
    screenshot: 'on',
    video: 'on',
    trace: 'on',
    storageState: process.env.AUTH_STORAGE_PATH || './auth.json',
    launchOptions: {
      slowMo: 100,
      args: ['--disable-web-security', '--disable-infobars', '--no-sandbox']
    }
  },
  projects: [
    {
      name: 'chromium',
      use: { browserName: 'chromium', ...devices['Desktop Chrome'], permissions: ['geolocation'] },
    },
    {
      name: 'firefox',
      use: { browserName: 'firefox' },
    },
    {
      name: 'webkit',
      use: { browserName: 'webkit', ...devices['Desktop Safari'] },
    },
  ],
});
`;

  fs.writeFileSync(configPath, configContent.trim(), 'utf-8');
  return configPath;
}

// ============ 分批执行 ============

/**
 * 执行一批测试文件，返回退出码和输出内容
 * @param {string[]} files - 测试文件名数组
 * @param {string} baseDir - 项目目录
 * @param {string} browser - 浏览器类型
 * @param {boolean} isHeaded - 是否带界面
 * @param {string} logFilePath - 日志文件路径
 * @param {object} [batchInfo] - 批次信息（用于日志）
 * @returns {Promise<{code: number, testOutput: string}>}
 */
function runTestBatch(files, baseDir, browser, isHeaded, logFilePath, batchInfo, runName, batchIndex) {
  return new Promise((resolve) => {
    const tempConfig = createTempConfig(baseDir, files, runName, batchIndex);
    const batchLabel = batchInfo ? `[第${batchInfo.current}/${batchInfo.total}批] ` : '';

    logToFile(`${batchLabel}执行测试文件: ${files.join(', ')}`, logFilePath, 'INFO');
    logToFile(`${batchLabel}临时配置: ${path.basename(tempConfig)}`, logFilePath, 'INFO');

    // 构建 CLI 参数
    const args = ['playwright', 'test', '--config', path.basename(tempConfig)];
    if (isHeaded) args.push('--headed');
    args.push(`--project=${browser}`);

    logToFile(`${batchLabel}执行命令: npx ${args.join(' ')}`, logFilePath, 'INFO');
    logToFile(`${batchLabel}正在执行测试用例...`, logFilePath, 'INFO');

    const shellCmd = process.env.comspec || 'cmd.exe';
    const childProcess = spawn(shellCmd, ['/c', 'npx', ...args], { cwd: baseDir });

    let testOutput = '';

    childProcess.stdout.on('data', data => {
      const text = typeof data === 'string' ? data : data.toString('utf-8');
      if (filterNpmWarnings(text)) {
        const clean = stripAnsiCodes(text);
        testOutput += clean;
        logToFile(clean, logFilePath, 'DEBUG');
      }
    });

    childProcess.stderr.on('data', data => {
      const text = typeof data === 'string' ? data : data.toString('utf-8');
      if (filterNpmWarnings(text)) {
        const clean = stripAnsiCodes(text);
        testOutput += clean;
        logToFile(clean, logFilePath, 'ERROR');
      }
    });

    childProcess.on('close', (code) => {
      // 清理临时配置文件
      try { fs.unlinkSync(tempConfig); } catch {}
      resolve({ code: code || 0, testOutput });
    });
  });
}

// ============ Screencast 录屏录制 ============

/**
 * 使用 Playwright 1.59+ screencast API 录制测试执行过程
 * 生成带操作标注和章节标记的视频，便于排查失败和演示
 */
async function recordScreencast() {
  console.log('\n' + '='.repeat(50));
  console.log('  🎬 测试录屏模式');
  console.log('  使用 screencast API 录制带标注的操作视频');
  console.log('='.repeat(50));

  const url = await prompt('请输入测试页面 URL：');
  if (!url) { console.log('URL 不能为空。'); return; }

  const outputPath = await prompt('视频保存路径（默认 ./recordings）：') || './recordings';
  if (!fs.existsSync(outputPath)) fs.mkdirSync(outputPath, { recursive: true });

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const videoPath = path.resolve(outputPath, `test_recording_${timestamp}.webm`);

  console.log(`\n🚀 启动浏览器: ${url}`);
  console.log('💡 请在浏览器中执行测试操作，所有操作将被录制');
  console.log('💡 按 Ctrl+C 停止录制\n');

  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    recordVideo: { dir: outputPath, size: { width: 1920, height: 1080 } },
  });
  const page = await context.newPage();

  try {
    // 启动 screencast 录屏（带操作标注）
    await page.screencast.start({ path: videoPath });
    await page.screencast.showActions({
      position: 'top-right',
      fontSize: 20,
    });

    // 显示开始章节
    await page.screencast.showChapter('开始测试', {
      description: `正在访问: ${url}`,
    });

    await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });

    await page.screencast.showOverlay('✅ 页面已加载，请开始操作...', { duration: 2000 });

    // 等待用户手动操作，持续录制
    console.log('\n⏺️  正在录制... 浏览器中的每一步操作都会被记录');
    console.log('   操作标注显示在右上角，被点击元素会高亮闪烁');
    console.log('   关闭浏览器将自动停止录制\n');

    // 同时等待：用户按 Enter 或 浏览器关闭（无需按 Enter）
    let rl;
    const enterPromise = new Promise(resolve => {
      rl = readline.createInterface({ input: process.stdin, output: process.stdout });
      rl.question('操作完成后按 Enter 停止录制...', () => {
        rl.close();
        resolve('enter');
      });
    });

    const closePromise = new Promise(resolve => {
      const onClosed = () => { rl.close(); resolve('closed'); };
      page.on('close', onClosed);
      context.on('close', onClosed);
      browser.on('disconnected', onClosed);
    });

    const stopReason = await Promise.race([closePromise, enterPromise]);

    if (stopReason === 'closed') {
      console.log('\n⏺️  检测到浏览器已关闭，录制自动停止');
    }

    // 尝试停止录屏（页面已关闭时静默失败）
    try { await page.screencast.stop(); } catch {}

    console.log(`\n✅ 录屏完成！`);
    console.log(`📹 视频文件: ${videoPath}`);

    // 检查文件是否存在，再决定是否询问转换
    let actualVideoPath = videoPath;
    const fileExists = fs.existsSync(videoPath);

    if (!fileExists) {
      // screencast 文件未保存（浏览器提前关闭），查找 recordVideo 自动保存的文件
      try {
        const recordFiles = fs.readdirSync(outputPath)
          .filter(f => f.startsWith('page@') && f.endsWith('.webm'))
          .sort()
          .reverse();
        if (recordFiles.length > 0) {
          actualVideoPath = path.resolve(outputPath, recordFiles[0]);
          console.log(`📹 检测到 Playwright 自动录制的视频: ${recordFiles[0]}`);
        }
      } catch {
        // 读取目录失败时忽略
      }
    }

    const actualFileExists = fs.existsSync(actualVideoPath);
    if (actualFileExists) {
      const convertAnswer = await prompt('是否转换为 MP4 格式？(y/n，默认 n)：');
      if (convertAnswer && convertAnswer.toLowerCase() === 'y') {
        const mp4Path = actualVideoPath.replace(/\.[^.]+$/, '.mp4');
        console.log('🔄 正在转换...');
        const { execSync } = require('child_process');
        try {
          execSync(`ffmpeg -i "${actualVideoPath}" "${mp4Path}"`, { stdio: 'inherit', timeout: 300000 });
          console.log(`✅ 转换完成: ${mp4Path}`);
          const { exec } = require('child_process');
          exec(`explorer /select,"${mp4Path}"`);
        } catch (convErr) {
          console.error(`❌ 转换失败: ${convErr.message}`);
          console.log('💡 可手动运行: ffmpeg -i "' + actualVideoPath + '" "' + mp4Path + '"');
        }
      }
    } else {
      console.log('💡 提示: 视频文件未保存到磁盘（浏览器可能提前关闭），无法转换');
      console.log('💡 如需转为 MP4: ffmpeg -i "' + actualVideoPath + '" "' + actualVideoPath.replace(/\.[^.]+$/, '.mp4') + '"');
    }

  } catch (err) {
    if (err.message && err.message.includes('Target page')) {
      console.error(`\n❌ 浏览器已关闭，录制中断`);
    } else {
      console.error(`\n❌ 录屏失败: ${err.message}`);
    }
    try { await page.screencast.stop(); } catch {}
  } finally {
    await browser.close();
  }
}

// ============ 主逻辑 ============

async function main() {
  console.log('\n' + '='.repeat(50));
  console.log('  Auto Testing v2.0 - 测试执行器');
  console.log('  支持: 多用例选择 | AI 失败诊断 | 多浏览器 | 录屏回放');
  console.log('='.repeat(50));

  // 启动时检查 AI 服务可用性
  await checkAIService();

  console.log('');
  console.log('  1. 执行测试用例');
  console.log('  2. 🎬 录制测试操作视频 (screencast)');
  console.log('  3. 退出');
  console.log('='.repeat(50));

  const choice = await prompt('请选择操作（1/2/3）：');

  if (choice === '2') {
    await recordScreencast();
    const again = await prompt('\n是否继续？(y/n，默认 y)：') || 'y';
    if (again.toLowerCase() === 'y') return main();
    return;
  }

  if (choice === '3') {
    console.log('正在退出...');
    return;
  }

  const baseDir = await prompt('请输入测试用例执行路径（留空则使用当前目录）：') || process.cwd();
  console.log(`使用路径: ${baseDir}`);

  checkAndCreateDirs(baseDir);

  // 创建日志文件
  const timestamp = Date.now();
  const logFilePath = path.join(baseDir, 'logs', `test_runner_${timestamp}.log`);
  fs.writeFileSync(logFilePath, '', 'utf-8');
  logToFile('测试执行器启动', logFilePath, 'INFO');

  const executionRunName = `run-${timestamp}`;
  logToFile(`会话运行目录: ${executionRunName}`, logFilePath, 'INFO');

  // 获取测试文件列表
  const testsDir = path.join(baseDir, 'tests');
  const testFiles = getTestFiles(testsDir);

  if (testFiles.length === 0) {
    logToFile('错误: tests 目录为空，请放入测试用例或用录制器生成。', logFilePath, 'ERROR');
    return;
  }

  // 交互式配置
  const isHeaded = (await prompt('是否带界面测试？(y/n，默认 y)：') || 'y').toLowerCase() === 'y';
  const browser = await prompt('指定浏览器 [chromium/firefox/webkit，默认 chromium]：') || 'chromium';
  const enableAI = (await prompt('失败时使用 AI 诊断？(y/n，默认 y)：') || 'y').toLowerCase() === 'y';

  console.log('\n可用的测试用例:');
  testFiles.forEach(f => console.log(`  ${f.id}. ${f.name}`));
  const selectedTests = await prompt('请输入要执行的编号（逗号分隔，留空则执行全部）：');

  // ============ 分批执行逻辑 ============
  const MAX_BATCH = 5;
  let filesToRun;

  if (selectedTests) {
    const ids = selectedTests.split(',').map(id => parseInt(id.trim()));
    filesToRun = ids.map(id => testFiles.find(f => f.id === id)?.name).filter(Boolean);
  } else {
    filesToRun = testFiles.map(f => f.name);
  }

  if (filesToRun.length > MAX_BATCH) {
    const runAll = (await prompt(`\n⚠️ 用例数量超过 ${MAX_BATCH} 个，是否运行全部用例？（y/n，默认 y）：`) || 'y').toLowerCase();
    if (runAll !== 'y') {
      filesToRun = filesToRun.slice(0, MAX_BATCH);
      console.log(`将仅执行前 ${MAX_BATCH} 个用例`);
    }
  }

  // 将测试文件分批，每批最多 MAX_BATCH 个
  const batches = [];
  for (let i = 0; i < filesToRun.length; i += MAX_BATCH) {
    batches.push(filesToRun.slice(i, i + MAX_BATCH));
  }

  logToFile(`共 ${filesToRun.length} 个测试文件，${batches.length} 批`, logFilePath, 'INFO');

  // 清理旧 blob 报告目录，确保批次合并从干净状态开始
  const blobDir = path.join(baseDir, 'blob-reports');
  if (fs.existsSync(blobDir)) {
    fs.rmSync(blobDir, { recursive: true, force: true });
  }
  fs.mkdirSync(blobDir, { recursive: true });

  // ═══════════════════════════════════════════════════════
  // 阶段一：顺序执行所有批次
  // ═══════════════════════════════════════════════════════
  let code = 0;
  let testOutput = '';
  for (let i = 0; i < batches.length; i++) {
    const batch = batches[i];
    const batchInfo = batches.length > 1 ? { current: i + 1, total: batches.length } : null;
    if (batchInfo) {
      console.log(`\n📦 执行第 ${batchInfo.current}/${batchInfo.total} 批（共 ${batch.length} 个用例）`);
    }
    const result = await runTestBatch(batch, baseDir, browser, isHeaded, logFilePath, batchInfo, executionRunName, i);
    if (result.code !== 0) code = result.code;
    testOutput += result.testOutput;
  }

  if (batches.length > 1) {
    console.log(`\n🎯 所有批次执行完成（共 ${filesToRun.length} 个用例）`);
  }

  // ═══════════════════════════════════════════════════════
  // 合并所有 blob 报告为一个统一的 Playwright HTML 报告
  // ═══════════════════════════════════════════════════════
  if (fs.existsSync(blobDir)) {
    // 查找所有批次子目录（新格式：blob-reports/batch-*/）
    let batchDirs = fs.readdirSync(blobDir)
      .filter(name => name.startsWith('batch-') && fs.statSync(path.join(blobDir, name)).isDirectory())
      .map(name => path.join(blobDir, name));
    // 兼容旧格式：直接在 blob-reports 中的 .zip 文件
    const blobZips = fs.readdirSync(blobDir).filter(f => f.endsWith('.zip'));
    if (blobZips.length > 0 && batchDirs.length === 0) {
      // 旧格式：zip 文件直接在 blob-reports 根目录
      batchDirs = [blobDir];
    }
    if (batchDirs.length > 0) {
      console.log(`\n📊 合并 ${batchDirs.length} 个批次 blob 报告`);
      try {
        // 清理旧的 playwright-report，避免残留数据干扰
        const pwCleanDir = path.join(baseDir, 'playwright-report');
        if (fs.existsSync(pwCleanDir)) {
          fs.rmSync(pwCleanDir, { recursive: true, force: true });
        }

        // merge-reports 只接受单个目录参数，将各批次 blob zip 收集到临时目录
        const mergeDir = path.join(blobDir, '_merge_all');
        if (fs.existsSync(mergeDir)) {
          fs.rmSync(mergeDir, { recursive: true, force: true });
        }
        fs.mkdirSync(mergeDir, { recursive: true });

        let totalBlobs = 0;
        for (const batchDir of batchDirs) {
          const zips = fs.readdirSync(batchDir).filter(f => f.endsWith('.zip'));
          for (const zip of zips) {
            fs.copyFileSync(path.join(batchDir, zip), path.join(mergeDir, `batch-${totalBlobs}.zip`));
            totalBlobs++;
          }
        }

        if (totalBlobs > 0) {
          // 使用 execSync 而非 spawnSync：npx 是 .cmd 文件，spawnSync 在 Windows 上 PATH 不可见会报 ENOENT
          // execSync 走 cmd.exe，PATH 正确，且 merge-reports 立即退出不阻塞主流程
          execSync(`npx playwright merge-reports --reporter html "${mergeDir}"`, {
            cwd: baseDir,
            stdio: 'inherit',
            env: { ...process.env, PLAYWRIGHT_HTML_OPEN: 'never' }
          });
          logToFile(`Playwright 原生报告已合并（${totalBlobs} 个 blob，${batchDirs.length} 个批次）`, logFilePath, 'INFO');
        } else {
          logToFile('未找到可合并的 blob zip 文件', logFilePath, 'WARN');
        }

        // 清理临时目录
        if (fs.existsSync(mergeDir)) {
          fs.rmSync(mergeDir, { recursive: true, force: true });
        }
      } catch (mergeErr) {
        logToFile(`合并 Playwright 报告失败: ${mergeErr.message}`, logFilePath, 'WARN');
      }
    }
  }

  // ═══════════════════════════════════════════════════════
  // 阶段二：执行后处理（报告生成、错误分析、AI修复、菜单）
  // ═══════════════════════════════════════════════════════
  // 直接写文件确认流程走到这里（绕过可能被 execSync 污染的控制台）
  try { fs.writeFileSync(path.join(baseDir, 'logs', '_flow_debug.log'), `[${new Date().toISOString()}] 进入后处理\n`, { flag: 'a' }); } catch{}
  await handlePostExecution(code, testOutput, baseDir, logFilePath, enableAI, browser, isHeaded, executionRunName);
  try { fs.writeFileSync(path.join(baseDir, 'logs', '_flow_debug.log'), `[${new Date().toISOString()}] 后处理完成\n`, { flag: 'a' }); } catch{}
}

// ============ 执行后处理 ============

/**
 * 测试执行完成后的统一处理：报告生成 → AI诊断 → 元素排查 → 报告菜单
 */
async function handlePostExecution(code, testOutput, baseDir, logFilePath, enableAI, browser, isHeaded, sessionRunName) {
  // 不需要的参数
  void browser;
  void isHeaded;
  // 文件调试日志
  try { fs.writeFileSync(path.join(baseDir, 'logs', '_flow_debug.log'), `[${new Date().toISOString()}] handlePostExecution 已进入\n`, { flag: 'a' }); } catch{}
    try {
      const playbackReportsDir = path.join(baseDir, 'playback-reports');
      const pwReportDir = path.join(baseDir, 'playwright-report');
      if (fs.existsSync(playbackReportsDir)) {
        // 使用统一次运行目录（所有批次共享）
        const targetRun = sessionRunName && fs.existsSync(path.join(playbackReportsDir, sessionRunName))
          ? sessionRunName
          : (() => {
              const runs = fs.readdirSync(playbackReportsDir)
                .filter(d => d.startsWith('run-') && fs.statSync(path.join(playbackReportsDir, d)).isDirectory())
                .sort()
                .reverse();
              return runs.length > 0 ? runs[0] : null;
            })();
        if (targetRun) {
          const latestRun = path.join(playbackReportsDir, targetRun);
          const reportFile = generateReport(latestRun, pwReportDir);
          if (reportFile) {
            logToFile(`自定义报告已生成: ${reportFile}`, logFilePath, 'INFO');
          }
        }
      }
    } catch (reportErr) {
      logToFile(`自定义报告生成失败: ${reportErr.message}`, logFilePath, 'WARN');
    }

    if (code === 0) {
      logToFile('测试执行成功。', logFilePath, 'INFO');
    } else {
      logToFile(`测试执行失败，退出码: ${code}`, logFilePath, 'ERROR');

     // ============ 提取所有失败信息 ============
      let failureInfos = [];
      try {
        const playbackReportsDir = path.join(baseDir, 'playback-reports');
        if (fs.existsSync(playbackReportsDir)) {
          const targetRun = sessionRunName && fs.existsSync(path.join(playbackReportsDir, sessionRunName))
            ? sessionRunName
            : (() => {
                const runs = fs.readdirSync(playbackReportsDir)
                  .filter(d => d.startsWith('run-') && fs.statSync(path.join(playbackReportsDir, d)).isDirectory())
                  .sort().reverse();
                return runs.length > 0 ? runs[0] : null;
              })();
          if (targetRun) {
            const summaryPath = path.join(playbackReportsDir, targetRun, 'summary.json');
            if (fs.existsSync(summaryPath)) {
              const summary = JSON.parse(fs.readFileSync(summaryPath, 'utf-8'));
              const failedTests = summary.tests.filter(t => t.status === 'failed');
              for (const failedTest of failedTests) {
                failureInfos.push({
                  testName: failedTest.title,
                  errorMessage: (failedTest.error || '').replace(/\x1b\[[0-9;]*m/g, ''),
                  errorLocation: `${failedTest.file}:${failedTest.line || ''}`,
                  specFile: failedTest.file,
                  screenshotPath: failedTest.attachments?.find(a => a.name === 'screenshot')?.path,
                  errorContextPath: failedTest.attachments?.find(a => a.name === 'error-context')?.path,
                });
              }
              if (failureInfos.length > 0) {
                logToFile(`从 summary.json 提取到 ${failureInfos.length} 个失败用例`, logFilePath, 'INFO');
              }
            }
          }
        }
      } catch (e) {
        logToFile(`读取 summary.json 失败: ${e.message}`, logFilePath, 'WARN');
      }

      // summary.json 不可用时，尝试从终端输出正则提取
      if (failureInfos.length === 0) {
        const failureMatch = testOutput.match(/(?:FAIL|✖|×|✘)\s*\d+\s*\[.+?\]\s*›\s*(.+?)\n[\s\S]*?(?:Error|错误)[：:]\s*([^\n]+)/);
        if (failureMatch) {
          failureInfos.push({
            testName: failureMatch[1]?.trim(),
            errorMessage: failureMatch[2]?.trim(),
          });
          logToFile('从终端输出正则提取失败信息成功', logFilePath, 'INFO');
        }
      }

      // ============ AI 诊断（遍历所有失败用例）============
      if (enableAI && failureInfos.length > 0) {
        for (let fi = 0; fi < failureInfos.length; fi++) {
          const failureInfo = failureInfos[fi];
          console.log(`\n📋 [${fi + 1}/${failureInfos.length}] 正在分析失败用例: ${failureInfo.testName}`);
          logToFile(`开始分析失败用例 ${fi + 1}/${failureInfos.length}: ${failureInfo.testName}`, logFilePath, 'INFO');

          if (failureInfo.errorContextPath && fs.existsSync(failureInfo.errorContextPath)) {
            try {
              failureInfo.errorContext = fs.readFileSync(failureInfo.errorContextPath, 'utf-8');
            } catch {}
          }
          await analyzeFailure(failureInfo, logFilePath);

          const repairChoice = (await prompt(`\n是否使用 AI 自动修复 "${failureInfo.testName}"？(y/n，默认 n)：`) || 'n').toLowerCase();
          if (repairChoice === 'y' && failureInfo && failureInfo.errorMessage) {
            const specFile = failureInfo.specFile
              ? failureInfo.specFile
              : (failureInfo.errorLocation
                ? failureInfo.errorLocation.replace(/:\d+$/, '')
                : null);
            if (specFile && fs.existsSync(specFile)) {
              if (failureInfo.errorContext && !failureInfo.domSnippet) {
                failureInfo.domSnippet = failureInfo.errorContext;
              }
              logToFile('开始 AI 修复: ' + specFile, logFilePath, 'INFO');
              await autoRepairScript(specFile, failureInfo, logFilePath, baseDir);
            } else {
              console.log(`\n⚠️  无法找到测试文件: ${specFile || '路径为空'}`);
              console.log('💡 请检查测试文件是否存在，或手动修复');
              logToFile('无法确定测试文件路径，跳过自动修复', logFilePath, 'WARN');
            }
          }
        }
      } else if (enableAI && failureInfos.length === 0) {
        logToFile('未能自动提取失败详情，请查看测试报告。', logFilePath, 'WARN');
      }

      // 使用第一个失败信息供元素排查菜单使用
      const failureInfo = failureInfos.length > 0 ? failureInfos[0] : null;

      // 元素排查菜单（定位器验证/选取/元素库）- 可循环操作
      const authFile = path.join(baseDir, 'auth.json');
      const picker = new LocatorPicker();

      // 从 errorInfo 中提取失败定位器表达式
      let failedLocator = null;
      if (failureInfo && failureInfo.errorMessage) {
        // Playwright 错误消息格式: "locator.click: Timeout ... waiting for getByTitle('xxx')"
        // 或: "strict mode violation: getByText('xxx') resolved to..."
        const locMatch = failureInfo.errorMessage.match(/(getBy\w+\([^)]+\))/);
        if (locMatch) {
          failedLocator = locMatch[1];
        }
      }

      // 若错误消息中未提取到，尝试从 spec 文件的失败行提取
      if (!failedLocator && failureInfo && failureInfo.errorLocation) {
        try {
          const colonIdx = failureInfo.errorLocation.lastIndexOf(':');
          const specPath = failureInfo.errorLocation.substring(0, colonIdx);
          const lineNum = parseInt(failureInfo.errorLocation.substring(colonIdx + 1), 10);
          const specFileForExtract = failureInfo.specFile || specPath;
          if (specFileForExtract && lineNum && fs.existsSync(specFileForExtract)) {
            const specLines = fs.readFileSync(specFileForExtract, 'utf-8').split('\n');
            const failedLine = specLines[lineNum - 1];
            if (failedLine) {
              const lineMatch = failedLine.match(/((?:getBy\w+|locator)\([^)]+\))/);
              if (lineMatch) failedLocator = lineMatch[1];
            }
          }
        } catch (e) { /* 忽略 spec 解析错误 */ }
      }

      let exitElementMenu = false;
      while (!exitElementMenu) {
        const specFile = failureInfo ? failureInfo.specFile : null;

        console.log('\n' + '='.repeat(50));
        console.log('  元素排查工具');
        console.log('='.repeat(50));
        if (failedLocator) {
          console.log(`  失败定位器: ${failedLocator}`);
        }
        console.log('  1. 回放到元素位置验证（自动登录+导航到失败位置，确认元素状态）');
        console.log('  2. 交互式选取新定位器（备份→导航→选取→更新→验证→入库，完整修复流水线）');
        console.log('  3. 查看元素库（查看已保存元素，自动匹配修复建议）');
        console.log('  4. 退出元素排查，查看报告');
        const pickChoice = await prompt('请选择（1/2/3/4，默认 4）：') || '4';

        // ============ 选项 1：重新执行测试验证失败 ============
        if (pickChoice === '1') {
          try {
            // 确定要执行的测试文件
            let targetSpec = (specFile && fs.existsSync(specFile)) ? specFile : null;
            if (!targetSpec) {
              const testsDir = path.join(baseDir, 'tests');
              const testFiles = fs.readdirSync(testsDir).filter(f => f.endsWith('.spec.ts') || f.endsWith('.spec.js'));
              if (testFiles.length === 1) {
                targetSpec = path.join(testsDir, testFiles[0]);
              } else if (testFiles.length > 1) {
                console.log('\n可用的测试文件:');
                testFiles.forEach((f, i) => console.log(`  ${i + 1}. ${f}`));
                const idx = parseInt(await prompt('请选择要验证的测试文件编号（默认 1）：') || '1') - 1;
                if (idx >= 0 && idx < testFiles.length) targetSpec = path.join(testsDir, testFiles[idx]);
              }
            }

            if (!targetSpec || !fs.existsSync(targetSpec)) {
              console.log('  ⚠️  未找到可执行的测试文件，请确认 tests 目录中有 .spec 文件');
              continue;
            }

            const testFileName = path.basename(targetSpec);
            console.log(`\n🔄  正在重新执行测试: ${testFileName}`);
            console.log('  （验证失败问题是否仍然存在，完成后自动返回本菜单）');
            logToFile(`选项1: 重新执行测试验证: ${testFileName}`, logFilePath, 'INFO');

            const tempConfig = createTempConfig(baseDir, [testFileName]);
            const shellCmd = process.env.comspec || 'cmd.exe';
            const child = spawn(shellCmd, ['/c', 'npx', 'playwright', 'test', '--config', path.basename(tempConfig), '--headed', '--project=chromium'], { cwd: baseDir });

            let verifyOutput = '';
            child.stdout.on('data', d => {
              const t = typeof d === 'string' ? d : d.toString('utf-8');
              if (filterNpmWarnings(t)) {
                const clean = stripAnsiCodes(t);
                verifyOutput += clean;
                process.stdout.write(t);
              }
            });
            child.stderr.on('data', d => {
              const t = typeof d === 'string' ? d : d.toString('utf-8');
              if (filterNpmWarnings(t)) {
                const clean = stripAnsiCodes(t);
                verifyOutput += clean;
                process.stderr.write(t);
              }
            });

            const exitCode = await new Promise(resolve => child.on('close', resolve));
            try { fs.unlinkSync(tempConfig); } catch {}

            if (exitCode === 0) {
              console.log('\n✅  重新执行通过！失败问题已不存在或已自行恢复');
            } else {
              console.log('\n❌  重新执行后失败仍存在');
              // 尝试提取新的错误信息
              const newErrorMatch = verifyOutput.match(/(?:Error|错误)[：:]\s*([^\n]+)/);
              if (newErrorMatch) {
                console.log(`  错误: ${newErrorMatch[1]}`);
              }
              if (failedLocator) {
                console.log('💡  建议：使用选项 2 交互式选取新定位器进行修复');
              }
            }
          } catch (pickerErr) {
            logToFile('选项1 重新执行异常: ' + pickerErr.message, logFilePath, 'ERROR');
            console.error(`\n❌  执行异常: ${pickerErr.message}`);
          }

        // ============ 选项 2：完整修复流水线 ============
        } else if (pickChoice === '2') {
          // 将 backupPath/origContent 定义在 try 外部，catch 块也能访问
          let backupPath = null;
          let origContent = null;

          try {
            console.log('\n' + '═'.repeat(50));
            console.log('  交互式选取新定位器 — 修复流水线');
            console.log('═'.repeat(50));
            console.log('  将按以下步骤执行：');
            console.log('    ① 备份当前测试脚本');
            console.log('    ② 执行用例到失败元素位置（自动登录+导航）');
            console.log('    ③ 打开交互式选取工具，请点击正确元素');
            console.log('    ④ 自动更新脚本中的失败定位器');
            console.log('    ⑤ 重新执行测试验证修复');
            console.log('    ⑥ 记录修复信息到元素库（供后续相同问题自动匹配）');
            console.log('═'.repeat(50));

            const confirmRepair = (await prompt('\n是否启动修复流水线？(y/n，默认 y)：') || 'y').toLowerCase();
            if (confirmRepair !== 'y') {
              console.log('  已取消');
              continue;
            }

            // ① 备份脚本
            if (!specFile || !fs.existsSync(specFile)) {
              console.log('  ❌ 无法找到测试用例文件，请确认失败信息已正确提取');
              continue;
            }
            backupPath = specFile.replace(/\.spec\.(ts|js)$/, `.backup-${Date.now()}.spec.$1`);
            origContent = fs.readFileSync(specFile, 'utf-8');
            fs.writeFileSync(backupPath, origContent, 'utf-8');
            console.log(`  📦 已备份: ${path.basename(backupPath)}`);
            logToFile(`选项2: 备份脚本 → ${backupPath}`, logFilePath, 'INFO');

            // ②+③ 导航到元素位置 + 交互式选取
            console.log('  🚀 正在执行用例到错误元素位置...');
            const pickedResult = await picker.pickWithContext(specFile, failedLocator, {
              authFile: fs.existsSync(authFile) ? authFile : null,
            });

            if (!pickedResult) {
              console.log('  ❌ 未选取到有效定位器，已保留原始脚本');
              continue;
            }

            const newLocator = pickedResult.normalized;
            console.log(`\n  🎯 新定位器: ${newLocator}`);

            // ④ 更新脚本
            console.log('\n  📝 正在更新脚本...');
            const updateOk = await picker.replaceLocatorInSpec(specFile, failedLocator, newLocator);
            if (!updateOk) {
              console.log('  ⚠️  更新失败，脚本未变更');
              continue;
            }

            // ⑤ 验证修复
            const verifyResult = (await prompt('\n是否重新执行测试验证修复？(y/n，默认 y)：') || 'y').toLowerCase();
            if (verifyResult === 'y') {
              console.log('\n🔄  正在重新执行测试验证...');
              logToFile(`选项2: 验证修复 - 重新执行测试`, logFilePath, 'INFO');

              const testFileName = path.basename(specFile);
              const tempConfig = createTempConfig(baseDir, [testFileName]);
              const shellCmd = process.env.comspec || 'cmd.exe';
              const child = spawn(shellCmd, ['/c', 'npx', 'playwright', 'test', '--config', path.basename(tempConfig), '--headed', '--project=chromium'], { cwd: baseDir });

              let verifyOutput = '';
              child.stdout.on('data', d => {
                const t = typeof d === 'string' ? d : d.toString('utf-8');
                if (filterNpmWarnings(t)) verifyOutput += stripAnsiCodes(t);
              });
              child.stderr.on('data', d => {
                const t = typeof d === 'string' ? d : d.toString('utf-8');
                if (filterNpmWarnings(t)) verifyOutput += stripAnsiCodes(t);
              });

              const exitCode = await new Promise(resolve => child.on('close', resolve));
              try { fs.unlinkSync(tempConfig); } catch {}

              if (exitCode === 0) {
                console.log('\n🎉  修复验证通过！测试已通过');
                logToFile(`选项2: 修复验证通过`, logFilePath, 'INFO');
              } else {
                console.log('\n❌  修复后测试仍未通过');
                logToFile(`选项2: 修复验证失败`, logFilePath, 'WARN');
                // 恢复备份
                fs.writeFileSync(specFile, origContent, 'utf-8');
                console.log('  📦 已恢复原始脚本');
              }
            }

            // ⑥ 记录到元素库（从 spec 提取 base URL 作为页面标识）
            const libraryName = `${newLocator.includes('getByTitle') ? 'title' : newLocator.includes('getByRole') ? 'role' : 'locator'}_repair-${Date.now()}`;
            const baseUrlMatch = origContent.match(/page\.goto\(\s*['"]([^'"]+)['"]/);
            const libPageUrl = baseUrlMatch ? baseUrlMatch[1] : `file:///${specFile.replace(/\\/g, '/')}`;
            picker.saveToLibrary(libPageUrl, [{
              name: libraryName,
              locator: newLocator,
              type: pickedResult.type,
              priority: pickedResult.priority,
            }]);
            console.log('  📚 修复记录已保存到元素库');

          } catch (pickerErr) {
            logToFile('选项2 修复流水线异常: ' + pickerErr.message, logFilePath, 'ERROR');
            console.error(`\n❌  修复流水线异常: ${pickerErr.message}`);
            // 尝试恢复备份
            if (specFile && fs.existsSync(backupPath)) {
              fs.copyFileSync(backupPath, specFile);
              console.log('  📦 已自动恢复原始脚本');
            }
          }

        // ============ 选项 3：查看元素库 + 智能匹配 ============
        } else if (pickChoice === '3') {
          try {
            const library = picker.loadLibrary();

            // 智能匹配：检查元素库中是否有与当前失败定位器匹配的修复记录
            if (failedLocator) {
              const matches = picker.searchLibraryForMatch(failedLocator);
              if (matches.length > 0) {
                console.log('\n🔍  发现元素库中存有匹配的修复记录！');
                for (const m of matches) {
                  console.log(`  - [${m.matchType}] ${m.name}: ${m.locator}`);
                  console.log(`    页面: ${m.pageUrl}`);
                }

                if (matches.some(m => m.matchType === '精确匹配' || m.matchType === '文本匹配')) {
                  const applyFix = (await prompt('\n是否应用元素库中的定位器修复脚本？(y/n，默认 n)：') || 'n').toLowerCase();
                  if (applyFix === 'y' && specFile && fs.existsSync(specFile)) {
                    const bestMatch = matches[0];
                    const backupLibPath = specFile.replace(/\.spec\.(ts|js)$/, `.lib-backup-${Date.now()}.spec.$1`);
                    const origContentLib = fs.readFileSync(specFile, 'utf-8');
                    fs.writeFileSync(backupLibPath, origContentLib, 'utf-8');
                    console.log(`  📦 已备份: ${path.basename(backupLibPath)}`);

                    const replaced = await picker.replaceLocatorInSpec(specFile, failedLocator, bestMatch.locator);
                    if (replaced) {
                      console.log('✅  元素库修复已应用！');
                      logToFile(`选项3: 应用元素库修复: ${failedLocator} → ${bestMatch.locator}`, logFilePath, 'INFO');

                      const verifyRepair = (await prompt('\n是否立即验证？(y/n，默认 y)：') || 'y').toLowerCase();
                      if (verifyRepair === 'y') {
                        const testFileName = path.basename(specFile);
                        const tempConfig = createTempConfig(baseDir, [testFileName]);
                        const shellCmd = process.env.comspec || 'cmd.exe';
                        const child = spawn(shellCmd, ['/c', 'npx', 'playwright', 'test', '--config', path.basename(tempConfig), '--headed', '--project=chromium'], { cwd: baseDir });
                        const exitCode = await new Promise(resolve => child.on('close', resolve));
                        try { fs.unlinkSync(tempConfig); } catch {}
                        if (exitCode === 0) {
                          console.log('\n🎉  元素库修复验证通过！');
                        } else {
                          console.log('\n⚠️  元素库修复后仍有问题，已恢复原始脚本');
                          fs.writeFileSync(specFile, origContentLib, 'utf-8');
                        }
                      }
                    }
                  }
                }
                continue; // 显示完匹配后直接回到菜单
              }
            }

            // 无匹配时：常规查看元素库
            if (library.pages.length === 0) {
              console.log('\n📚  元素库为空，尚无保存的元素');
              console.log('💡  通过选项 2 修复定位器后，修复记录会自动保存到元素库');
            } else {
              console.log('\n📚  元素库内容:');
              let totalElements = 0;
              for (const pageGroup of library.pages) {
                console.log(`\n  📄 ${pageGroup.url}`);
                for (const elem of pageGroup.elements) {
                  totalElements++;
                  const lastV = elem.lastVerifiedAt
                    ? new Date(elem.lastVerifiedAt).toLocaleDateString()
                    : '未验证';
                  console.log(`    - ${elem.name}: ${elem.locator} (${lastV})`);
                }
              }
              console.log(`\n  共 ${totalElements} 个元素`);
            }
          } catch (pickerErr) {
            console.error(`\n❌  元素库操作失败: ${pickerErr.message}`);
          }

        } else {
          // 选项 4 或无效输入：退出元素排查
          exitElementMenu = true;
        }
      }
    }

   // 打开报告
    openReport(baseDir);
    logToFile('测试执行完成。', logFilePath, 'INFO');

    // 文件调试日志
    try { fs.writeFileSync(path.join(baseDir, 'logs', '_flow_debug.log'), `[${new Date().toISOString()}] 即将显示报告菜单\n`, { flag: 'a' }); } catch{}
    // ============ 报告查看菜单 ============
    console.log('\n' + '='.repeat(50));
    console.log('  测试执行完成，请选择后续操作：');
    console.log('  1. 查看 Playwright 原生报告（截图/视频/Trace）');
    console.log('  2. 生成多次回放对比报告');
    console.log('  3. 返回主菜单（重新执行测试）');
    console.log('  4. 弹出综合报告（步骤级明细 + 截图）');
    console.log('='.repeat(50));
    const postChoice = await prompt('请选择（1/2/3/4，默认 4）：') || '4';

    if (postChoice === '1') {
      // 查看 Playwright 原生报告
      openReport(baseDir);
    } else if (postChoice === '2') {
      // 生成对比报告 — 先选脚本，再对比其多轮结果
      const playbackReportsDir = path.join(baseDir, 'playback-reports');
      if (fs.existsSync(playbackReportsDir)) {
        const runDirs = fs.readdirSync(playbackReportsDir)
          .filter(d => d.startsWith('run-') && fs.statSync(path.join(playbackReportsDir, d)).isDirectory())
          .sort();

        if (runDirs.length < 2) {
          console.log(`\n⚠️ 需要至少 2 次回放记录才能生成对比报告（当前 ${runDirs.length} 条）`);
        } else {
          // 1. 扫描所有运行记录，提取每个脚本的出现次数
          const scriptMap = new Map(); // basename → { fullPath, runs: [{dir, name}] }
          for (const d of runDirs) {
            const fullDir = path.join(playbackReportsDir, d);
            try {
              const summaryPath = path.join(fullDir, 'summary.json');
              if (fs.existsSync(summaryPath)) {
                const summary = JSON.parse(fs.readFileSync(summaryPath, 'utf-8'));
                if (summary.tests) {
                  const seen = new Set();
                  for (const t of summary.tests) {
                    const base = path.basename(t.file);
                    if (!seen.has(base)) {
                      seen.add(base);
                      if (!scriptMap.has(base)) {
                        scriptMap.set(base, { fullPath: t.file, runs: [] });
                      }
                      scriptMap.get(base).runs.push({ dir: fullDir, name: d });
                    }
                  }
                }
              }
            } catch {}
          }

          // 2. 筛选至少出现在 2 次运行中的脚本
          const candidates = [...scriptMap.entries()]
            .filter(([, v]) => v.runs.length >= 2)
            .sort(([a], [b]) => a.localeCompare(b));

          if (candidates.length === 0) {
            console.log('\n⚠️ 没有找到在多轮回放中都出现过的脚本（每个脚本仅出现 1 次），无法对比');
          } else {
            // 3. 展示让用户选择
            console.log('\n可对比的脚本（已出现在 ≥2 次回放中）:');
            candidates.forEach(([name, info], i) => {
              console.log(`  ${i + 1}. ${name}（${info.runs.length} 次回放）`);
              info.runs.forEach(r => console.log(`       ${path.basename(r.dir)}`));
            });
            console.log('');
            const choiceStr = (await prompt('请选择要对比的脚本编号（输入 0 取消）: ') || '0').trim();
            const choice = parseInt(choiceStr, 10);
            if (!isNaN(choice) && choice >= 1 && choice <= candidates.length) {
              const [selectedFile, selectedInfo] = candidates[choice - 1];
              const runs = selectedInfo.runs.map(r => ({
                runDir: r.dir,
                name: r.name,
              }));
              console.log(`\n📊 正在生成对比报告：${selectedFile}（${runs.length} 次回放）`);
              const reportFile = generateCompareReport(runs, playbackReportsDir, selectedFile, selectedFile);
              if (reportFile) {
                logToFile(`对比报告已生成: ${reportFile}`, logFilePath, 'INFO');
                console.log(`\n📊 对比报告: ${reportFile}`);
                exec(`start "" "${reportFile}"`);
              }
            } else {
              console.log('已取消');
            }
          }
        }
      }
    } else if (postChoice === '3') {
      console.log('\n返回主菜单...');
      return main();
    } else {
      // 查看综合报告（步骤级明细 + 截图）
      const playbackReportsDir = path.join(baseDir, 'playback-reports');
      if (fs.existsSync(playbackReportsDir)) {
        const targetRun = sessionRunName && fs.existsSync(path.join(playbackReportsDir, sessionRunName))
          ? sessionRunName
          : (() => {
              const runs = fs.readdirSync(playbackReportsDir)
                .filter(d => d.startsWith('run-') && fs.statSync(path.join(playbackReportsDir, d)).isDirectory())
                .sort()
                .reverse();
              return runs.length > 0 ? runs[0] : null;
            })();
        if (targetRun) {
          const reportFile = path.join(playbackReportsDir, targetRun, 'report.html');
          if (fs.existsSync(reportFile)) {
            console.log(`\n📊 综合报告: ${reportFile}`);
            exec(`start "" "${reportFile}"`);
          } else {
            console.log('\n⚠️ 未找到综合报告文件');
          }
        }
      }
    }

    // ═══════════════════════════════════════════════════════
    // 执行完后续操作后，询问是否继续
    // ═══════════════════════════════════════════════════════
    const again = (await prompt('\n是否继续执行测试？(y/n，默认 n)：') || 'n').toLowerCase();
    if (again === 'y') {
      return main();
    }
    console.log('感谢使用，再见！');
}

main().catch(err => {
  console.error(`错误: ${err.message}`);
  process.exit(1);
});
