'use strict';
/**
 * src/reporter/report-generator.js
 * 自定义 HTML 报告生成器
 *
 * 读取 summary.json + steps.json，生成包含以下内容的报告：
 * - 概览统计（总步骤、通过、失败、通过率、耗时）
 * - 截图缩略图画廊
 * - Playwright 原生报告链接
 * - 失败根因分析（超时/定位器/导航/iframe/Strict/网络/断言/其他）
 * - 步骤级明细表（#、状态、描述、耗时、错误详情）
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

function fmtTime(isoStr) {
  if (!isoStr) return '-';
  try {
    return new Date(isoStr).toLocaleString('zh-CN');
  } catch { return isoStr; }
}

/**
 * 从 summary.json + steps.json 生成 HTML 报告
 * @param {string} runDir - 运行结果目录（包含 summary.json, steps.json）
 * @param {string|null} pwReportDir - Playwright 原生报告目录
 * @returns {string} 报告文件路径
 */
function generateReport(runDir, pwReportDir) {
  const summaryPath = path.join(runDir, 'summary.json');
  const stepsPath = path.join(runDir, 'steps.json');

  if (!fs.existsSync(summaryPath)) {
    console.error(`错误: 未找到 summary.json (${summaryPath})`);
    return null;
  }

  const summary = JSON.parse(fs.readFileSync(summaryPath, 'utf-8'));
  let stepsData = [];
  if (fs.existsSync(stepsPath)) {
    stepsData = JSON.parse(fs.readFileSync(stepsPath, 'utf-8'));
  }

  // 收集截图（从 summary 的 attachments 中）
  const screenshots = [];
  const runDirAbsolute = path.resolve(runDir);
  (summary.tests || []).forEach(test => {
    (test.attachments || []).forEach(att => {
      if (att.contentType && att.contentType.startsWith('image/') && att.path) {
        screenshots.push({
          name: att.name || 'screenshot',
          path: att.path,
          testTitle: test.title,
          status: test.status,
        });
      }
    });
  });

  // 复制截图到报告目录的 screenshots/ 子目录，使报告自包含
  // 同时将路径转为相对路径
  const screenshotsDir = path.join(runDir, 'screenshots');
  if (screenshots.length > 0) {
    fs.mkdirSync(screenshotsDir, { recursive: true });
  }
  screenshots.forEach((shot, idx) => {
    if (shot.path) {
      const srcPath = shot.path;
      const ext = path.extname(srcPath) || '.png';
      const destName = `shot_${idx}${ext}`;
      const destPath = path.join(screenshotsDir, destName);
      let effectivePath = srcPath;
      try {
        fs.copyFileSync(srcPath, destPath);
        effectivePath = destPath;
      } catch (e) {
        // 如果截图文件不存在（已被清理），置空路径，用占位符显示
        effectivePath = '';
      }
      shot.path = effectivePath ? path.relative(runDirAbsolute, effectivePath).replace(/\\/g, '/') : '';
    }
  });

  // 检查 Playwright 原生报告
  let nativeRelativePath = null;
  if (pwReportDir) {
    const nativeIndex = path.join(pwReportDir, 'index.html');
    if (fs.existsSync(nativeIndex)) {
      nativeRelativePath = path.relative(runDirAbsolute, nativeIndex).replace(/\\/g, '/');
    }
  }

  // 构建 HTML（传入相对路径）
  const html = buildHTML(summary, stepsData, screenshots, nativeRelativePath);
  const reportFile = path.join(runDir, 'report.html');
  fs.writeFileSync(reportFile, html, 'utf-8');
  return reportFile;
}

function buildHTML(summary, stepsData, screenshots, nativeRelativePath) {
  const totals = summary.totals || {};
  const tests = summary.tests || [];
  const patterns = summary.failurePatterns || {};

  const totalTests = totals.tests || 0;
  const passedTests = totals.passed || 0;
  const failedTests = totals.failed || 0;
  const totalSteps = totals.steps || 0;
  const passedSteps = totals.passedSteps || 0;
  const failedSteps = totals.failedSteps || 0;
  const passRate = totalSteps > 0 ? ((passedSteps / totalSteps) * 100).toFixed(1) : '100.0';
  const duration = summary.duration || 0;
  const isPassed = summary.passed || false;

  // 失败根因标签
  const patternLabels = {
    timeout: '⏱ 超时错误',
    locator: '🔍 定位器失败',
    strict: '⚠️ Strict Mode 冲突',
    navigation: '🧭 导航/页面关闭',
    iframe: '📦 iframe 问题',
    network: '🌐 网络错误',
    assertion: '✅ 断言失败',
    other: '❓ 其他错误',
  };

  const patternEntries = Object.entries(patterns)
    .sort((a, b) => b[1] - a[1]);

  const patternHtml = patternEntries.length > 0 ? `
  <div class="section">
    <h2>失败根因分析</h2>
    <div class="patterns">
      ${patternEntries.map(([k, v]) =>
        `<div class="pattern-item"><span class="pattern-label">${patternLabels[k] || k}</span><span class="pattern-count">${v}</span></div>`
      ).join('\n')}
    </div>
  </div>` : '';

  // 截图画廊
  const screenshotGallery = screenshots.length > 0 ? `
  <div class="section">
    <h2>📸 过程截图 (${screenshots.length})</h2>
    <div class="screenshots-grid">
      ${screenshots.map((shot, i) => {
        if (!shot.path) {
          return `<div class="shot-card ${shot.status}">
          <div class="shot-placeholder">📷 ${escHtml(shot.name)}</div>
          <div class="shot-label">
            <span>${escHtml(shot.name)}</span>
            <span class="shot-status">${shot.status === 'passed' ? '✓' : '✗'}</span>
          </div>
        </div>`;
        }
        const relPath = shot.path.split('/').map(s => encodeURIComponent(s)).join('/');
        return `<div class="shot-card ${shot.status}">
          <a href="${relPath}" target="_blank">
            <img src="${relPath}" alt="${escHtml(shot.name)}" loading="lazy" onerror="this.parentElement.innerHTML='<div class=shot-placeholder>📷 ${escHtml(shot.name)}</div>'">
          </a>
          <div class="shot-label">
            <span>${escHtml(shot.name)}</span>
            <span class="shot-status">${shot.status === 'passed' ? '✓' : '✗'}</span>
          </div>
        </div>`;
      }).join('\n')}
    </div>
  </div>` : '';

  // Playwright 原生报告链接
  const nativeSection = nativeRelativePath ? `
  <div class="section native-report-banner">
    <div class="native-report-content">
      <div class="native-report-icon">📊</div>
      <div class="native-report-text">
        <h3>Playwright 原生 HTML 报告</h3>
        <p>包含 <strong>过程截图、视频录像（.webm）、Trace 追踪</strong> 等完整回放信息，支持逐步查看操作详情。</p>
      </div>
      <a class="native-report-btn" href="${nativeRelativePath.split('/').map(s => encodeURIComponent(s)).join('/')}" target="_blank">打开原生报告</a>
    </div>
  </div>` : '';

  // 每个测试的步骤表
  const testsHtml = tests.map((test, testIdx) => {
    const testStepsData = stepsData.find(s => s.title === test.title && s.file === test.file);
    const steps = testStepsData?.steps || [];
    const testFailedCount = test.failedSteps || 0;

    const stepRows = steps.length > 0 ? steps.map((s, i) => {
      const statusClass = s.status === 'passed' ? 'st-pass' : s.status === 'failed' ? 'st-fail' : 'st-skip';
      const statusIcon = s.status === 'passed' ? '✓' : s.status === 'failed' ? '✗' : '○';
      const desc = escHtml(s.title);
      const errHtml = s.error
        ? `<details class="err-detail"><summary>查看错误</summary><pre>${escHtml(s.error)}</pre></details>`
        : '';

      return `<tr class="${statusClass}">
        <td class="col-num">${i + 1}</td>
        <td class="col-status"><span class="badge ${statusClass}">${statusIcon} ${s.status}</span></td>
        <td class="col-desc"><span class="step-cat">动作</span>${desc}</td>
        <td class="col-dur">${fmtMs(s.duration)}</td>
        <td class="col-err">${errHtml}</td>
      </tr>`;
    }).join('\n') : '<tr><td colspan="5" class="no-steps">该测试未捕获到步骤级数据</td></tr>';

    const testResultBadge = test.status === 'passed' ? 'pass' : test.status === 'failed' ? 'fail' : 'skip';

    return `
    <div class="test-card ${testResultBadge}">
      <div class="test-header">
        <span class="test-badge ${testResultBadge}">${test.status === 'passed' ? '✓ 通过' : test.status === 'failed' ? '✗ 失败' : '○ 跳过'}</span>
        <span class="test-title">${escHtml(test.title)}</span>
        <span class="test-meta">
          <span>${test.totalSteps || 0} 步</span>
          ${testFailedCount > 0 ? `<span class="test-fail-count">${testFailedCount} 失败</span>` : ''}
          <span>${fmtMs(test.duration || 0)}</span>
        </span>
        <span class="test-toggle">▼</span>
      </div>
      <div class="test-body">
        <table class="step-table">
          <thead><tr><th>#</th><th>状态</th><th>步骤描述</th><th>耗时</th><th>错误</th></tr></thead>
          <tbody>${stepRows}</tbody>
        </table>
        ${test.error ? `<div class="test-error"><strong>测试级错误:</strong><pre>${escHtml(test.error)}</pre></div>` : ''}
        ${test.failureAnalysis && Object.keys(test.failureAnalysis).length > 0 ? `
          <div class="test-failure-analysis">
            <strong>本测试失败分类:</strong>
            ${Object.entries(test.failureAnalysis).map(([k, v]) => `<span class="fa-item">${patternLabels[k] || k}: ${v}</span>`).join('')}
          </div>` : ''}
      </div>
    </div>`;
  }).join('\n');

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>测试报告 - ${escHtml(summary.runName || '')}</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: -apple-system, 'Segoe UI', Roboto, sans-serif; background: #f0f2f5; color: #1a1a2e; line-height: 1.6; }
  .container { max-width: 1200px; margin: 0 auto; padding: 24px; }

  /* Header */
  .header { background: linear-gradient(135deg, #1e293b 0%, #334155 100%); color: #fff; padding: 28px 32px; border-radius: 12px; margin-bottom: 24px; }
  .header h1 { font-size: 22px; margin-bottom: 8px; display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  .header .meta { font-size: 13px; color: #94a3b8; display: flex; flex-wrap: wrap; gap: 16px; }
  .header .result-badge { display: inline-block; padding: 3px 14px; border-radius: 20px; font-size: 13px; font-weight: 700; }
  .result-badge.pass { background: #10b981; color: #fff; }
  .result-badge.fail { background: #ef4444; color: #fff; }

  /* Stats Cards */
  .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 12px; margin-bottom: 24px; }
  .stat-card { background: #fff; border-radius: 10px; padding: 18px; box-shadow: 0 1px 4px rgba(0,0,0,0.08); text-align: center; }
  .stat-card .val { font-size: 32px; font-weight: 800; }
  .stat-card .lbl { font-size: 12px; color: #64748b; margin-top: 2px; }
  .stat-card.c-pass .val { color: #10b981; }
  .stat-card.c-fail .val { color: #ef4444; }
  .stat-card.c-rate .val { color: #6366f1; }
  .stat-card.c-time .val { color: #f59e0b; font-size: 24px; }
  .stat-card.c-tests .val { color: #3b82f6; }

  /* Progress bar */
  .progress { height: 8px; background: #e2e8f0; border-radius: 4px; overflow: hidden; margin-bottom: 24px; }
  .progress-bar { height: 100%; border-radius: 4px; transition: width 0.6s; }
  .progress-bar.pass { background: linear-gradient(90deg, #10b981, #34d399); }
  .progress-bar.fail { background: linear-gradient(90deg, #ef4444, #f87171); }

  /* Section */
  .section { background: #fff; border-radius: 10px; padding: 24px; margin-bottom: 24px; box-shadow: 0 1px 4px rgba(0,0,0,0.08); }
  .section h2 { font-size: 18px; margin-bottom: 16px; color: #1e293b; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px; }

  /* Failure patterns */
  .patterns { display: flex; flex-wrap: wrap; gap: 12px; }
  .pattern-item { background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; padding: 10px 16px; display: flex; align-items: center; gap: 10px; }
  .pattern-label { font-size: 13px; color: #991b1b; }
  .pattern-count { font-size: 20px; font-weight: 800; color: #dc2626; }

  /* Native report banner */
  .native-report-banner { background: linear-gradient(135deg, #4338ca 0%, #6366f1 100%); color: #fff; }
  .native-report-content { display: flex; align-items: center; gap: 20px; flex-wrap: wrap; }
  .native-report-icon { font-size: 40px; }
  .native-report-text { flex: 1; min-width: 200px; }
  .native-report-text h3 { font-size: 16px; margin-bottom: 4px; color: #fff; }
  .native-report-text p { font-size: 13px; color: #c7d2fe; margin: 0; }
  .native-report-btn { display: inline-block; padding: 10px 24px; background: #fff; color: #4338ca; border-radius: 8px; font-weight: 700; font-size: 14px; text-decoration: none; white-space: nowrap; transition: transform 0.15s, box-shadow 0.15s; }
  .native-report-btn:hover { transform: translateY(-1px); box-shadow: 0 4px 12px rgba(0,0,0,0.2); }

  /* Screenshot gallery */
  .screenshots-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 12px; }
  .shot-card { border-radius: 8px; overflow: hidden; background: #f8fafc; border: 1px solid #e2e8f0; }
  .shot-card.passed { border-color: #a7f3d0; }
  .shot-card.failed { border-color: #fecaca; }
  .shot-card img { width: 100%; height: 140px; object-fit: cover; display: block; }
  .shot-placeholder { width: 100%; height: 140px; display: flex; align-items: center; justify-content: center; font-size: 32px; background: #f1f5f9; color: #94a3b8; }
  .shot-label { padding: 6px 8px; font-size: 11px; color: #475569; display: flex; justify-content: space-between; }
  .shot-status { font-weight: 700; }
  .shot-card.passed .shot-status { color: #10b981; }
  .shot-card.failed .shot-status { color: #ef4444; }

  /* Test Cards */
  .test-card { background: #fff; border-radius: 10px; margin-bottom: 16px; box-shadow: 0 1px 4px rgba(0,0,0,0.08); overflow: hidden; border-left: 4px solid #e2e8f0; }
  .test-card.pass { border-left-color: #10b981; }
  .test-card.fail { border-left-color: #ef4444; }
  .test-card.skip { border-left-color: #94a3b8; }

  .test-header { display: flex; align-items: center; gap: 12px; padding: 14px 20px; cursor: pointer; user-select: none; transition: background 0.15s; }
  .test-header:hover { background: #f8fafc; }
  .test-badge { display: inline-block; padding: 2px 10px; border-radius: 12px; font-size: 11px; font-weight: 700; white-space: nowrap; }
  .test-badge.pass { background: #d1fae5; color: #065f46; }
  .test-badge.fail { background: #fee2e2; color: #991b1b; }
  .test-badge.skip { background: #f1f5f9; color: #64748b; }
  .test-title { flex: 1; font-size: 14px; font-weight: 600; color: #1e293b; }
  .test-meta { display: flex; gap: 10px; font-size: 12px; color: #64748b; align-items: center; }
  .test-fail-count { color: #ef4444; font-weight: 700; }
  .test-toggle { color: #94a3b8; font-size: 12px; transition: transform 0.2s; }

  .test-body { padding: 0 20px 20px; }
  .test-body.collapsed { display: none; }

  /* Step table */
  .step-table { width: 100%; border-collapse: collapse; font-size: 13px; }
  .step-table th { background: #f8fafc; padding: 10px 12px; text-align: left; font-weight: 600; color: #475569; border-bottom: 2px solid #e2e8f0; }
  .step-table td { padding: 8px 12px; border-bottom: 1px solid #f1f5f9; vertical-align: top; }
  .step-table tr:hover { background: #f8fafc; }
  .col-num { width: 40px; text-align: center; color: #94a3b8; font-weight: 600; }
  .col-status { width: 90px; }
  .col-dur { width: 80px; text-align: right; font-family: 'Courier New', monospace; color: #64748b; }
  .col-err { width: 200px; }
  .no-steps { text-align: center; color: #94a3b8; padding: 20px !important; }
  .badge { display: inline-block; padding: 2px 10px; border-radius: 12px; font-size: 11px; font-weight: 700; }
  .st-pass .badge { background: #d1fae5; color: #065f46; }
  .st-fail .badge { background: #fee2e2; color: #991b1b; }
  .st-skip .badge { background: #f1f5f9; color: #64748b; }
  .step-cat { display: inline-block; padding: 1px 6px; border-radius: 3px; font-size: 10px; background: #e0e7ff; color: #4338ca; margin-right: 4px; }

  /* Error detail */
  .err-detail { margin-top: 2px; }
  .err-detail summary { cursor: pointer; color: #ef4444; font-size: 12px; }
  .err-detail pre { background: #fef2f2; border-left: 3px solid #ef4444; padding: 8px 12px; margin-top: 4px; font-size: 11px; color: #991b1b; border-radius: 4px; white-space: pre-wrap; word-break: break-all; max-height: 150px; overflow-y: auto; }

  .test-error { margin-top: 12px; padding: 10px 14px; background: #fef2f2; border-left: 3px solid #ef4444; border-radius: 4px; }
  .test-error pre { margin-top: 6px; font-size: 11px; color: #991b1b; white-space: pre-wrap; word-break: break-all; max-height: 200px; overflow-y: auto; }

  .test-failure-analysis { margin-top: 8px; display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
  .test-failure-analysis strong { font-size: 12px; color: #475569; }
  .fa-item { display: inline-block; padding: 2px 8px; border-radius: 4px; font-size: 11px; background: #fef2f2; color: #991b1b; border: 1px solid #fecaca; }

  /* Footer */
  .footer { text-align: center; padding: 20px; color: #94a3b8; font-size: 12px; }

  /* Compare link */
  .compare-link { display: inline-block; padding: 8px 20px; background: #6366f1; color: #fff; border-radius: 8px; font-size: 13px; font-weight: 600; text-decoration: none; margin-bottom: 16px; }
  .compare-link:hover { background: #4f46e5; }

  @media (max-width: 768px) {
    .stats { grid-template-columns: repeat(2, 1fr); }
    .native-report-content { flex-direction: column; text-align: center; }
  }
</style>
</head>
<body>
<div class="container">
  <div class="header">
    <h1>
      <span class="result-badge ${isPassed ? 'pass' : 'fail'}">${isPassed ? '全部通过' : '存在失败'}</span>
      ${escHtml(summary.runName || '测试报告')}
    </h1>
    <div class="meta">
      <span>运行: ${fmtTime(summary.timestamp)}</span>
      <span>耗时: ${fmtMs(duration)}</span>
      <span>测试数: ${totalTests}</span>
    </div>
  </div>

  <div class="stats">
    <div class="stat-card c-tests"><div class="val">${totalTests}</div><div class="lbl">测试用例</div></div>
    <div class="stat-card c-pass"><div class="val">${passedTests}</div><div class="lbl">通过</div></div>
    <div class="stat-card c-fail"><div class="val">${failedTests}</div><div class="lbl">失败</div></div>
    <div class="stat-card c-rate"><div class="val">${totalSteps > 0 ? passRate : '-'}%</div><div class="lbl">步骤通过率</div></div>
    <div class="stat-card c-time"><div class="val">${fmtMs(duration)}</div><div class="lbl">总耗时</div></div>
  </div>

  <div class="progress">
    <div class="progress-bar ${isPassed ? 'pass' : 'fail'}" style="width:${passRate}%"></div>
  </div>

  ${nativeSection}

  ${screenshotGallery}

  ${patternHtml}

  <div class="section">
    <h2>步骤明细</h2>
    ${testsHtml}
  </div>

  <div class="footer">
    Auto Testing v2.0 | 生成时间: ${new Date().toLocaleString('zh-CN')}
  </div>
</div>
<script>
// 测试折叠功能
document.querySelectorAll('.test-header').forEach(h => {
  h.addEventListener('click', function() {
    const body = this.nextElementSibling;
    body.classList.toggle('collapsed');
    const toggle = this.querySelector('.test-toggle');
    toggle.textContent = body.classList.contains('collapsed') ? '▶' : '▼';
  });
});
</script>
</body>
</html>`;
}

module.exports = { generateReport };
