/**
 * 录制器主模块
 * 封装 Playwright codegen 录制功能，集成AI 验证码识别和认证状态管理
 */
require('dotenv').config();

const { exec, spawn, fork } = require('child_process');
const fs = require('fs');
const path = require('path');
const readline = require('readline');
const CaptchaRecognizer = require('./captcha');
const TestGeneratorAgent = require('../agents/test-generator');
const LocatorPicker = require('../utils/locator-picker');
const FileImporter = require('../utils/file-importer');
const Logger = require('../utils/logger');

// 全局日志实例
const logger = new Logger({ moduleName: 'recorder' });

// 默认目录路径
let baseDir = process.cwd();
let testsDir = path.join(baseDir, 'tests');

// 验证码定位器配置（可按需扩展）
const captchaLocators = [
  { input: { name: '验证码' }, image: { selector: '.yzm' } },
  { input: { name: '请输入验证码' }, image: { selector: '#canvas' } },
];

// ============ 工具函数 ============

function ensureDirectories() {
  [testsDir].forEach(dir => {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  });
}

function prompt(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise(resolve => {
    rl.question(question, answer => { rl.close(); resolve(answer.trim()); });
  });
}

// ============ 录制功能 ============

async function recordScript() {
  const scriptName = await prompt('请输入脚本名称（例如: test_login）：');
  if (!scriptName) { logger.info('脚本名称不能为空'); return; }

  const testUrl = await prompt('请输入测试环境地址（留空则手动填写）：');
  const scriptPath = path.join(testsDir, `${scriptName}.spec.ts`);

  // 录制参数
  const useAuth = (await prompt('是否保存认证状态以便复用？(y/n，默认n)') || 'n').toLowerCase() === 'y';
  const viewport = await prompt('视口尺寸（默认1920,1080）：') || '1920,1080';

  // 录制模式选择
  logger.info('');
  logger.info('请选择录制模式：');
  logger.info('  1. 标准录制 — 使用 Playwright codegen（默认，适合标准框架）');
  logger.info('  2. 财政一体化平台 录制 — 支持 gap-前缀 Ant Design Vue + EasyUI 遗留页面');
  const recMode = (await prompt('请选择（1/2，默认1）：') || '1');

  if (recMode === '2') {
    // ═══ 财政一体化平台智能录制（EasyUI + gap-antd 双引擎）═══
    await recordWithFrameworkWeb(testUrl, scriptPath, useAuth, viewport);
  } else {
    // ═══ 标准录制（Codegen）═══
    await recordWithCodegen(testUrl, scriptPath, useAuth, viewport);
  }
}

/**
 * 标准录制 — 使用 Playwright codegen
 */
async function recordWithCodegen(testUrl, scriptPath, useAuth, viewport) {
  const isHttps = testUrl && testUrl.startsWith('https://');
  let codegenProcess;

  if (isHttps) {
    logger.info('检测到 HTTPS 地址，使用 HTTPS 兼容模式录制');
    logger.info('=> 通过 child_process.spawn 拦截注入 --ignore-certificate-errors Chromium 标志');
    const patchPath = path.join(__dirname, 'patch-codegen-https.js');
    const playwrightCli = path.join(baseDir, 'node_modules', 'playwright', 'cli.js');
    const cliArgs = [
      'codegen',
      `--viewport-size=${viewport}`,
      '--target=playwright-test',
      '-o', scriptPath,
    ];
    if (useAuth) {
      cliArgs.push(`--save-storage=${path.join(baseDir, 'auth.json')}`);
    }
    cliArgs.push(testUrl || '');

    logger.info(`录制开始 ${testUrl || '请手动填写URL'}`);
    logger.info(`命令: node -r patch-codegen-https.js ${path.relative(baseDir, playwrightCli)} ${cliArgs.join(' ')}`);

    const child = fork(playwrightCli, cliArgs, {
      cwd: baseDir,
      execArgv: ['-r', patchPath],
      stdio: 'pipe',
    });

    child.stdout?.on('data', data => logger.info(data));
    child.stderr?.on('data', data => logger.info(data));
    child.on('close', (code) => {
      logger.info(code === 0 ? '浏览器已关闭，录制结束' : '录制进程意外终止');
    });

    codegenProcess = child;
  } else {
    let codegenCmd = `npx playwright codegen --viewport-size=${viewport} --target=playwright-test -o ${scriptPath}`;
    if (useAuth) {
      const authPath = path.join(baseDir, 'auth.json');
      codegenCmd += ` --save-storage=${authPath}`;
      logger.info(`录制完成后将保存认证状态到: ${authPath}`);
    }
    codegenCmd += ` ${testUrl || ''}`;

    logger.info(`录制开始 ${testUrl || '请手动填写URL'}`);
    logger.info(`命令: ${codegenCmd}`);

    const child = exec(codegenCmd, (error) => {
      if (error) logger.info(`录制失败: ${error.message}`);
      else logger.info(`测试脚本已保存 ${scriptPath}`);
    });

    child.stdout?.on('data', data => logger.info(data));
    child.stderr?.on('data', data => logger.info(data));
    child.on('close', async (code) => {
      logger.info(code === 0 ? '浏览器已关闭，录制结束' : '录制进程意外终止');
    });

    codegenProcess = child;
  }

  logger.info('请在浏览器中操作。按 Enter 键停止录制..');
  await prompt('');
  codegenProcess.kill();
  logger.info('录制已手动结束');

  await postProcessScript(scriptPath, { useAuth: useAuth });
}

/**
 * 智能录制 — 使用 SmartSelector（适合 EasyUI/antd 等框架）
 */
async function recordWithSmartRecorder(testUrl, scriptPath, useAuth, viewport) {
  const SmartRecorder = require('./smart-recorder');
  const recorder = new SmartRecorder({
    url: testUrl,
    outputPath: scriptPath,
    authFile: useAuth ? path.join(baseDir, 'auth.json') : null,
    viewport: viewport,
  });

  try {
    await recorder.start();
    logger.info('请在浏览器中操作。按 Enter 键停止录制..');
    await prompt('');
    await recorder.stop();
    logger.info('录制已手动结束');
  } catch (err) {
    logger.error('智能录制异常: ' + err.message);
  }
}

/**
 * framework-web 录制 — 适配 gap-前缀 Ant Design Vue + JSP/EasyUI
 * 针对财政一体化平台的双引擎架构（Vue 3 SPA + EasyUI 遗留页面）
 */
async function recordWithFrameworkWeb(testUrl, scriptPath, useAuth, viewport) {
  const SmartRecorder = require('./smart-recorder');
  const adapters = require('./recorder-adapters');
  const easyui = require('./easyui-locator');
  const routeHandler = require('./route-handler');
  const loginAdapter = require('./login-adapter');

  const recorder = new SmartRecorder({
    url: testUrl,
    outputPath: scriptPath,
    authFile: useAuth ? path.join(baseDir, 'auth.json') : null,
    viewport: viewport,
  });

  try {
    await recorder.start();

    // ─── HAR Tracing 录制（Playwright 1.60+）：同步捕获所有网络请求 ───
    // HAR 文件可回放时做 API 断言（状态码、响应体），比纯 UI 断言更稳定
    const harPath = scriptPath.replace('.spec.ts', '.har');
    if (recorder.context) {
      try {
        await recorder.context.tracing.startHar(harPath, {
          record: { content: 'attach', url: true, headers: true },
        });
        logger.info('HAR Tracing 已启动: ' + path.basename(harPath));
      } catch (harErr) {
        logger.warn('HAR Tracing 启动失败(非关键): ' + harErr.message);
      }
    }

    // 页面加载后进行框架诊断 + 登录检测
    if (recorder.page && !recorder.page.isClosed()) {
      try {
        const pageUrl = recorder.page.url();
        const isLogin = loginAdapter.isLoginPage(pageUrl);

        // EasyUI iframe 检测
        const easyuiIframes = await easyui.findEasyUIIframes(recorder.page);
        const hasEasyUI = easyuiIframes.some(f => f.isEasyUI);

        // Ant Design gap 诊断
        const diag = await adapters.diagnoseFrameworkWeb(recorder.page);

        logger.info('');
        logger.info('╔══  framework-web 诊断结果 ══╗');
        logger.info('  检测框架: ' + diag.framework);
        logger.info('  当前页面: ' + (isLogin ? '登录页' : '应用内页'));
        if (diag.isGapAntd) {
          logger.info('  表单字段: ' + (diag.formFieldCount || 0) + ' 个');
          logger.info('  树节点: ' + (diag.treeNodeCount || 0) + ' 个');
          logger.info('  工具栏按钮: ' + (diag.toolbarButtonCount || 0) + ' 个');
          logger.info('  表格列: ' + (diag.tableHeaders?.length || 0) + ' 个');
        }
        if (hasEasyUI) {
          logger.info('  EasyUI iframe: ' + easyuiIframes.filter(f => f.isEasyUI).length + ' 个');
        }
        if (diag.isEasyUI) {
          logger.info('  页面类型: EasyUI 传统页面');
        }
        logger.info('╚════════════════════════════╝');
        logger.info('');

        // 如果是登录页，询问是否自动生成登录脚本
        if (isLogin) {
          const genLogin = (await prompt('\n检测到登录页面，是否自动生成登录脚本？(y/n，默认y)') || 'y').toLowerCase() === 'y';
          if (genLogin) {
            const loginCtx = await loginAdapter.captureLoginContext(recorder.page);
            logger.info('检测到表单: ' +
              (loginCtx.hasRegion ? '区划 ' : '') +
              (loginCtx.hasYear ? '年度 ' : '') +
              (loginCtx.hasUsernameField ? '账号 ' : '') +
              (loginCtx.hasPasswordField ? '密码' : ''));

            const askRegion = loginCtx.hasRegion ? await prompt('请输入区划名称（留空跳过）：') : '';
            const askYear = loginCtx.hasYear ? await prompt('请输入年度（留空跳过）：') : '';
            const askUser = await prompt('请输入账号（留空跳过）：');
            const askPass = askUser ? await prompt('请输入密码（留空跳过）：') : '';

            const loginScript = loginAdapter.generateLoginScript({
              url: testUrl,
              region: askRegion,
              year: askYear,
              username: askUser,
              password: askPass,
              useAuthFile: useAuth,
            });

            // 将登录脚本保存为单独的 setup 文件
            const setupPath = scriptPath.replace('.spec.ts', '.setup.ts');
            fs.writeFileSync(setupPath, loginAdapter.generateLoginSetup({
              url: testUrl,
              region: askRegion,
              year: askYear,
              username: askUser,
              password: askPass,
              useAuthFile: true,
            }), 'utf-8');
            logger.info('登录 setup 脚本已保存: ' + setupPath);
          }
        }
      } catch (diagErr) {
        logger.info('框架诊断(非关键): ' + diagErr.message);
      }
    }

    logger.info('请在浏览器中操作。按 Enter 键停止录制..');
    await prompt('');

    // ─── 停止 HAR Tracing ───
    if (recorder.context) {
      try {
        await recorder.context.tracing.stopHar();
        logger.info('HAR 已保存: ' + harPath);
      } catch (harErr) {
        logger.warn('HAR Tracing 停止(非关键): ' + harErr.message);
      }
    }

    await recorder.stop();
    logger.info('录制已手动结束');

    // 后处理：应用 gap- 前缀脚本优化 + 路由增强
    if (fs.existsSync(scriptPath)) {
      let content = fs.readFileSync(scriptPath, 'utf-8');
      content = adapters.postProcessScript(content);
      content = routeHandler.enhanceNavigationScript(content);
      fs.writeFileSync(scriptPath, content, 'utf-8');
      logger.info('framework-web 脚本优化完成（gap 适配 + 路由增强）');
    }
  } catch (err) {
    logger.error('framework-web 录制异常: ' + err.message);
  }
}

// ============ 脚本后处理============

async function postProcessScript(scriptPath, options) {
  if (!fs.existsSync(scriptPath)) {
    logger.info('脚本文件不存在 ' + scriptPath);
    return;
  }

  let content = fs.readFileSync(scriptPath, 'utf-8');

  // 1. 添加 waitForURL（浏览器回放更稳定）
  content = addNavigationWaits(content);

  // 2. 添加认证状态复用（仅当用户本次选择了保存认证状态）
  if (options && options.useAuth && fs.existsSync(path.join(baseDir, 'auth.json'))) {
    content = addAuthReuse(content);
  }

  // 3. 询问是否去噪（移除录制中的冗余导航点击）
  var needDenoise = (await prompt('\n是否去噪（移除录制中的冗余穿梭点击）(y/n，默认y)') || 'y').toLowerCase() === 'y';
  if (needDenoise) {
    var before = content.length;
    content = denoiseScript(content);
    var removed = before - content.length;
    logger.info('去噪完成，移除了' + removed + ' 字符冗余操作');
  }

  // 4. 询问是否使用 AI 优化脚本
  var needAIEnhance = (await prompt('是否使用 AI 优化脚本（添加断言、注释等）？(y/n，默认n)') || 'n').toLowerCase() === 'y';
  if (needAIEnhance) {
    content = await aiEnhanceScript(content, scriptPath);
  }

  fs.writeFileSync(scriptPath, content, 'utf-8');
  logger.info('脚本后处理完成 ' + scriptPath);
}

function addNavigationWaits(content) {
  // 给每个goto 后面添加 waitForURL
  return content.replace(
    /(await page\.goto\('(.*?)'\);)/g,
    '$1\n  await page.waitForURL(\'$2\');'
  );
}

function addAuthReuse(content) {
  // 在 test 之前添加 test.use 复用认证状态
  if (!content.includes('storageState')) {
    var useBlock = '\n\ntest.use({ storageState: \'auth.json\' });\n';
    content = content.replace(/(test\('.*?', async)/, useBlock + '$1');
  }
  return content;
}

/**
 * 脚本去噪：移除 codegen 录制中的冗余穿梭点击
 * - ⚠️ 修复：不同标题/文本的导航点击是有效的页面跳转（如菜单树导航），绝不删除
 * - 只移除连续点击同一元素（相同标题/文本）造成的重复
 * - 保留登录、填写表单、提交等核心操作
 */
function denoiseScript(content) {
  var lines = content.split('\n');
  var clickLines = [];

  // 找出所有点击操作行
  for (var i = 0; i < lines.length; i++) {
    var trimmed = lines[i].trim();
    if (trimmed.indexOf('.click()') !== -1 &&
        trimmed.indexOf('//') === -1 &&
        (trimmed.indexOf('getByText') !== -1 || trimmed.indexOf('getByTitle') !== -1 || trimmed.indexOf('getByRole') !== -1)) {
      clickLines.push({ index: i, text: trimmed, line: lines[i] });
    }
  }

  // 标记冗余：只移除连续点击"相同文本/标题"的操作（如菜单展开收起导致的重复导航）
  // 不同标题的导航点击都是有效的页面跳转操作，绝不删除
  var toRemove = {};

  for (var j = 1; j < clickLines.length; j++) {
    var prev = clickLines[j - 1];
    var curr = clickLines[j];
    // 提取点击的文本内容（name/文本参数）进行比较
    var prevTarget = extractClickTarget(prev.text);
    var currTarget = extractClickTarget(curr.text);
    if (prevTarget && currTarget && prevTarget === currTarget) {
      toRemove[j - 1] = true; // 保留最后一次点击，移除前面的重复
    }
  }

  // 从后往前删除（保持索引不变）
  var removeKeys = Object.keys(toRemove).map(Number).sort(function(a, b) { return b - a; });
  for (var k = 0; k < removeKeys.length; k++) {
    var lineIdx = clickLines[removeKeys[k]].index;
    lines[lineIdx] = null; // 标记删除
  }

  // 合并空行（删除标记后清理多余空行）
  var result = [];
  var lastWasEmpty = false;
  for (var m = 0; m < lines.length; m++) {
    if (lines[m] === null) continue;
    var isEmpty = lines[m].trim() === '';
    if (isEmpty && lastWasEmpty) continue;
    result.push(lines[m]);
    lastWasEmpty = isEmpty;
  }

  return result.join('\n');
}

/**
 * 提取点击操作行的目标文本内容（name/文本参数）用于比较
 * 例如:
 *   getByText('人事管理').first() → '人事管理'
 *   getByTitle('人员信息管理') → '人员信息管理'
 *   getByRole('button', { name: '登录' }) → '登录'
 */
function extractClickTarget(clickText) {
  // 匹配 getByText/getByTitle('文本') 中的文本
  var textMatch = clickText.match(/getBy(Text|Title)\(['"](.+?)['"]\)/);
  if (textMatch) return textMatch[2];

  // 匹配 getByRole('type', { name: '文本' }) 中的文本
  var roleMatch = clickText.match(/getByRole\([^,]+,\s*\{\s*name:\s*['"](.+?)['"]\s*\}\)/);
  if (roleMatch) return roleMatch[1];

  // 匹配 locator('...') 中的文本
  var locatorMatch = clickText.match(/\.filter\(\{\s*hasText:\s*['"](.+?)['"]\s*\}\)/);
  if (locatorMatch) return locatorMatch[1];

  // 无法提取完整文本时，使用整行文本的哈希
  return clickText.replace(/[^a-zA-Z0-9\u4e00-\u9fa5]/g, '').substring(0, 20);
}

async function aiEnhanceScript(content, scriptPath) {
  try {
    // 使用专用 Ollama 客户端（跳过 ARIA 快照，直接优化，增加超时到 300 秒）
    const aiClient = new (require('../ollama/client'))({ timeout: 300000 });

    const systemPrompt = `你是一个 Playwright 测试脚本优化专家。

## 优化规则（严格遵守）
1. 禁止修改任何定位器（getByRole / getByText / locator 等保持原样）
2. 禁止修改测试数据（admin, 1 等输入值保持原样）
3. 禁止修改元素交互方式（click / fill / press 等保持原样）
4. 禁止添加任何虚构的定位器或页面元素
5. 允许添加：中文注释、expect 断言、waitForURL 等待、waitForTimeout
6. 可以在现有定位器之后补充断言，但不改变原有选择逻辑
7. 如果脚本中没有 test.use({ storageState })，可以添加 auth.json 复用

只输出优化后的完整 TypeScript 代码。`;

    const prompt = `优化以下测试脚本：

\`\`\`typescript
${content}
\`\`\`

请输出优化后的完整脚本。`;

    const result = await aiClient.generate(prompt, {
      system: systemPrompt,
      temperature: 0.2,
      maxTokens: 4096,
    });

    // 提取代码块
    var codeMatch = result.response.match(/\`\`\`(?:typescript|ts)?\s*([\s\S]*?)\`\`\`/);
    var optimized = codeMatch ? codeMatch[1].trim() : result.response.trim();
    return optimized;
  } catch (error) {
    logger.info(`AI 优化失败: ${error.message}`);
    return content;
  }
}

// ============ AI 生成测试脚本 ============

async function aiGenerateScript() {
  logger.info('\n' + '-'.repeat(40));
  logger.info('  AI 生成脚本');
  logger.info('  1. 手动输入需求描述');
  logger.info('  2. 导入结构化文件生成脚本');
  logger.info('     - Markdown (.md)');
  logger.info('     - Excel (.xlsx / .xls)');
  logger.info('     - XMind (.xmind)');
  logger.info('-'.repeat(40));

  const genMode = (await prompt('请选择（1/2，默认1）：') || '1');

  if (genMode === '2') {
    await generateFromFile();
    return;
  }

  // 手动描述方式
  const description = await prompt('请描述要测试的功能场景（例如: 测试登录功能，用户名admin，密码）：');
  if (!description) { logger.info('描述不能为空'); return; }

  await generateFromDescription(description);
}

async function generateFromDescription(description) {
  const testUrl = await prompt('测试环境 URL:（输入后 AI 会自动分析页面结构生成精准定位器）：');
  const useAuth = (await prompt('是否需要登录？(y/n，默认n)') || 'n').toLowerCase() === 'y';

  const outputType = (await prompt('输出类型: 1=测试脚本, 2=PO类代码(默认 1)') || '1');
  const isPO = outputType === '2';

  // 添加独立的脚本命名步骤，不依赖需求描述内容
  const defaultName = description.substring(0, 20).replace(/[^a-zA-Z0-9\u4e00-\u9fa5\-]/g, '_').replace(/_+$/, '');
  const scriptNameInput = await prompt('脚本命名（默认 ' + defaultName + '，留空使用默认）');
  const scriptName = scriptNameInput || defaultName;

  logger.info('正在调用 AI 生成测试脚本...');
  if (testUrl) {
    logger.info('AI 将分析页面 ARIA 结构（使用 page.ariaSnapshot()）');
  }

  const generator = new TestGeneratorAgent();

  // === 显示模板匹配结果 ===
  const matchedTemplate = await generator.suggestTemplate(description);
  if (matchedTemplate) {
    logger.info('📋 自动匹配 Prompt 模板: [' + matchedTemplate.category + '] ' + matchedTemplate.name + ' (匹配度: ' + matchedTemplate.matchScore + ')');
  } else {
    logger.info('📋 未匹配到特定模板，将使用默认生成模式');
  }

  try {
    const result = await generator.generate(description, {
      url: testUrl,
      auth: useAuth,
      outputType: isPO ? 'po' : 'test',
    });

    if (testUrl && result.snapshot) {
      logger.info('ARIA 快照已获取(' + result.snapshot.length + ' 字符)');
    }

    const savedPath = await generator.saveScript(result.script, scriptName, { outputType: isPO ? 'po' : 'test' });
    logger.info('AI 生成' + (isPO ? 'PO 类' : '测试脚本') + '已保存 ' + savedPath);

    // PO 模式下：自动生成配套的测试脚本（AI 根据 PO 类方法生成真实的测试步骤）
    if (isPO) {
      logger.info('正在生成配套测试脚本（AI 将根据 PO 类自动生成操作步骤）...');
      var poSource = result.script;
      var classNameMatch = poSource.match(/export\s+(default\s+)?class\s+(\w+)/);
      if (classNameMatch) {
        var className = classNameMatch[2];
        var poImportPath = './' + scriptName.replace(/[^a-zA-Z0-9_\-]/g, '_');
        // 构造 AI 提示：将 PO 源码 + 需求描述喂给 AI，生成 import PO 的测试脚本
        var correctImportPath = poImportPath + '.po';
        var companionSystemPrompt = '你是一个 Playwright 自动化测试专家。\n'
          + '你的任务是根据已有的 Page Object 类代码，编写测试脚本。\n'
          + '要求：\n'
          + '- import { test, expect } from \'@playwright/test\'\n'
          + '- import PO 类并使用其方法进行页面操作\n'
          + '- 根据「测试需求描述」推断出合理的操作步骤和断言\n'
          + '- 使用真实的测试数据（如 admin/1 等），禁止占位符\n'
          + '- 添加 clear() 前置清理步骤，确保数据一致性\n'
          + '- 只输出 TypeScript 代码，不要额外说明';
        var companionPrompt = '## Page Object 类代码\n```typescript\n'
          + poSource + '\n```\n'
          + '\n## 测试需求描述\n'
          + description + '\n'
          + '\n## 导入路径（必须严格遵守）\n'
          + "import { " + className + " } from '" + correctImportPath + "'\n"
          + '\n请生成完整的测试脚本，导入该 PO 类并编写测试代码。';
        try {
          var companionResult = await generator.ollama.generate(companionPrompt, {
            system: companionSystemPrompt,
            temperature: 0.2,
            maxTokens: 8192,
          });
          var companionScript = companionResult.response;
          // 提取代码块
          var codeMatch = companionScript.match(/```(?:typescript|ts)?\s*([\s\S]*?)```/);
          if (codeMatch) {
            companionScript = codeMatch[1].trim();
          }
          // 强制修正：将 AI 生成的任何 import { ClassName } from '...xxx...' 替换为正确路径
          var importRegex = new RegExp("import\\s*\\{\\s*" + className + "\\s*\\}\\s*from\\s*['\"].+?['\"]");
          companionScript = companionScript.replace(importRegex, "import { " + className + " } from '" + correctImportPath + "'");
          // 如果替换后仍没有 import PO 语句，则补充
          if (companionScript.indexOf("import { " + className + " }") === -1) {
            companionScript = [
              "import { test, expect } from '@playwright/test';",
              "import { " + className + " } from '" + correctImportPath + "';",
              '',
              companionScript
            ].join('\n');
          }
          var companionPath = await generator.saveScript(companionScript, scriptName + '-test', { outputType: 'test' });
          logger.info('✅ 配套测试脚本已生成（含 AI 自动填充的操作步骤）: ' + companionPath);
        } catch (aiError) {
          logger.info('AI 生成配套脚本失败: ' + aiError.message + '，将生成模板脚本');
          // 降级：生成带 TODO 的模板
          var varName = className.charAt(0).toLowerCase() + className.slice(1);
          var fallbackScript = [
            "import { test, expect } from '@playwright/test';",
            "import { " + className + " } from '" + poImportPath + ".po';",
            '',
            "test('" + (description.substring(0, 30).replace(/'/g, '') || '自动化测试') + "', async ({ page }) => {",
            "  var " + varName + " = new " + className + "(page);",
            "  await " + varName + ".load();",
            '  // TODO: AI 生成失败，请在此补充具体的操作步骤',
            '  // 示例:',
            '  // await ' + varName + '.enterUsername(\'admin\');',
            '  // await ' + varName + '.enterPassword(\'1\');',
            '  // await ' + varName + '.clickLoginButton();',
            "});",
            ''
          ].join('\n');
          var companionPath = await generator.saveScript(fallbackScript, scriptName + '-test', { outputType: 'test' });
          logger.info('模板脚本已保存（需手动补充操作步骤）: ' + companionPath);
        }
      } else {
        logger.info('未能自动生成配套测试脚本（无法识别 PO 类名），可手动 import 使用');
      }
    }
  } catch (error) {
    logger.info('AI 生成' + (isPO ? 'PO' : '测试脚本') + '失败: ' + error.message);
  }
}

async function generateFromFile() {
  // 1. 扫描项目内 specs/ 目录，展示已有的结构化文件
  const specsDir = path.join(baseDir, 'specs');
  const supportedExts = ['.md', '.xmind', '.xlsx', '.xls'];
  let projectFiles = [];
  if (fs.existsSync(specsDir)) {
    projectFiles = fs.readdirSync(specsDir).filter(function(f) {
      return supportedExts.includes(path.extname(f).toLowerCase());
    });
  }

  // 2. 展示项目内文件
  logger.info('\n项目内 specs/ 目录:');
  if (projectFiles.length === 0) {
    logger.info('  (空，支持 .md / .xmind / .xlsx / .xls)');
  } else {
    projectFiles.forEach(function(f, i) { logger.info('  ' + (i + 1) + '. ' + f); });
  }

  // 3. 选择文件编号、外部路径，留空取消
  var hint = projectFiles.length > 0
    ? '请输入文件编号（1-' + projectFiles.length + '）或外部文件路径（留空取消）'
    : '请输入外部文件路径（留空取消）';
  var input = await prompt(hint);
  if (!input) { logger.info('未提供文件'); return; }

  var filePath = '';
  var numMatch = input.match(/^(\d+)$/);
  if (numMatch) {
    var idx = parseInt(numMatch[1]) - 1;
    if (idx < 0 || idx >= projectFiles.length) {
      logger.info('无效选择，文件编号超出范围（1-' + projectFiles.length + '）');
      return;
    }
    filePath = path.join(specsDir, projectFiles[idx]);
  } else {
    if (!fs.existsSync(input)) {
      logger.info('文件不存在 ' + input);
      return;
    }
    filePath = input;
  }

  // 4. 检查文件扩展名
  var ext = path.extname(filePath).toLowerCase();
  if (!supportedExts.includes(ext)) {
    logger.info('不支持的文件格式: ' + ext + '（支持 .md .xmind .xlsx .xls）');
    return;
  }

  // 5. 使用 FileImporter 统一解析
  logger.info('正在解析: ' + path.basename(filePath));
  var parseResult;
  try {
    parseResult = await FileImporter.importFromFile(filePath);
  } catch (parseErr) {
    logger.info('解析失败: ' + parseErr.message);
    return;
  }

  var testCases = parseResult.testCases;
  var envData = parseResult.metadata;

  // 6. 如果解析结果为空，尝试 AI 兜底（仅对 MD 文件）
  if (testCases.length === 0 && ext === '.md') {
    logger.info('未从文件中解析到测试用例（文档格式不匹配规范模板）');
    var useAI = (await prompt('\n是否使用 AI 分析该文档并提取测试用例？(y/n，默认 y)：') || 'y').toLowerCase() === 'y';
    if (useAI) {
      testCases = await parseWithAI(filePath, parseResult.metadata);
      // AI 提取用例后：从需求文档中提取测试数据表
      var docContent = fs.readFileSync(filePath, 'utf-8');
      var credMatch = docContent.match(/\|\s*admin\s*\|\s*(\S+)\s*\|/);
      if (credMatch) {
        var password = credMatch[1].replace(/`/g, '');
        if (!envData) envData = {};
        envData.credentials = ['admin', password];
        var testDataRows = [];
        var tableRegex = /\|\s*(\S+?)\s*\|\s*(\S+?)\s*\|\s*(\S+?)\s*\|/g;
        var m;
        while ((m = tableRegex.exec(docContent)) !== null) {
          var account = m[1].trim();
          var pwd = m[2].trim();
          var expected = m[3].trim();
          if (account === '账号' || account === '数据类型' || account.indexOf('---') !== -1) continue;
          if (account && pwd && expected) {
            testDataRows.push({ account: account, password: pwd, expected: expected });
          }
        }
        if (testDataRows.length > 0) {
          envData.testData = testDataRows;
          logger.info('从文档中提取到 ' + testDataRows.length + ' 组测试数据');
        }
      }
      if (parseResult.metadata.baseUrl) envData = parseResult.metadata;
    }
    if (testCases.length === 0) {
      logger.info('未能从文档中提取到测试用例');
      var switchManual = (await prompt('\n是否切换到「手动输入需求描述」继续？(y/n，默认 y)：') || 'y').toLowerCase() === 'y';
      if (switchManual) {
        var desc = await prompt('请描述要测试的功能场景（例如: 测试登录功能，用户名admin，密码）：');
        if (desc) return await generateFromDescription(desc);
      }
      return;
    }
  } else if (testCases.length === 0) {
    logger.info('未能从文件中提取到测试用例');
    return;
  }

  // 7. 展示解析到的 TC 列表
  var defaultUrl = envData.baseUrl || '';
  logger.info('\n解析到以下测试用例');
  testCases.forEach(function(tc, i) {
    logger.info('  ' + (i + 1) + '. ' + tc.title);
    logger.info('     步骤: ' + tc.steps.length + ' 步 | 预期: ' + tc.expected.length + ' 个');
  });
  if (defaultUrl) {
    logger.info('\n文档元数据 已识别测试环境URL和测试数据');
  }

  // 8. 可选择是否保存解析结果到 specs/ 目录
  if (ext !== '.md') {
    var saveSpecs = (await prompt('\n是否将解析结果保存到 specs/ 目录？(y/n，默认 y)：') || 'y').toLowerCase() === 'y';
    if (saveSpecs) {
      var result = FileImporter.incrementalUpdate(testCases, specsDir);
      logger.info('用例保存完成: 新增 ' + result.generated + ' 条，更新 ' + result.updated + ' 条，跳过 ' + result.skipped + ' 条');
    }
  }

  // 9. 选择要生成的 TC（与现有流程一致）
  var tcSel = await prompt('\n请选择要生成的用例（1-' + testCases.length + '，留空则全部生成）：');
  var selectedTCs = tcSel ? [testCases[parseInt(tcSel) - 1]] : testCases;

  var urlHint = defaultUrl ? '（默认 ' + defaultUrl + '）' : '';
  const testUrl = (await prompt('\n测试环境 URL:' + urlHint + '')) || defaultUrl;
  const useAuth = (await prompt('是否需要登录？(y/n，默认n)') || 'n').toLowerCase() === 'y';

  const generator = new TestGeneratorAgent();

  // 预计算每个 TC 是否为 API-only
  var isApiMap = {};
  selectedTCs.forEach(function(tc) {
    if (tc) isApiMap[tc.id] = generator._isApiTestCase(tc);
  });

  // 批量生成：只抓取一次 ARIA 快照
  var cachedSnapshot = null;
  var needSnapshot = selectedTCs.some(function(tc) { return tc && testUrl && !isApiMap[tc.id]; });
  if (needSnapshot) {
    logger.info('批量生成: 抓取页面 ARIA 快照（一次抓取，所有用例复用）');
    cachedSnapshot = await generator.capturePageStructure(testUrl);
    if (cachedSnapshot && cachedSnapshot.snapshot) {
      logger.info('ARIA 快照已获取(' + cachedSnapshot.snapshot.length + ' 字符)');
    }
  }

  var total = selectedTCs.length;
  for (var t = 0; t < total; t++) {
    var tc = selectedTCs[t];
    if (!tc) continue;

    var isApiTC = isApiMap[tc.id];
    var label = isApiTC ? '[API测试]' : '[UI测试]';
    logger.info('[' + (t + 1) + '/' + total + '] ' + label + ' 正在生成: ' + tc.title);

    try {
      var result = await generator.generateFromTestCase(tc, {
        url: testUrl,
        auth: useAuth,
        pageStructure: cachedSnapshot,
        skipSnapshot: true,
        envData: envData,
      });

      if (result.script) {
        var idName = tc.id.replace(/[^a-zA-Z0-9\u4e00-\u9fa5\-]/g, '_').substring(0, 25);
        var savedPath = await generator.saveScript(result.script, idName);
        logger.info('[' + (t + 1) + '/' + total + '] 已保存 ' + savedPath);
      } else {
        logger.info('[' + (t + 1) + '/' + total + '] 生成结果为空');
      }
    } catch (error) {
      logger.info('[' + (t + 1) + '/' + total + '] 生成失败: ' + tc.title + ' - ' + error.message);
    }
  }
}

/**
 * 使用 AI 从任意结构的需求文档中提取测试用例
 * 当正则解析失败时自动降级到 AI 分析
 * 集成 Prompt 模板体系注入项目上下文，提高 AI 识别准确度
 * 超时时自动尝试备用模型（通过 .env 的 OLLAMA_FALLBACK_MODEL 配置）
 */
async function parseWithAI(filePath, existingMetadata) {
  var content = fs.readFileSync(filePath, 'utf-8');

  if (content.length < 50) {
    logger.info('文档内容过短，无法有效分析');
    return [];
  }

  logger.info('正则解析未能提取到测试用例，正在调用 AI 分析文档结构...');

  var OllamaClient = require('../ollama/client');

  // === 从 Prompt 模板体系获取项目上下文 ===
  var projectContext = '';
  var scenarioCategories = [];
  var defaultSystemPrompt = '';
  try {
    var PromptTemplateManager = require('../../prompt-templates/PromptTemplateManager');
    var tm = new PromptTemplateManager();
    await tm.init();
    var allTemplates = tm.getAllTemplates();
    var categoryMap = {};
    allTemplates.forEach(function(t) { categoryMap[t.category] = true; });
    scenarioCategories = Object.keys(categoryMap);
    var regPath = require('path').join(__dirname, '../../prompt-templates/index.json');
    var registry = JSON.parse(require('fs').readFileSync(regPath, 'utf-8'));
    projectContext = registry.project || '';
    defaultSystemPrompt = registry.defaultSystemPrompt || '';
  } catch (e) {
    // 模板系统不可用时降级，不影响主流程
  }

  // === 构建带有项目上下文的 AI 分析 Prompt ===
  var contextBlock = '';
  if (projectContext) {
    contextBlock += '当前项目: ' + projectContext + '\n';
  }
  if (scenarioCategories.length > 0) {
    contextBlock += '该项目常见的测试场景类型: ' + scenarioCategories.join('、') + '\n';
  }

  var systemPrompt = '你是一个测试用例分析师。从需求文档中提取所有可测试的场景，以 JSON 格式输出。\n';
  if (contextBlock) systemPrompt += '\n' + contextBlock;
  if (defaultSystemPrompt) systemPrompt += '\n项目上下文提示: ' + defaultSystemPrompt;

  var userPrompt = '请分析以下需求文档，提取所有可测试的测试场景。\n\n' +
    '对于每个场景，按以下 JSON 格式输出（只输出 JSON 数组，不要包含任何其他内容）：\n\n' +
    '[\n' +
    '  {\n' +
    '    "id": "TC-001",\n' +
    '    "title": "场景标题",\n' +
    '    "steps": ["步骤1: 具体操作", "步骤2: 具体操作"],\n' +
    '    "expected": ["预期结果1", "预期结果2"]\n' +
    '  }\n' +
    ']\n\n' +
    '提取策略（按优先级）：\n' +
    '1. 如果文档中有用表格列出的测试场景或验证规则（如 场景/触发条件/预期行为 三列或两列表格），直接将其转为 TC\n' +
    '2. 如果文档有明确的功能章节（如 1.1 UI, 1.2 API, 1.3 状态管理），为每个功能点推导一个正向 TC\n' +
    '3. 如果文档有异常/边界/安全章节，为每个异常场景推导一个 TC\n' +
    '4. 如果文档有测试数据表格（账号密码对照表），合并到对应的 TC 中作为具体数值\n\n' +
    '要求：\n' +
    '- ID 按 TC-001、TC-002 顺序编号\n' +
    '- title 清晰概括测试场景（如 "登录成功"、"密码错误登录失败"）\n' +
    '- steps 中每个步骤必须包含操作位置和具体动作，按执行顺序排列\n' +
    '- expected 中每个结果必须可验证（如页面 URL 变化、元素可见、接口返回码）\n' +
    '- 尽可能多地提取用例，不要遗漏\n' +
    '- 步骤与预期结果必须来源于文档内容，不要编造文档未提及的功能\n\n' +
    (contextBlock ? '### 项目上下文（参考用）\n' + contextBlock + '\n' : '') +
    '需求文档内容：\n' +
    '```\n' +
    content + '\n```';

  // 主模型：增加超时（32B 模型推理时间较长）
  var aiClient = new OllamaClient({ timeout: 180000 });

  // 备用模型（通过 .env 的 OLLAMA_FALLBACK_MODEL 配置）
  var fallbackModel = process.env.OLLAMA_FALLBACK_MODEL || 'qwen3:8b';

  // 尝试用主模型生成
  var mainResult = await tryAIGenerate(aiClient, userPrompt, systemPrompt);
  if (mainResult && mainResult.length > 0) {
    return mainResult;
  }

  // 超时或失败 → 用备用模型重试（给充足时间）
  logger.info('主模型超时，尝试使用备用模型 ' + fallbackModel + ' ...');
  var fallbackClient = new OllamaClient({ timeout: 180000 });
  var fallbackResult = await tryAIGenerate(fallbackClient, userPrompt, systemPrompt, fallbackModel);
  if (fallbackResult && fallbackResult.length > 0) {
    logFallbackInfo(fallbackModel);
    return fallbackResult;
  }

  // 全部失败，打印格式参考
  printFormatGuide();
  return [];
}

/**
 * AI JSON 修复器
 * 处理常见 JSON 格式问题（尾部逗号、单引号、未加引号的属性名等）
 * 支持多级修复降级：直接解析 → 修复后解析 → 正则兜底
 */
function _repairJSON(str) {
  if (!str || str.length === 0) return null;

  // 1. 提取 [...] 数组块
  var startIdx = str.indexOf('[');
  var endIdx = str.lastIndexOf(']');
  if (startIdx === -1 || endIdx <= startIdx) return null;
  var jsonStr = str.substring(startIdx, endIdx + 1);

  // 2. 尝试直接解析
  try {
    var parsed = JSON.parse(jsonStr);
    if (Array.isArray(parsed)) return parsed;
  } catch (e) { /* 继续修复 */ }

  // 3. 修复尾部逗号（最常见问题：{...,} 或 [...,]）
  jsonStr = jsonStr.replace(/,\s*([\]}])/g, '$1');
  try {
    var parsed = JSON.parse(jsonStr);
    if (Array.isArray(parsed)) return parsed;
  } catch (e) { /* 继续修复 */ }

  // 4. 替换单引号为双引号
  jsonStr = jsonStr.replace(/'/g, '"');
  try {
    var parsed = JSON.parse(jsonStr);
    if (Array.isArray(parsed)) return parsed;
  } catch (e) { /* 继续修复 */ }

  // 5. 修复未加引号的属性名（如 {id: "x"} → {"id": "x"}）
  jsonStr = jsonStr.replace(/([{,]\s*)([a-zA-Z_]\w*)(\s*:)/g, '$1"$2"$3');
  try {
    var parsed = JSON.parse(jsonStr);
    if (Array.isArray(parsed)) return parsed;
  } catch (e) { /* 继续修复 */ }

  // 6. 正则兜底：逐一提取每个 TC 对象（即使数组结构损坏也能恢复）
  try {
    var results = [];
    var objRegex = /\{[^}]+?"id"\s*:\s*"TC[^"]*"[^}]*\}/g;
    var match;
    while ((match = objRegex.exec(jsonStr)) !== null) {
      try {
        var tc = JSON.parse(match[0]);
        if (tc && tc.id && tc.title) {
          results.push({
            id: tc.id,
            title: tc.title,
            steps: Array.isArray(tc.steps) ? tc.steps : [],
            expected: Array.isArray(tc.expected) ? tc.expected : [],
          });
        }
      } catch (e) { /* 跳过无法解析的单个对象 */ }
    }
    if (results.length > 0) {
      logger.info('JSON 修复器通过正则兜底提取到 ' + results.length + ' 个测试场景');
      return results;
    }
  } catch (e) { /* 兜底失败 */ }

  return null;
}

/**
 * 用指定模型尝试生成测试用例 JSON
 * 集成 JSON 修复机制：自动修复常见格式问题，无需人工介入
 */
async function tryAIGenerate(client, userPrompt, systemPrompt, modelName) {
  var options = { temperature: 0.1, maxTokens: 8192 };
  if (modelName) options.model = modelName;

  try {
    var result = await client.generate(userPrompt, options);

    // 使用 JSON 修复器尝试解析（支持多级修复 + 正则兜底）
    var repaired = _repairJSON(result.response);
    if (repaired && Array.isArray(repaired) && repaired.length > 0) {
      var label = modelName || '主模型';
      logger.info(label + ' 成功分析出 ' + repaired.length + ' 个测试场景');
      return repaired.map(function(tc) {
        return {
          id: tc.id || 'TC-001',
          title: tc.title || '未命名场景',
          steps: Array.isArray(tc.steps) ? tc.steps : [],
          expected: Array.isArray(tc.expected) ? tc.expected : [],
        };
      });
    }

    logger.info('AI 返回格式异常，未能解析出测试用例');
    return null;
  } catch (error) {
    var isTimeout = error.message.indexOf('超时') !== -1;
    logger.info('AI 分析' + (isTimeout ? '超时' : '失败') + ': ' + error.message);
    return null;
  }
}

/**
 * 记录备用模型成功信息，方便用户后续修改配置
 */
function logFallbackInfo(modelName) {
  logger.info('');
  logger.info('提示：当前主模型较慢，建议将 ' + modelName + ' 设为默认模型：');
  logger.info('  修改 .env 文件中的 OLLAMA_MODEL=' + modelName);
  logger.info('  或运行: set OLLAMA_MODEL=' + modelName);
}

/**
 * 输出需求文档规范格式示例
 */
function printFormatGuide() {
  logger.info('');
  logger.info('参考格式：将需求文档调整为以下结构后再试：');
  logger.info('');
  logger.info('  ## 基本信息');
  logger.info('  | 字段 | 值 |');
  logger.info('  |------|---|');
  logger.info('  | 被测系统 | http://... |');
  logger.info('');
  logger.info('  ### TC-001: 登录成功');
  logger.info('  - 操作步骤:');
  logger.info('    1. 打开登录页');
  logger.info('    2. 输入账号密码');
  logger.info('    3. 点击登录按钮');
  logger.info('  - 预期结果:');
  logger.info('    - 跳转到首页');
  logger.info('');
  logger.info('  ### TC-002: 登录失败');
  logger.info('  ...（继续书写更多用例）');
  logger.info('');
  logger.info('或直接使用「手动输入需求描述」方式（选项 1），无需准备文档');
}

/**
 * 解析测试用例 .md 文件，提）TC 信息 + 文档元数据
 * 支持格式）
 *   ### TC-XXX-XX: 标题
 *   - 操作步骤:
 *     1. 步骤内容
 *   - 预期结果: 结果内容
 * 
 * 额外提取:
 *   ## 基本信息 中的被测系统URL、测试环）
 *   ## 测试数据 中的账号密码对照）
 */
function parseTestCaseMd(filePath) {
  var content = fs.readFileSync(filePath, 'utf-8');
  var lines = content.split('\n');

  // === 元数据提取（基本信息 + 测试数据）===
  var metadata = {
    baseUrl: '',
    credentials: [],        // ['admin', '1']
    testData: [],           // [{account, password, role}]
  };

  var inBasicInfo = false;
  var inTestData = false;
  var testDataHeaders = [];

  for (var i = 0; i < lines.length; i++) {
    var line = lines[i];
    var trimmed = line.trim();

    // 检测元数据章节
    if (/^##\s+基本信息/.test(line)) { inBasicInfo = true; inTestData = false; continue; }
    if (/^##\s+测试数据/.test(line)) { inBasicInfo = false; inTestData = true; continue; }
    if (/^##\s+/.test(line) && !/^##\s+(基本信息|测试数据)/.test(line)) {
      inBasicInfo = false;
      if (inTestData) { inTestData = false; } // 遇到其他二级标题，退出测试数据
      continue;
    }

    // 解析基本信息表：| 被测系统 | http://... |
    if (inBasicInfo && trimmed.startsWith('|') && trimmed.endsWith('|')) {
      var cells = trimmed.split('|').map(function(c) { return c.trim(); }).filter(Boolean);
      if (cells.length >= 2) {
        var key = cells[0].replace(/\*\*/g, '').trim();
        var val = cells[1].replace(/\*\*/g, '').trim();
        if (key.indexOf('被测系统') !== -1 && val) metadata.baseUrl = val;
        if (key.indexOf('测试环境') !== -1) {
          var parts = val.split(/\s*\/\s*/);
          if (parts.length >= 2) { metadata.credentials = [parts[0].trim(), parts[1].trim()]; }
        }
      }
    }

    // 解析测试数据表的表头（获取列索引）
    if (inTestData && trimmed.startsWith('|') && trimmed.indexOf('---') === -1) {
      var dataCells = trimmed.split('|').map(function(c) { return c.trim().replace(/^`|`$/g, ''); }).filter(Boolean);
      if (dataCells.length >= 4 && dataCells[0] === '账号') {
        testDataHeaders = dataCells;
        continue;
      }
      // 解析数据）
      if (testDataHeaders.length > 0 && dataCells.length >= 2) {
        var account = dataCells[0].replace(/`/g, '').replace(/\(空\)/g, '').replace(/^"|"$/g, '').trim();
        var password = dataCells[1].replace(/`/g, '').replace(/\(空\)/g, '').replace(/^"|"$/g, '').trim();
        if (account || password) {
          metadata.testData.push({ account: account, password: password });
        }
      }
    }
  }

  // === TC 提取（原有逻辑）===
  var testCases = [];
  var currentTC = null;
  var section = null; // 'steps' | 'expected'

  for (var j = 0; j < lines.length; j++) {
    var l = lines[j];

    var tcMatch = l.match(/^###\s+(TC-[\w-]+)\s*[:：）]?\s*(.+)/);
    if (tcMatch) {
      if (currentTC) testCases.push(currentTC);
      currentTC = {
        id: tcMatch[1].trim(),
        title: tcMatch[1].trim() + ': ' + tcMatch[2].trim(),
        steps: [],
        expected: [],
      };
      section = null;
      continue;
    }

    if (!currentTC) continue;

    if (l.indexOf('操作步骤') !== -1) { section = 'steps'; continue; }
    if (l.indexOf('预期结果') !== -1) { section = 'expected'; continue; }
    if (/^#{1,4}\s/.test(l)) { section = null; continue; }

    if (section === 'steps') {
      var stepMatch = l.match(/^\s*\d+[.、]\s*(.+)/);
      if (stepMatch) currentTC.steps.push(stepMatch[1].trim());
    }

    if (section === 'expected') {
      var trimmedExp = l.replace(/^-\s*/, '').trim();
      if (trimmedExp) currentTC.expected.push(trimmedExp);
    }
  }

  if (currentTC) testCases.push(currentTC);

  return { testCases: testCases, metadata: metadata };
}

// ============ AI 定位器选取 + PO 生成 ============

async function pickLocatorsAndGeneratePO() {
  logger.info('\n' + '='.repeat(50));
  logger.info('  🎯 AI 定位器选取工具');
  logger.info('  告别 F12，指哪儿点哪儿生成最优定位器 + PO 代码');
  logger.info('='.repeat(50));

  const url = await prompt('请输入目标页面URL：');
  if (!url) { logger.info('URL 不能为空'); return; }

  logger.info(`正在打开页面: ${url}`);
  logger.info('浏览器将启动（非无头模式），请在页面上点击要选取的元素..');

  const picker = new LocatorPicker();
  const result = await picker.pickFromPage(url);

  if (result.locators.length === 0) {
    logger.info('未选取任何元素');
    return;
  }

  // 展示结果
  logger.info('\n' + '-'.repeat(50));
  logger.info('📋 定位器收集结果');
  logger.info('-'.repeat(50));
  result.locators.forEach((loc, i) => {
    const icon = loc.priority <= 2 ? '🟢' : loc.priority <= 4 ? '🟡' : '🔴';
    logger.info(`\n  ${icon}[${i + 1}] ${loc.normalized}`);
    logger.info(`     类型: ${loc.type} (优先级${loc.priority})`);
    logger.info(`     原始: ${loc.selector}`);
    if (loc.recommended) logger.info(`     💡 ${loc.recommended}`);
  });

  // 生成 PO 骨架
  const className = await prompt('\nPO 类名（默认 PageObject）：') || 'PageObject';
  const poCode = picker.generatePOSkeleton(result.locators, className);

  logger.info('\n' + '-'.repeat(50));
  logger.info('🏗） 生成的 PO 类代码');
  logger.info('-'.repeat(50));
  logger.info(poCode);

  // 可选：使用 AI 增强 PO 类
  const useAI = (await prompt('\n是否使用 AI 为 PO 类添加业务方法？(y/n，默认y)') || 'y').toLowerCase() === 'y';
  if (useAI) {
    logger.info('正在使用 AI 增强 PO 类（添加业务操作方法）..');
    try {
      const generator = new TestGeneratorAgent();
      const enhanced = await generator.generate(
        `）${className}类添加业务操作方法。已知页面元素定位器如下：\n${
          result.locators.map((l, i) => `${i + 1}. ${l.normalized}`).join('\n')
        }`,
        { url, outputType: 'po' }
      );
      if (enhanced.script) {
        logger.info('\n' + '-'.repeat(50));
        logger.info('🤖 AI 增强后的 PO 代码');
        logger.info('-'.repeat(50));
        logger.info(enhanced.script);

        const save = (await prompt('\n是否保存PO 类？(y/n，默认y)') || 'y').toLowerCase() === 'y';
        if (save) {
          const poPath = path.join(baseDir, 'src', 'pages');
          if (!fs.existsSync(poPath)) fs.mkdirSync(poPath, { recursive: true });
          const poFile = path.join(poPath, `${className.toLowerCase()}.po.ts`);
          fs.writeFileSync(poFile, enhanced.script, 'utf-8');
          logger.info(`PO 类已保存: ${poFile}`);
        }
      }
    } catch (err) {
      logger.info(`AI 增强失败: ${err.message}`);
    }
  }
}

// ============ AI 服务检查 ============

async function checkAIService() {
  try {
    const OllamaClient = require('../ollama/client');
    const aiClient = new OllamaClient();
    const health = await aiClient.checkHealth();
    logger.info(health.message);
    if (!health.available || !health.modelExists) {
      logger.info('  💡 AI 功能（脚本生成/验证码识别）将降级为手动模式');
    }
  } catch {
    // 静默失败，不影响主流程
  }
}

// ============ 主菜单 ============

async function mainMenu() {
  logger.info('\n' + '='.repeat(50));
  logger.info('  Auto Testing v2.0 - WebUI 录制器');
  logger.info('  支持: 录制 | AI 需求生成');
  logger.info('='.repeat(50));

  // 启动时检查 AI 服务可用性
  await checkAIService();

  logger.info('');
  logger.info('  1. 录制脚本（打开浏览器录制操作）');
  logger.info('  2. AI 生成脚本');
  logger.info('       支持: 手动描述 / 导入结构化文件(.md/.xmind/.xlsx)');
  logger.info('  3. 退出');
  logger.info('='.repeat(50));

  const choice = await prompt('请选择操作（1/2/3）：');
  switch (choice) {
    case '1':
      await recordScript();
      break;
    case '2':
      await aiGenerateScript();
      break;
    case '3':
      logger.info('正在退出..');
      return;
    default:
      logger.info('无效选择');
  }

  const again = await prompt('\n是否继续(y/n，默认y)') || 'y';
  if (again.toLowerCase() === 'y') await mainMenu();
}

// ============ 启动 ============
ensureDirectories();
logger.info('录制器启动');
mainMenu().catch(err => {
  logger.error('录制器崩溃: ' + err.message + '\\n' + err.stack);
  process.exit(1);
});
