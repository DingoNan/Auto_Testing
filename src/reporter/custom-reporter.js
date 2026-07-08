'use strict';
const fs = require('fs');
const path = require('path');
/**
 * src/reporter/custom-reporter.js
 * 自定义 Playwright Reporter
 *
 * 功能：
 * - 捕获步骤级明细（每个 click/fill/goto 的状态和耗时）
 * - 失败根因自动分类（超时/定位器失败/导航错误/iframe/Strict模式/其他）
 * - 提取截图/视频/Trace 附件路径
 * - 生成 summary.json + steps.json 供报告生成器使用
 *
 * Playwright Reporter API 文档：
 * https://playwright.dev/docs/api/class-reporter
 */
class CustomReporter {
  constructor(options) {
    this.results = [];
    this.testMap = new Map();  // testId → { steps, stepStack, ... }

    // 从 options 中读取配置
    this.outputDir = options.outputDir || './playback-reports';
    this.runName = options.runName || `run-${Date.now()}`;
    this.runDir = path.resolve(this.outputDir, this.runName);
    this.screenshotsDir = path.join(this.runDir, 'screenshots');
  }

  /**
   * 获取或创建测试数据（按 test.id 隔离，支持并行执行）
   */
  _getTestData(test) {
    if (!this.testMap.has(test.id)) {
      this.testMap.set(test.id, {
        testId: test.id,
        title: test.title,
        file: test.location.file,
        line: test.location.line,
        column: test.location.column,
        tags: test.tags || [],
        startTime: new Date(),
        steps: [],
        stepStack: [],
        attachments: [],
        status: 'unknown',
        duration: 0,
      });
    }
    return this.testMap.get(test.id);
  }

  /**
   * 测试开始时初始化
   */
  onTestBegin(test) {
    // 初始化或重置测试数据
    const testData = this._getTestData(test);
    testData.steps = [];
    testData.stepStack = [];
    testData.attachments = [];
    testData.startTime = new Date();
  }

  /**
   * 步骤开始时记录
   * 只捕获 Playwright API 调用层级（pw:api）
   */
  onStepBegin(test, result, step) {
    // 只跟踪 pw:api 层级的步骤（page.click, page.fill, page.goto 等）
    if (step.category === 'pw:api') {
      const testData = this._getTestData(test);
      testData.stepStack.push({
        title: step.title,
        category: step.category,
        startTime: step.startTime,
        location: step.location,
        hasError: false,
        error: null,
      });
    }
  }

  /**
   * 步骤结束时记录
   */
  onStepEnd(test, result, step) {
    if (step.category !== 'pw:api') return;

    const testData = this._getTestData(test);
    const stack = testData.stepStack;
    if (stack.length === 0) return;

    const stepData = stack.pop();
    if (!stepData) return;

    // 判断是否应忽略内部步骤（比如 toHaveURL 的底层 expect 调用）
    const ignorePatterns = [
      'expect.toHaveURL',
      'expect.toBe',
      'expect.toEqual',
      'expect.toContain',
      'expect.toBeTruthy',
      'expect.toBeVisible',
      'expect.toBeHidden',
      'expect.toBeEnabled',
      'expect.toBeDisabled',
      'expect.not',
      'page.waitForLoadState',
      'page.waitForTimeout',
      'page.waitForFunction',
      'page.waitForSelector',
      'page.waitForNavigation',
    ];
    const isIgnore = ignorePatterns.some(p => step.title.includes(p));

    if (!isIgnore) {
      testData.steps.push({
        title: stepData.title,
        category: stepData.category,
        duration: step.duration,
        startTime: stepData.startTime,
        status: step.error ? 'failed' : 'passed',
        error: step.error ? step.error.message : null,
        location: stepData.location,
      });
    }
  }

  /**
   * 测试结束时收集结果
   */
  onTestEnd(test, result) {
    const fs = require('fs');
    const path = require('path');
    const testData = this.testMap.get(test.id);
    if (!testData) return;

    const endTime = new Date();

    // 收集附件并将截图复制到报告目录（防止 test-results 被后续批次清理）
    const attachments = (result.attachments || []).map(a => {
      if (a.path && a.contentType && a.contentType.startsWith('image/')) {
        try {
          fs.mkdirSync(this.screenshotsDir, { recursive: true });
          const ext = path.extname(a.path) || '.png';
          const safeId = String(test.id).replace(/[^a-zA-Z0-9_-]/g, '_');
          const retryTag = result.retry ? `_retry${result.retry}` : '';
          const tsTag = `_${Date.now()}`;
          const destName = `${safeId}${retryTag}${tsTag}${ext}`;
          const destPath = path.join(this.screenshotsDir, destName);
          fs.copyFileSync(a.path, destPath);
          return { name: a.name, path: destPath, contentType: a.contentType };
        } catch (e) {
          // 复制失败，保持原始路径
        }
      }
      return { name: a.name, path: a.path, contentType: a.contentType, body: a.body };
    });

    // 错误信息
    let errorMessage = null;
    let errorStack = null;
    if (result.error) {
      errorMessage = result.error.message;
      errorStack = result.error.stack;
    }

    testData.status = result.status;
    testData.duration = result.duration;
    testData.endTime = endTime;
    testData.attachments = attachments;
    testData.error = errorMessage;
    testData.errorStack = errorStack;
    testData.retry = result.retry;
    testData.workerIndex = result.workerIndex;

    // 统计
    const steps = testData.steps;
    testData.summary = {
      totalSteps: steps.length,
      passedSteps: steps.filter(s => s.status === 'passed').length,
      failedSteps: steps.filter(s => s.status === 'failed').length,
    };

    // 失败根因分析
    testData.failureAnalysis = analyzeFailures(steps, errorMessage);

    this.results.push(testData);
    this.testMap.delete(test.id);
  }

  /**
   * 所有测试完成时写入文件
   */
  onEnd() {
    const runDir = path.resolve(this.outputDir, this.runName);
    fs.mkdirSync(runDir, { recursive: true });

    // ════════════════════════════════════════════════════════════
    // 去重：Playwright retry 机制导致同一用例产生多条记录
    // 对于同一测试（title + file 唯一标识），只保留最后一次尝试的结果
    // （retry 次数越大越接近最终状态）
    // ════════════════════════════════════════════════════════════
    const seen = new Map();
    for (const t of this.results) {
      const key = t.title + '|||' + t.file;
      // 后出现的覆盖先出现的（retry 的最终结果）
      seen.set(key, t);
    }
    if (seen.size < this.results.length) {
      const dupCount = this.results.length - seen.size;
      console.log(`[去重] 检测到 ${dupCount} 条重试重复记录，已合并为 ${seen.size} 条`);
    }
    this.results = [...seen.values()];

    // 构建当前批次的摘要
    const currentSummary = this._buildSummary(runDir);
    const currentStepsData = this.results.map(r => ({
      testId: r.testId,
      title: r.title,
      file: r.file,
      status: r.status,
      duration: r.duration,
      error: r.error,
      steps: r.steps,
      failureAnalysis: r.failureAnalysis,
    }));

    // ======== 追加模式：合并已有数据（支持多批次写入同一目录）========
    const summaryPath = path.join(runDir, 'summary.json');
    let existingTests = [];
    let existingSummary = null;
    if (fs.existsSync(summaryPath)) {
      try {
        existingSummary = JSON.parse(fs.readFileSync(summaryPath, 'utf-8'));
        existingTests = existingSummary.tests || [];
      } catch (e) { /* 损坏则覆盖 */ }
    }

    const stepsPath = path.join(runDir, 'steps.json');
    let existingSteps = [];
    if (fs.existsSync(stepsPath)) {
      try {
        existingSteps = JSON.parse(fs.readFileSync(stepsPath, 'utf-8'));
      } catch (e) {}
    }

    // 合并所有测试数据（去重：保留最后一次结果）
    const mergeMap = new Map();
    for (const t of [...existingTests, ...currentSummary.tests]) {
      const key = t.title + '|||' + (t.file || '');
      mergeMap.set(key, t);
    }
    const allTests = [...mergeMap.values()];
    const allSteps = [...existingSteps, ...currentStepsData];

    // 重新计算汇总统计
    const totalTests = allTests.length;
    const passedTests = allTests.filter(t => t.status === 'passed').length;
    const failedTests = allTests.filter(t => t.status === 'failed').length;
    const skippedTests = allTests.filter(t => t.status === 'skipped').length;
    const totalSteps = allTests.reduce((sum, t) => sum + (t.totalSteps || 0), 0);
    const passedSteps = allTests.reduce((sum, t) => sum + (t.passedSteps || 0), 0);
    const failedSteps = allTests.reduce((sum, t) => sum + (t.failedSteps || 0), 0);
    const totalDuration = allTests.reduce((sum, t) => sum + (t.duration || 0), 0);

    // 聚合所有失败根因
    const allPatterns = {};
    allTests.forEach(t => {
      if (t.failureAnalysis) {
        Object.entries(t.failureAnalysis).forEach(([key, count]) => {
          allPatterns[key] = (allPatterns[key] || 0) + count;
        });
      }
    });

    const startTime = existingSummary ? existingSummary.timestamp : currentSummary.timestamp;
    const endTime = currentSummary.timestamp;

    const mergedSummary = {
      runName: this.runName,
      timestamp: startTime,
      endTime: endTime,
      duration: totalDuration,
      passed: failedTests === 0,
      exitCode: failedTests > 0 ? 1 : 0,
      tests: allTests,
      totals: {
        tests: totalTests,
        passed: passedTests,
        failed: failedTests,
        skipped: skippedTests,
        steps: totalSteps,
        passedSteps,
        failedSteps,
      },
      failurePatterns: allPatterns,
    };

    fs.writeFileSync(summaryPath, JSON.stringify(mergedSummary, null, 2), 'utf-8');
    fs.writeFileSync(stepsPath, JSON.stringify(allSteps, null, 2), 'utf-8');

    console.log(`\n📊 自定义报告已更新: ${runDir} (共 ${allTests.length} 个测试)`);
    const pwReportIndex = path.resolve(this.outputDir, '..', 'playwright-report', 'index.html');
    if (fs.existsSync(pwReportIndex)) {
      console.log(`📋 Playwright 原生报告: ${pwReportIndex}`);
    }
  }

  /**
   * 构建报告摘要
   */
  _buildSummary(runDir) {
    const tests = this.results;
    const totalTests = tests.length;
    const passedTests = tests.filter(t => t.status === 'passed').length;
    const failedTests = tests.filter(t => t.status === 'failed').length;
    const skippedTests = tests.filter(t => t.status === 'skipped').length;
    const totalSteps = tests.reduce((sum, t) => sum + (t.summary?.totalSteps || 0), 0);
    const passedSteps = tests.reduce((sum, t) => sum + (t.summary?.passedSteps || 0), 0);
    const failedSteps = tests.reduce((sum, t) => sum + (t.summary?.failedSteps || 0), 0);
    const totalDuration = tests.reduce((sum, t) => sum + (t.duration || 0), 0);
    const startTime = tests.length > 0 ? tests[0].startTime : new Date();
    const endTime = tests.length > 0 ? tests[tests.length - 1].endTime : new Date();

    // 聚合失败根因
    const allPatterns = {};
    tests.forEach(t => {
      if (t.failureAnalysis) {
        Object.entries(t.failureAnalysis).forEach(([key, count]) => {
          allPatterns[key] = (allPatterns[key] || 0) + count;
        });
      }
    });

    return {
      runName: this.runName,
      timestamp: startTime.toISOString(),
      endTime: endTime.toISOString(),
      duration: totalDuration,
      passed: failedTests === 0,
      exitCode: failedTests > 0 ? 1 : 0,

      tests: tests.map(t => ({
        title: t.title,
        file: t.file,
        status: t.status,
        duration: t.duration,
        error: t.error,
        totalSteps: t.summary?.totalSteps || 0,
        passedSteps: t.summary?.passedSteps || 0,
        failedSteps: t.summary?.failedSteps || 0,
        attachments: (t.attachments || []).map(a => ({
          name: a.name,
          path: a.path,
          contentType: a.contentType,
        })),
        failureAnalysis: t.failureAnalysis,
      })),

      totals: {
        tests: totalTests,
        passed: passedTests,
        failed: failedTests,
        skipped: skippedTests,
        steps: totalSteps,
        passedSteps,
        failedSteps,
      },

      failurePatterns: allPatterns,
    };
  }
}

/**
 * 失败根因分类
 * @param {Array} steps - 步骤列表
 * @param {string|null} errorMessage - 测试级错误消息
 * @returns {Object} 分类统计
 */
function analyzeFailures(steps, errorMessage) {
  const patterns = {};

  // 分析每个失败步骤
  const failedSteps = steps.filter(s => s.status === 'failed');
  failedSteps.forEach(s => {
    const err = s.error || '';
    classifyError(err, patterns);
  });

  // 分析测试级错误
  if (errorMessage) {
    classifyError(errorMessage, patterns);
  }

  return patterns;
}

/**
 * 对单个错误消息进行分类
 */
function classifyError(err, patterns) {
  if (/timeout|timed out|TimeoutError/i.test(err)) {
    patterns.timeout = (patterns.timeout || 0) + 1;
  } else if (/strict mode violation/i.test(err)) {
    patterns.strict = (patterns.strict || 0) + 1;
  } else if (/locator|not found|waiting for.*selector|No element/i.test(err)) {
    patterns.locator = (patterns.locator || 0) + 1;
  } else if (/navigation|page.*closed|Target closed|detached/i.test(err)) {
    patterns.navigation = (patterns.navigation || 0) + 1;
  } else if (/iframe|frame/i.test(err)) {
    patterns.iframe = (patterns.iframe || 0) + 1;
  } else if (/net::|net_error|ECONNREFUSED|ENOTFOUND/i.test(err)) {
    patterns.network = (patterns.network || 0) + 1;
  } else if (/assertion|expect|toEqual|toContain|toBeVisible/i.test(err)) {
    patterns.assertion = (patterns.assertion || 0) + 1;
  } else {
    patterns.other = (patterns.other || 0) + 1;
  }
}

module.exports = CustomReporter;
