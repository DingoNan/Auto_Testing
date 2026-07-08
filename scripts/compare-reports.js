'use strict';
const fs = require('fs');
const path = require('path');

const baseDir = path.resolve(__dirname, '..');
const { generateCompareReport } = require(path.join(baseDir, 'src', 'reporter', 'compare-generator'));

const playbackReportsDir = path.join(baseDir, 'playback-reports');
if (!fs.existsSync(playbackReportsDir)) {
  console.log('❌ 未找到回放记录目录');
  process.exit(1);
}

const runDirs = fs.readdirSync(playbackReportsDir)
  .filter(d => d.startsWith('run-') && fs.statSync(path.join(playbackReportsDir, d)).isDirectory())
  .sort();

if (runDirs.length < 2) {
  console.log('❌ 需要至少 2 条回放记录（当前 ' + runDirs.length + ' 条）');
  process.exit(1);
}

// 扫描所有运行记录，提取每个脚本的出现次数
const scriptMap = new Map(); // basename -> { fullPath, runs: [{dir, name}] }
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
  } catch (e) {
    console.error('读取 ' + d + ' 的 summary.json 失败:', e.message);
  }
}

// 筛选至少出现在 2 次运行中的脚本
const candidates = [...scriptMap.entries()]
  .filter(([, v]) => v.runs.length >= 2)
  .sort(([a], [b]) => a.localeCompare(b));

if (candidates.length === 0) {
  console.log('⚠️ 没有找到在多轮回放中都出现过的脚本（每个脚本仅出现 1 次），无法对比');
  process.exit(1);
}

// 展示让用户选择
console.log('\n可对比的脚本（已出现在 ≥2 次回放中）:');
candidates.forEach(([name, info], i) => {
  console.log('  ' + (i + 1) + '. ' + name + '（' + info.runs.length + ' 次回放）');
  info.runs.forEach(r => console.log('       ' + path.basename(r.dir)));
});
console.log('');

const readline = require('readline').createInterface({
  input: process.stdin,
  output: process.stdout
});

readline.question('请选择要对比的脚本编号（输入 0 取消）: ', (answer) => {
  readline.close();
  const choice = parseInt(answer.trim(), 10);
  if (isNaN(choice) || choice < 1 || choice > candidates.length) {
    console.log('已取消');
    return;
  }

  const [selectedFile, selectedInfo] = candidates[choice - 1];
  const runs = selectedInfo.runs.map(r => ({
    runDir: r.dir,
    name: r.name,
  }));

  console.log('\n📊 正在生成对比报告：' + selectedFile + '（' + runs.length + ' 次回放）');
  const reportFile = generateCompareReport(runs, playbackReportsDir, selectedFile, selectedFile);
  if (reportFile) {
    console.log('\n📊 对比报告: ' + reportFile);
    console.log('正在打开报告...');
    require('child_process').exec('start "" "' + reportFile + '"');
  } else {
    console.log('❌ 生成对比报告失败');
  }
});
