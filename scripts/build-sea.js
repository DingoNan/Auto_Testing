/**
 * 使用 Node.js SEA (Single Executable Applications) 构建 exe
 * 需要 Node.js 20+，推荐 Node.js 24+（本机版本）
 *
 * 构建流程：
 * 1. 使用 esbuild 将入口文件及其依赖打包为单文件 bundle
 * 2. 生成 SEA 配置文件 (sea-config.json)
 * 3. 执行 node --experimental-sea-config 生成 blob
 * 4. 复制 Node.js 可执行文件，注入 blob
 * 5. 清理临时文件
 *
 * 使用方式:
 *   node scripts/build-sea.js --target=runner|recorder
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const TARGETS = {
  runner: {
    entry: 'src/runner/index.js',
    output: 'dist/test_runner.exe',
    name: 'test_runner',
    platform: 'node',
  },
  recorder: {
    entry: 'src/recorder/index.js',
    output: 'dist/script_recorder.exe',
    name: 'script_recorder',
    platform: 'node',
  },
};

const args = process.argv.slice(2);
const targetArg = args.find((a) => a.startsWith('--target='));
const targetName = targetArg ? targetArg.split('=')[1] : 'runner';

if (!TARGETS[targetName]) {
  console.error(`未知目标: ${targetName}，可选: ${Object.keys(TARGETS).join(', ')}`);
  process.exit(1);
}

const target = TARGETS[targetName];
const bundlePath = `${target.name}.bundled.js`;
const configPath = 'sea-config.json';
const blobPath = `${target.name}.blob`;

console.log(`[构建] 目标: ${targetName} (${target.entry})`);

// Step 1: 使用 esbuild 打包依赖
console.log('[1/5] esbuild 打包依赖...');
try {
  execSync(
    `npx esbuild ${target.entry} ` +
    `--bundle ` +
    `--platform=${target.platform} ` +
    `--target=node20 ` +
    `--outfile=${bundlePath} ` +
    `--external:playwright ` +
    `--external:playwright-core ` +
    `--external:@playwright/test ` +
    `--external:tesseract.js ` +
    `--external:sharp`,
    {
      stdio: 'pipe',
      cwd: path.resolve(__dirname, '..'),
      encoding: 'utf-8',
    }
  );
  console.log(`[1/5] Bundle 已生成 -> ${bundlePath}`);
} catch (e) {
  console.error(`[错误] esbuild 打包失败: ${e.stderr || e.message}`);
  process.exit(1);
}

// Step 2: 生成 SEA 配置
const seaConfig = {
  main: bundlePath,
  output: blobPath,
  disableExperimentalSEAWarning: true,
};
fs.writeFileSync(configPath, JSON.stringify(seaConfig, null, 2));
console.log(`[2/5] SEA 配置已生成 -> ${configPath}`);

// Step 3: 生成 blob
try {
  execSync(`node --experimental-sea-config "${configPath}"`, {
    stdio: 'pipe',
    cwd: path.resolve(__dirname, '..'),
    encoding: 'utf-8',
  });
  console.log('[3/5] Blob 已生成');
} catch (e) {
  console.error(`[错误] 生成 blob 失败: ${e.stderr || e.message}`);
  cleanup();
  process.exit(1);
}

// Step 4: 复制 Node.js 可执行文件并注入 blob
try {
  const nodePath = process.execPath;

  // 先删除旧的输出文件（如果存在）
  if (fs.existsSync(target.output)) {
    fs.unlinkSync(target.output);
  }

  // 复制 node.exe
  fs.copyFileSync(nodePath, target.output);
  console.log(`[4/5] Node.exe 已复制 -> ${target.output}`);

  // 注入 blob
  execSync(
    `npx postject "${target.output}" NODE_SEA_BLOB "${blobPath}" ` +
      `--sentinel-fuse NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2`,
    {
      stdio: 'pipe',
      cwd: path.resolve(__dirname, '..'),
      encoding: 'utf-8',
    }
  );
  console.log('[5/5] Blob 已注入');
} catch (e) {
  console.error(`[错误] 注入 blob 失败: ${e.stderr || e.message}`);
  cleanup();
  process.exit(1);
}

// 清理临时文件
cleanup();

// 验证
const stats = fs.statSync(target.output);
console.log(`\n[完成] ${target.output} (${(stats.size / 1024 / 1024).toFixed(1)} MB)`);
console.log(`       直接运行: ${target.output}`);

function cleanup() {
  try {
    if (fs.existsSync(configPath)) fs.unlinkSync(configPath);
    if (fs.existsSync(blobPath)) fs.unlinkSync(blobPath);
    if (fs.existsSync(bundlePath)) fs.unlinkSync(bundlePath);
  } catch (_) {}
}
