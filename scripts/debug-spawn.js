/**
 * Debug script - test how Chinese args are passed through spawn
 */
const { spawn } = require('child_process');
const path = require('path');

const baseDir = process.cwd();
const args = process.argv.slice(2);

if (args.length > 0 && args[0] === '--test') {
  // Child process: print received args
  console.log('=== CHILD PROCESS ===');
  console.log('argv:', process.argv.slice(2));
  console.log('encoded:', process.argv.slice(2).map(a => Buffer.from(a).toString('hex')));
  process.exit(0);
}

// Parent process: spawn child with Chinese arg
const testFile = 'tests/人事管理.spec.ts';
console.log('=== PARENT PROCESS ===');
console.log('Original file:', testFile);
console.log('File exists:', require('fs').existsSync(path.join(baseDir, testFile)));

// Test 1: spawn without shell
console.log('\n--- Test 1: spawn directly ---');
const c1 = spawn(process.argv[0], [__filename, '--test', testFile], { cwd: baseDir, stdio: 'inherit' });
c1.on('close', () => {
  // Test 2: spawn with shell
  console.log('\n--- Test 2: spawn via cmd.exe ---');
  const c2 = spawn('cmd.exe', ['/c', process.argv[0], __filename, '--test', testFile], { cwd: baseDir, stdio: 'inherit' });
  c2.on('close', () => {
    // Test 3: npx playwright without file arg
    console.log('\n--- Test 3: npx playwright test auto-discover ---');
    const c3 = spawn('npx.cmd', ['playwright', 'test', '--project=chromium', '--reporter=list'], { cwd: baseDir, shell: true, stdio: 'inherit' });
    c3.on('close', process.exit);
  });
});
