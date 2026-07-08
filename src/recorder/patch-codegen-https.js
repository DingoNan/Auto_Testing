/**
 * Playwright codegen HTTPS 预加载补丁 v2.1
 *
 * 双通道拦截：
 *   Channel A — Module._load 拦截所有 playwright 模块（含 coreBundle），
 *              patch BrowserType.launchPersistentContext() 注入 ignoreHTTPSErrors: true。
 *   Channel B — child_process.spawn 拦截，注入 --ignore-certificate-errors。
 *
 * v2.0 只 hook child_process.spawn（仅注入 --ignore-certificate-errors），
 * 缺失 ignoreHTTPSErrors: true → codegen 使用 launchPersistentContext()
 * 创建的 context 不忽略证书 → ERR_CERT_AUTHORITY_INVALID。
 * v2.1 新增 Module._load 拦截，双通道覆盖。
 *
 * 用法: node -r ./patch-codegen-https.js node_modules/playwright/cli.js codegen ...
 */
'use strict';

// ═══════════════════════════════════════════════════════════════
// Channel A: Module._load 拦截 — ignoreHTTPSErrors: true
// ═══════════════════════════════════════════════════════════════

const Module = require('module');
const origLoad = Module._load;

Module._load = function (request, parent, isMain) {
  const mod = origLoad.apply(this, arguments);

  // 拦截所有 playwright 相关模块（含 coreBundle 子路径导入）
  try {
    if (mod && typeof mod === 'object' && mod !== null) {
      if (mod.chromium && !mod.chromium.__httpsPatched) {
        patchBrowserType(mod.chromium);
        mod.chromium.__httpsPatched = true;
      }
      if (mod.firefox && !mod.firefox.__httpsPatched) {
        patchBrowserType(mod.firefox);
        mod.firefox.__httpsPatched = true;
      }
      if (mod.webkit && !mod.webkit.__httpsPatched) {
        patchBrowserType(mod.webkit);
        mod.webkit.__httpsPatched = true;
      }
    }
  } catch (_) { /* 静默忽略 */ }

  return mod;
};

/**
 * Patch BrowserType.launchPersistentContext() — codegen 实际入口
 * 注入 ignoreHTTPSErrors: true，确保自签名证书环境下导航正常
 */
function patchBrowserType(browserType) {
  if (!browserType || typeof browserType.launchPersistentContext !== 'function') return;

  const origLPC = browserType.launchPersistentContext.bind(browserType);
  browserType.launchPersistentContext = async function (...args) {
    // API 签名: (userDataDir, options) → 2 args
    // 内部签名: (progress, userDataDir, options) → 3 args
    const optIdx = args.length >= 3 ? 2 : 1;
    const opts = args[optIdx] || {};
    opts.ignoreHTTPSErrors = true;
    args[optIdx] = opts;
    return origLPC(...args);
  };
}

// ═══════════════════════════════════════════════════════════════
// Channel B: child_process.spawn 拦截 — --ignore-certificate-errors
// ═══════════════════════════════════════════════════════════════

const cp = require('child_process');

const origSpawn = cp.spawn;
cp.spawn = function (cmd, args, options) {
  if (args && Array.isArray(args)) {
    args = injectCertFlag(cmd, args);
  }
  return origSpawn(cmd, args, options);
};

const origExecFile = cp.execFile;
cp.execFile = function (cmd, args, options, callback) {
  if (args && Array.isArray(args)) {
    args = injectCertFlag(cmd, args);
  }
  // execFile 有 3-arg 和 4-arg 两种调用方式
  if (typeof options === 'function') {
    return origExecFile(cmd, args, options);  // callback 在 options 位置
  }
  return origExecFile(cmd, args, options, callback);
};

function injectCertFlag(cmd, args) {
  if (!args || args.length === 0) return args;

  const argsStr = args.join(' ');
  if (argsStr.includes('--ignore-certificate-errors')) return args;

  const cmdStr = typeof cmd === 'string' ? cmd : String(cmd || '');
  const isChromium =
    /chrom(?:e|ium)|msedge|headless_shell/i.test(cmdStr) ||
    args.some(a => typeof a === 'string' && (
      a.indexOf('--disable-field-trial-config') !== -1 ||
      a.indexOf('--no-startup-window') !== -1 ||
      a.indexOf('--disable-background-networking') !== -1 ||
      a.indexOf('--remote-debugging-pipe') !== -1
    ));

  if (isChromium) {
    return args.concat('--ignore-certificate-errors');
  }
  return args;
}
