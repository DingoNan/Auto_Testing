/**
 * 自动化测试运行脚本 - 代替交互式输入，直接运行所有测试
 */
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');

const baseDir = path.resolve(__dirname, '..');
const logFilePath = path.join(baseDir, 'logs', `auto_run_${Date.now()}.log`);
if (!fs.existsSync(path.join(baseDir, 'logs'))) fs.mkdirSync(path.join(baseDir, 'logs'), { recursive: true });

function log(msg, level = 'INFO') {
  const ts = new Date().toISOString();
  const line = `[${ts}] [${level}] ${msg}`;
  fs.appendFileSync(logFilePath, line + '\n', 'utf-8');
  console.log(line);
}

function stripAnsiCodes(str) {
  return str.replace(/\x1b\[[0-9;]*m/g, '');
}

async function run() {
  // 获取测试文件列表
  const testsDir = path.join(baseDir, 'tests');
  const files = fs.readdirSync(testsDir).filter(f => f.endsWith('.spec.ts') || f.endsWith('.spec.js'));
  
  log(`找到 ${files.length} 个测试文件:`, 'INFO');
  files.forEach((f, i) => log(`  ${i + 1}. ${f}`));
  
  // 执行所有测试，使用 headed + chromium
  // 不传具体文件路径，让 Playwright 从配置的 testDir 自动发现所有测试文件
  // 避免中文文件名通过 cmd.exe /c 传递时编码被破坏
  log('开始执行测试...', 'INFO');
  
  const args = ['playwright', 'test', '--headed', '--project=chromium'];
  
  log(`执行命令: npx ${args.join(' ')}`, 'INFO');
  
  // Windows 上写临时 .bat 文件（UTF-8）来执行命令，避免中文编码问题
  let childProcess;
  if (process.platform === 'win32') {
    const tempBat = path.join(baseDir, `_run_temp_${Date.now()}.bat`);
    const cmdContent = '@echo off\r\nnpx ' + args.join(' ') + '\r\n';
    fs.writeFileSync(tempBat, cmdContent, 'utf-8');
    childProcess = spawn(tempBat, [], { cwd: baseDir, stdio: ['inherit', 'pipe', 'pipe'], shell: true });
    childProcess.on('close', () => {
      try { fs.unlinkSync(tempBat); } catch {}
    });
  } else {
    childProcess = spawn('npx', args, { cwd: baseDir });
  }
  
  let testOutput = '';
  
  childProcess.stdout.on('data', data => {
    const text = typeof data === 'string' ? data : data.toString('utf-8');
    const clean = stripAnsiCodes(text);
    testOutput += clean;
    log(clean, 'DEBUG');
  });
  
  childProcess.stderr.on('data', data => {
    const text = typeof data === 'string' ? data : data.toString('utf-8');
    const clean = stripAnsiCodes(text);
    testOutput += clean;
    log(clean, 'STDERR');
  });
  
  childProcess.on('close', (code) => {
    log(`测试执行完成，退出码: ${code}`, code === 0 ? 'INFO' : 'ERROR');
    
    // 提取失败测试信息
    const failures = [];
    const failureRegex = /(?:✖|×|FAIL)\s+.*\[.*\].*─/g;
    let match;
    while ((match = failureRegex.exec(testOutput)) !== null) {
      failures.push(match[0].trim());
    }
    
    if (failures.length > 0) {
      log(`发现 ${failures.length} 个失败测试:`, 'ERROR');
      failures.forEach(f => log(`  ${f}`, 'ERROR'));
    }
    
    // 输出最后的摘要
    const summaryMatch = testOutput.match(/(\d+ passed.*?\d+ failed.*?)/);
    if (summaryMatch) {
      log(`摘要: ${summaryMatch[1]}`, 'INFO');
    }
    
    log(`日志文件: ${logFilePath}`, 'INFO');
    process.exit(code || 0);
  });
}

run().catch(err => {
  console.error(`错误: ${err.message}`);
  process.exit(1);
});
