'use strict';
/**
 * src/reporter/compare-generator.js
 * 多次回放对比报告生成器
 *
 * 功能：
 * - 读取多个运行记录的 summary.json + steps.json
 * - 生成步骤级对比矩阵
 * - 稳定性分析（始终通过/间歇失败/始终失败）
 * - 回放概览对比表
 * - 不稳定步骤详情
 * - 每个回放的 Playwright 原生报告链接
 */
const fs = require('fs');
const path = require('path');

function escHtml(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function fmtMs(ms) {
  if (ms == null) return '-';
  if (ms < 1000) return ms + 'ms';
  if (ms < 60000) return (ms / 1000).toFixed(1) + 's';
  const m = Math.floor(ms / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  return `${m}m ${s}s`;
}

/**
 * 生成对比报告
 * @param {Array<{runDir:string, name:string}>} runs - 参与对比的运行记录
 * @param {string} outputDir - 输出目录
 * @param {string} scriptName - 脚本/测试名称（显示用）
 * @param {string} [scriptFilter] - 脚本文件名过滤（如 'TC-LOGIN-01-01.spec.ts'），为空则比较全部
 * @returns {string} 报告文件路径
 */
function generateCompareReport(runs, outputDir, scriptName, scriptFilter) {
  const loadedRuns = [];

  for (const run of runs) {
    const summaryPath = path.join(run.runDir, 'summary.json');
    const stepsPath = path.join(run.runDir, 'steps.json');

    if (!fs.existsSync(summaryPath)) continue;

    const summary = JSON.parse(fs.readFileSync(summaryPath, 'utf-8'));
    let stepsData = [];
    if (fs.existsSync(stepsPath)) {
      stepsData = JSON.parse(fs.readFileSync(stepsPath, 'utf-8'));
    }

    // 如果指定了脚本过滤，只保留匹配的测试数据
    if (scriptFilter) {
      summary.tests = summary.tests.filter(t => {
        const p = t.file.replace(/\\/g, '/');
        return p.endsWith('/' + scriptFilter.replace(/\\/g, '/')) || p.endsWith(scriptFilter.replace(/\\/g, '/'));
      });
      if (summary.tests.length === 0) continue; // 此运行不含该脚本，跳过

      stepsData = stepsData.filter(s => {
        const p = s.file.replace(/\\/g, '/');
        return p.endsWith('/' + scriptFilter.replace(/\\/g, '/')) || p.endsWith(scriptFilter.replace(/\\/g, '/'));
      });

      // 重新计算汇总
      const passCount = summary.tests.filter(t => t.status === 'passed').length;
      summary.passed = summary.tests.every(t => t.status === 'passed');

      // 重新计算步骤统计
      let totalSteps = 0, passedSteps = 0, failedSteps = 0;
      for (const s of stepsData) {
        if (s.steps) {
          for (const step of s.steps) {
            totalSteps++;
            if (step.status === 'passed') passedSteps++;
            else if (step.status === 'failed') failedSteps++;
          }
        }
      }
      summary.totals = {
        tests: summary.tests.length,
        passed: passCount,
        failed: summary.tests.length - passCount,
        steps: totalSteps,
        passedSteps,
        failedSteps,
      };

      // 重新计算失败根因（仅基于过滤后的测试）
      const filteredPatterns = {};
      summary.tests.forEach(t => {
        if (t.failureAnalysis) {
          Object.entries(t.failureAnalysis).forEach(([key, count]) => {
            filteredPatterns[key] = (filteredPatterns[key] || 0) + count;
          });
        }
      });
      summary.failurePatterns = filteredPatterns;
    }

    // 查找 Playwright 原生报告
    const pwReportDir = path.resolve(run.runDir, '..', '..', 'playwright-report');
    let pwNativeReport = null;
    if (fs.existsSync(path.join(pwReportDir, 'index.html'))) {
      pwNativeReport = path.join(pwReportDir, 'index.html');
    }

    loadedRuns.push({
      name: run.name || path.basename(run.runDir),
      runDir: run.runDir,
      summary,
      stepsData,
      pwNativeReport,
    });
  }

  if (loadedRuns.length === 0) {
    console.error('错误: 没有找到有效的回放记录');
    return null;
  }

  // 按步骤描述合并所有步骤
  // key = description, value = { desc, runs: { [runName]: { status, duration, error } } }
  const stepMap = new Map();
  for (const run of loadedRuns) {
    for (const testSteps of run.stepsData) {
      for (const step of (testSteps.steps || [])) {
        const key = step.title || `step-unknown`;
        if (!stepMap.has(key)) {
          stepMap.set(key, { desc: key, runs: {} });
        }
        stepMap.get(key).runs[run.name] = {
          status: step.status,
          duration: step.duration,
          error: step.error,
        };
      }
    }
  }

  // 稳定性分析
  const stability = { always: [], flaky: [], alwaysFail: [] };
  for (const [, entry] of stepMap) {
    const statuses = loadedRuns.map(r => entry.runs[r.name]?.status).filter(Boolean);
    const allPassed = statuses.every(s => s === 'passed');
    const allFailed = statuses.every(s => s === 'failed');
    if (allPassed) stability.always.push(entry);
    else if (allFailed) stability.alwaysFail.push(entry);
    else stability.flaky.push(entry);
  }

  const reportFile = path.join(outputDir, 'compare.html');
  const html = buildCompareHTML(loadedRuns, stepMap, stability, scriptName);
  fs.writeFileSync(reportFile, html, 'utf-8');
  return reportFile;
}

function buildCompareHTML(runs, stepMap, stability, scriptName) {
  const runHeaders = runs.map(r =>
    `<th class="run-col">${escHtml(r.name)}<br><small>${r.summary.passed ? '✓ 通过' : '✗ 失败'} | ${fmtMs(r.summary.duration)}</small></th>`
  ).join('');

  // 步骤对比矩阵
  const matrixRows = [];
  for (const [, entry] of stepMap) {
    const isFlaky = stability.flaky.includes(entry);
    const isAlwaysFail = stability.alwaysFail.includes(entry);
    let rowClass = '';
    if (isFlaky) rowClass = 'row-unstable';
    else if (isAlwaysFail) rowClass = 'row-fail';

    const cells = runs.map(r => {
      const data = entry.runs[r.name];
      if (!data) return '<td class="cell-miss">-</td>';
      const cls = data.status === 'passed' ? 'cell-pass' : data.status === 'failed' ? 'cell-fail' : 'cell-skip';
      const icon = data.status === 'passed' ? '✓' : data.status === 'failed' ? '✗' : '○';
      const dur = fmtMs(data.duration);
      const errHtml = data.error
        ? `<details class="cell-err"><summary>!</summary><pre>${escHtml(data.error.substring(0, 200))}</pre></details>`
        : '';
      return `<td class="${cls}"><span class="cell-icon">${icon}</span> <span class="cell-dur">${dur}</span>${errHtml}</td>`;
    }).join('');

    matrixRows.push(`<tr class="${rowClass}"><td class="col-desc">${escHtml(entry.desc)}</td>${cells}</tr>`);
  }

  // 回放概览对比
  const overviewRows = runs.map(r => {
    const s = r.summary;
    const totals = s.totals || {};
    const stepsTotal = totals.steps || 0;
    const stepsPassed = totals.passedSteps || 0;
    const stepsFailed = totals.failedSteps || 0;
    const rate = stepsTotal > 0 ? ((stepsPassed / stepsTotal) * 100).toFixed(1) : '0';

    const pwLink = r.pwNativeReport
      ? `<a class="pw-link" href="file:///${r.pwNativeReport.replace(/\\/g, '/')}" target="_blank" title="打开 Playwright 原生报告（含截图/视频/Trace）">📊 原生报告</a>`
      : '<span class="pw-link-none">-</span>';

    return `<tr>
      <td><strong>${escHtml(r.name)}</strong></td>
      <td><span class="badge ${s.passed ? 'b-pass' : 'b-fail'}">${s.passed ? 'PASSED' : 'FAILED'}</span></td>
      <td>${totals.tests || 0}</td>
      <td>${stepsTotal}</td>
      <td class="c-pass">${stepsPassed}</td>
      <td class="c-fail">${stepsFailed}</td>
      <td>${rate}%</td>
      <td>${fmtMs(s.duration || 0)}</td>
      <td>${new Date(s.timestamp).toLocaleString('zh-CN')}</td>
      <td>${pwLink}</td>
    </tr>`;
  }).join('\n');

  // 聚合所有失败根因
  const allPatterns = {};
  runs.forEach(r => {
    const patterns = r.summary.failurePatterns || {};
    Object.entries(patterns).forEach(([k, v]) => {
      allPatterns[k] = (allPatterns[k] || 0) + v;
    });
  });
  const patternLabels = {
    timeout: '⏱ 超时错误',
    locator: '🔍 定位器失败',
    strict: '⚠️ Strict Mode',
    navigation: '🧭 导航错误',
    iframe: '📦 iframe 问题',
    network: '🌐 网络错误',
    assertion: '✅ 断言失败',
    other: '❓ 其他',
  };

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>对比报告 - ${escHtml(scriptName)}</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: -apple-system, 'Segoe UI', Roboto, sans-serif; background: #f0f2f5; color: #1a1a2e; line-height: 1.6; }
  .container { max-width: 1400px; margin: 0 auto; padding: 24px; }

  .header { background: linear-gradient(135deg, #312e81 0%, #4f46e5 100%); color: #fff; padding: 28px 32px; border-radius: 12px; margin-bottom: 24px; }
  .header h1 { font-size: 22px; margin-bottom: 6px; }
  .header .meta { font-size: 13px; color: #c7d2fe; }

  .section { background: #fff; border-radius: 10px; padding: 24px; margin-bottom: 24px; box-shadow: 0 1px 4px rgba(0,0,0,0.08); }
  .section h2 { font-size: 18px; margin-bottom: 16px; color: #1e293b; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px; }

  .native-info { background: #eef2ff; border: 1px solid #c7d2fe; }
  .native-info p { font-size: 13px; color: #4338ca; }

  /* Overview table */
  .overview-table { width: 100%; border-collapse: collapse; font-size: 13px; }
  .overview-table th { background: #f8fafc; padding: 10px 12px; text-align: left; font-weight: 600; color: #475569; border-bottom: 2px solid #e2e8f0; }
  .overview-table td { padding: 8px 12px; border-bottom: 1px solid #f1f5f9; }
  .badge { display: inline-block; padding: 2px 12px; border-radius: 12px; font-size: 11px; font-weight: 700; }
  .b-pass { background: #d1fae5; color: #065f46; }
  .b-fail { background: #fee2e2; color: #991b1b; }
  .c-pass { color: #10b981; font-weight: 700; }
  .c-fail { color: #ef4444; font-weight: 700; }
  .pw-link { display: inline-block; padding: 3px 12px; background: #e0e7ff; color: #4338ca; border-radius: 6px; font-size: 12px; font-weight: 600; text-decoration: none; }
  .pw-link:hover { background: #c7d2fe; }
  .pw-link-none { color: #cbd5e1; }

  /* Stability cards */
  .stab-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 16px; margin-bottom: 24px; }
  .stab-card { border-radius: 10px; padding: 18px; text-align: center; }
  .stab-card .val { font-size: 36px; font-weight: 800; }
  .stab-card .lbl { font-size: 13px; margin-top: 4px; }
  .stab-stable { background: #ecfdf5; border: 1px solid #a7f3d0; }
  .stab-stable .val { color: #10b981; }
  .stab-stable .lbl { color: #065f46; }
  .stab-flaky { background: #fffbeb; border: 1px solid #fde68a; }
  .stab-flaky .val { color: #f59e0b; }
  .stab-flaky .lbl { color: #92400e; }
  .stab-fail { background: #fef2f2; border: 1px solid #fecaca; }
  .stab-fail .val { color: #ef4444; }
  .stab-fail .lbl { color: #991b1b; }

  /* Matrix table */
  .matrix-wrap { overflow-x: auto; }
  .matrix-table { width: 100%; border-collapse: collapse; font-size: 12px; }
  .matrix-table th { background: #f8fafc; padding: 10px 8px; text-align: center; font-weight: 600; color: #475569; border-bottom: 2px solid #e2e8f0; white-space: nowrap; }
  .matrix-table th small { font-weight: 400; color: #94a3b8; }
  .matrix-table td { padding: 6px 8px; border-bottom: 1px solid #f1f5f9; text-align: center; vertical-align: top; }
  .col-desc { text-align: left !important; font-size: 12px; max-width: 300px; word-break: break-all; color: #334155; }
  .run-col { min-width: 120px; }

  .cell-pass { background: #f0fdf4; }
  .cell-fail { background: #fef2f2; }
  .cell-skip { background: #f8fafc; }
  .cell-miss { background: #f1f5f9; color: #cbd5e1; }
  .cell-icon { font-weight: 800; }
  .cell-pass .cell-icon { color: #10b981; }
  .cell-fail .cell-icon { color: #ef4444; }
  .cell-dur { color: #64748b; font-size: 11px; font-family: 'Courier New', monospace; }

  .row-unstable { background: #fffbeb44; }
  .row-unstable td:first-child { border-left: 3px solid #f59e0b; font-weight: 600; color: #92400e; }
  .row-fail td:first-child { border-left: 3px solid #ef4444; font-weight: 600; color: #991b1b; }

  .cell-err { display: inline-block; position: relative; }
  .cell-err summary { cursor: pointer; color: #ef4444; font-size: 11px; font-weight: 700; }
  .cell-err pre { position: absolute; background: #fef2f2; border: 1px solid #fecaca; padding: 8px; font-size: 10px; color: #991b1b; border-radius: 4px; white-space: pre-wrap; max-width: 300px; z-index: 10; margin-top: 4px; left: 0; }

  /* Patterns */
  .patterns { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
  .pattern-item { background: #fef2f2; border: 1px solid #fecaca; border-radius: 6px; padding: 6px 12px; display: flex; align-items: center; gap: 6px; font-size: 12px; }
  .pattern-label { color: #991b1b; }
  .pattern-count { font-size: 16px; font-weight: 800; color: #dc2626; }

  .footer { text-align: center; padding: 20px; color: #94a3b8; font-size: 12px; }
</style>
</head>
<body>
<div class="container">
  <div class="header">
    <h1>回放对比报告 - ${escHtml(scriptName)}</h1>
    <div class="meta">共 ${runs.length} 次回放 | ${stepMap.size} 个步骤 | 生成时间: ${new Date().toLocaleString('zh-CN')}</div>
  </div>

  <div class="section native-info">
    <p>💡 <strong>查看截图 / 视频 / Trace：</strong>点击下方"详细报告"列的 📊 原生报告 链接，即可打开 Playwright 原生 HTML 报告，查看每次回放的完整截图、视频录像和 Trace 追踪。</p>
  </div>

  <div class="section">
    <h2>回放概览对比</h2>
    <table class="overview-table">
      <thead><tr>
        <th>回放</th><th>结果</th><th>测试数</th><th>总步骤</th><th>通过</th><th>失败</th><th>通过率</th><th>耗时</th><th>时间</th><th>详细报告</th>
      </tr></thead>
      <tbody>${overviewRows}</tbody>
    </table>

    ${Object.keys(allPatterns).length > 0 ? `
    <h3 style="margin-top:16px;font-size:14px;color:#475569;">汇总失败根因</h3>
    <div class="patterns">
      ${Object.entries(allPatterns).sort((a,b)=>b[1]-a[1]).map(([k,v]) =>
        `<div class="pattern-item"><span class="pattern-label">${patternLabels[k]||k}</span><span class="pattern-count">${v}</span></div>`
      ).join('\n')}
    </div>` : ''}
  </div>

  <div class="stab-cards">
    <div class="stab-card stab-stable">
      <div class="val">${stability.always.length}</div>
      <div class="lbl">始终通过（稳定）</div>
    </div>
    <div class="stab-card stab-flaky">
      <div class="val">${stability.flaky.length}</div>
      <div class="lbl">间歇失败（不稳定）</div>
    </div>
    <div class="stab-card stab-fail">
      <div class="val">${stability.alwaysFail.length}</div>
      <div class="lbl">始终失败（需修复）</div>
    </div>
  </div>

  <div class="section">
    <h2>步骤级对比矩阵</h2>
    <div class="matrix-wrap">
      <table class="matrix-table">
        <thead><tr><th>步骤描述</th>${runHeaders}</tr></thead>
        <tbody>${matrixRows.length > 0 ? matrixRows.join('\n') : '<tr><td colspan="99" style="text-align:center;padding:20px;color:#94a3b8;">无步骤数据</td></tr>'}</tbody>
      </table>
    </div>
  </div>

  ${stability.flaky.length > 0 ? `
  <div class="section">
    <h2>⚠️ 不稳定步骤详情（间歇失败）</h2>
    <table class="overview-table">
      <thead><tr><th>步骤</th><th>各次回放状态</th></tr></thead>
      <tbody>
        ${stability.flaky.map(entry => {
          const statusStr = runs.map(r => {
            const d = entry.runs[r.name];
            if (!d) return '';
            return `<span class="badge ${d.status === 'passed' ? 'b-pass' : 'b-fail'}">${escHtml(r.name)}: ${d.status}</span>`;
          }).join(' ');
          return `<tr><td>${escHtml(entry.desc)}</td><td>${statusStr}</td></tr>`;
        }).join('\n')}
      </tbody>
    </table>
  </div>` : ''}

  ${stability.alwaysFail.length > 0 ? `
  <div class="section">
    <h2>🔴 始终失败步骤（需修复）</h2>
    <table class="overview-table">
      <thead><tr><th>步骤</th><th>错误信息</th></tr></thead>
      <tbody>
        ${stability.alwaysFail.map(entry => {
          const firstErr = runs.map(r => entry.runs[r.name]?.error).find(Boolean);
          return `<tr><td>${escHtml(entry.desc)}</td><td><pre style="font-size:11px;color:#991b1b;white-space:pre-wrap;">${escHtml(firstErr || '')}</pre></td></tr>`;
        }).join('\n')}
      </tbody>
    </table>
  </div>` : ''}

  <div class="footer">
    Auto Testing v2.0 | 对比报告 | ${new Date().toLocaleString('zh-CN')}
  </div>
</div>
</body>
</html>`;
}

module.exports = { generateCompareReport };
