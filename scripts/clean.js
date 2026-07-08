/**
 * 清理脚本 - 删除测试产生的日志、报告和临时文件
 * 
 * 清理内容：
 *   1. logs/           - 测试日志文件（.log）
 *   2. playwright-report/ - Playwright 原生 HTML 报告
 *   3. playback-reports/ - 自定义报告（run-* 目录 + compare.html）
 *   4. blob-reports/     - 批次 Blob 报告文件
 *   5. test-results/     - 测试截图、视频、追踪等工件
 *   6. tests/*.ai-backup-*.spec.ts - AI 修复备份文件
 *   7. _run_config_*.js  - 临时配置文件
 * 
 * 用法：
 *   node scripts/clean.js           交互式确认后清理
 *   node scripts/clean.js --force   跳过确认直接清理
 *   node scripts/clean.js --dry-run 预览要删除的文件（不实际删除）
 */

const fs = require('fs');
const path = require('path');

// 自动检测项目根目录：
// 1. 先从 __dirname 向上找（脚本在 scripts/ 目录时最可靠）
// 2. 如果当前目录有 package.json 且包含 playwright 依赖，也接受
const SCRIPT_DIR = __dirname;
const PROJECT_DIR = (() => {
  // 检查 __dirname/../package.json（项目根目录）
  const rootByScript = path.resolve(SCRIPT_DIR, '..');
  if (fs.existsSync(path.join(rootByScript, 'package.json'))) {
    return rootByScript;
  }
  // 兜底：当前工作目录
  return process.cwd();
})();
const args = process.argv.slice(2);

const FORCE = args.includes('--force') || args.includes('-y');
const DRY_RUN = args.includes('--dry-run') || args.includes('--dry');

// ============ 定义待清理目录/模式 ============

const CLEAN_TARGETS = [
  {
    dir: 'logs',
    pattern: /\.log$/,
    label: '日志文件 (logs/*.log)',
    keepDir: true,
  },
  {
    dir: 'playwright-report',
    matchAll: true,
    label: 'Playwright HTML 报告 (playwright-report/)',
    keepDir: true,
  },
  {
    dir: 'playback-reports',
    pattern: /^run-/,
    isDirectoryOnly: true,
    label: '自定义报告目录 (playback-reports/run-*)',
    keepDir: true,
  },
  {
    dir: 'playback-reports',
    files: ['compare.html'],
    label: '报告对比文件 (playback-reports/compare.html)',
    keepDir: false,
  },
  {
    dir: 'blob-reports',
    matchAll: true,
    label: 'Blob 报告文件 (blob-reports/)',
    keepDir: true,
  },
  {
    dir: 'test-results',
    matchAll: true,
    label: '测试工件 (test-results/ 截图/视频/追踪)',
    keepDir: true,
  },
  {
    dir: '.',
    pattern: /^_run_config_.*.js$/,
    label: '临时配置文件 (_run_config_*.js)',
    keepDir: false,
  },
  {
    dir: 'tests',
    pattern: /.ai-backup-/,
    label: 'AI 修复备份文件 (tests/*.ai-backup-*)',
    keepDir: false,
  },
];

// ============ 工具函数 ============

function getSizeDisplay(filePath) {
  try {
    const stat = fs.statSync(filePath);
    if (stat.isDirectory()) return '';
    const size = stat.size;
    if (size < 1024) return `${size} B`;
    if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
    return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  } catch {
    return '';
  }
}

function rmDirRecursive(dirPath) {
  try {
    fs.rmSync(dirPath, { recursive: true, force: true });
  } catch (e) {
    console.error(`  ⚠️  删除失败: ${dirPath} - ${e.message}`);
  }
}

function rmFile(filePath) {
  try {
    fs.unlinkSync(filePath);
  } catch (e) {
    console.error(`  ⚠️  删除失败: ${filePath} - ${e.message}`);
  }
}

// ============ 扫描 & 清理 ============

function scanTargets() {
  const toDelete = [];

  for (const target of CLEAN_TARGETS) {
    const absDir = path.join(PROJECT_DIR, target.dir);
    if (!fs.existsSync(absDir)) continue;

    // 特定文件列表
    if (target.files) {
      for (const f of target.files) {
        const fp = path.join(absDir, f);
        if (fs.existsSync(fp)) {
          toDelete.push({ path: fp, size: getSizeDisplay(fp), label: `${target.dir}/${f}` });
        }
      }
      continue;
    }

    const entries = fs.readdirSync(absDir, { withFileTypes: true });

    for (const entry of entries) {
      const entryPath = path.join(absDir, entry.name);

      if (target.isDirectoryOnly) {
        // 只匹配目录（如 run-*）
        if (entry.isDirectory() && target.pattern.test(entry.name)) {
          toDelete.push({ path: entryPath, size: '', isDir: true, label: `${target.dir}/${entry.name}/` });
        }
        continue;
      }

      if (target.matchAll) {
        // 删除目录下所有内容
        if (entry.isDirectory()) {
          toDelete.push({ path: entryPath, size: '', isDir: true, label: `${target.dir}/${entry.name}/` });
        } else {
          toDelete.push({ path: entryPath, size: getSizeDisplay(entryPath), label: `${target.dir}/${entry.name}` });
        }
        continue;
      }

      // 按 pattern 匹配文件
      if (!entry.isFile()) continue;
      if (target.pattern && target.pattern.test(entry.name)) {
        toDelete.push({ path: entryPath, size: getSizeDisplay(entryPath), label: `${target.dir}/${entry.name}` });
      }
    }
  }

  return toDelete;
}

function countDirFiles(dirPath) {
  let count = 0;
  try {
    const entries = fs.readdirSync(dirPath, { withFileTypes: true });
    for (const entry of entries) {
      const fp = path.join(dirPath, entry.name);
      if (entry.isDirectory()) {
        count += countDirFiles(fp) + 1;
      } else {
        count++;
      }
    }
  } catch {}
  return count;
}

// ============ 主流程 ============

async function main() {
  console.log('='.repeat(50));
  console.log('  🧹 测试产物清理工具');
  console.log('='.repeat(50));

  const toDelete = scanTargets();

  if (toDelete.length === 0) {
    console.log('\n✅ 没有发现需清理的文件，环境很干净。');
    return;
  }

  // 显示清理清单
  console.log(`\n📋 将清理以下 ${toDelete.length} 个项目：\n`);
  for (const item of toDelete) {
    const marker = item.isDir ? '📁' : '📄';
    const sizeInfo = item.size ? ` (${item.size})` : '';
    console.log(`  ${marker} ${item.label}${sizeInfo}`);
  }

  // 额外计算 freed 空间
  const readableItems = toDelete.filter(i => i.size);
  let totalBytes = 0;
  for (const item of readableItems) {
    if (item.size.endsWith('MB')) totalBytes += parseFloat(item.size) * 1024 * 1024;
    else if (item.size.endsWith('KB')) totalBytes += parseFloat(item.size) * 1024;
    else if (item.size.endsWith('B')) totalBytes += parseFloat(item.size);
  }

  if (totalBytes > 0) {
    const freed = totalBytes > 1024 * 1024
      ? `${(totalBytes / (1024 * 1024)).toFixed(1)} MB`
      : `${(totalBytes / 1024).toFixed(1)} KB`;
    console.log(`\n📦 预计释放: ${freed}`);
  }

  if (DRY_RUN) {
    console.log('\n🔍 [DRY RUN] 以上为预览内容，未执行任何删除操作。');
    console.log('  移除 --dry-run 后再执行清理。');
    return;
  }

  // 确认
  if (!FORCE) {
    const readline = require('readline');
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    const answer = await new Promise(resolve => {
      rl.question('\n⚠️  确认删除上述文件？(y/N) ', ans => { rl.close(); resolve(ans.trim().toLowerCase()); });
    });
    if (answer !== 'y' && answer !== 'yes') {
      console.log('已取消。');
      return;
    }
  }

  // 执行删除
  console.log('');
  let deletedCount = 0;
  let failedCount = 0;
  for (const item of toDelete) {
    if (item.isDir) {
      rmDirRecursive(item.path);
    } else {
      rmFile(item.path);
    }
    console.log(`  ✅ 已删除 ${item.label}`);
    deletedCount++;
  }

  console.log(`\n✨ 清理完成！共删除 ${deletedCount} 个项目${failedCount > 0 ? `，${failedCount} 个失败` : ''}。`);
}

main().catch(err => {
  console.error('清理过程中发生错误:', err.message);
  process.exit(1);
});
