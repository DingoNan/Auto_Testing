/**
 * Debug v2 - test Playwright CLI with Chinese args
 */
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

const baseDir = process.cwd();
const cli = path.join(baseDir, 'node_modules/@playwright/test/cli.js');

// Test file path
const testFile = 'tests/人事管理.spec.ts';
console.log('Test file exists:', fs.existsSync(path.join(baseDir, testFile)));
console.log('Test file args:', [testFile]);
console.log('Test file UTF-8 hex:', Buffer.from(testFile, 'utf-8').toString('hex'));

async function run() {
  // Test A: spawn node cli.js test <chinese_file>
  console.log('\n=== Test A: node cli.js test with file arg ===');
  await new Promise(resolve => {
    const proc = spawn('node', [cli, 'test', '--project=chromium', '--reporter=line', 'tests/人事管理-完整流程.spec.ts'], {
      cwd: baseDir,
      stdio: 'inherit'
    });
    proc.on('close', code => { console.log('A exit:', code); resolve(); });
  });

  // Test B: spawn node cli.js test WITHOUT file arg (auto-discover)
  console.log('\n=== Test B: node cli.js test without file arg ===');
  await new Promise(resolve => {
    const proc = spawn('node', [cli, 'test', '--project=chromium', '--reporter=list', 'tests/seed.spec.ts'], {
      cwd: baseDir,
      stdio: 'inherit'
    });
    proc.on('close', code => { console.log('B exit:', code); resolve(); });
  });
}

run().catch(console.error);
