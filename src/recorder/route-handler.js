/**
 * route-handler.js — Vue 3 SPA 路由导航录制适配
 *
 * 处理 framework-web 的 Vue Router (createWebHistory) 导航录制。
 * 自动捕获路由切换并生成适当的 Playwright navigation/waitForURL 代码。
 *
 * Task 7 — Vue 3 SPA 路由导航录制适配
 */

const path = require('path');
const fs = require('fs');

// ═══════════════════════════════════════════════════════════════
// framework-web 路由特征
// ═══════════════════════════════════════════════════════════════

/**
 * framework-web 已知路由映射
 * key: 路由 path, value: 功能描述
 */
const KNOWN_ROUTES = {
  '/home-menu': '首页菜单',
  '/home': '首页',
  '/': '根路径',
  '/tenant-menu': '租户菜单',
  '/mofdiv-manage': '区划管理',
  '/gs': '甘肃版',
  '/home-card': '通知公告',
  '/user/login': '登录页',
  '/login': '登录页',
};

/** Vue Router 路由模式: createWebHistory → HTML5 History */
const ROUTE_MODE = 'history'; // 非 hash 模式

// ═══════════════════════════════════════════════════════════════
// 路由检测与分析
// ═══════════════════════════════════════════════════════════════

/**
 * 从 URL 中提取路由路径（去除 origin + 查询参数）
 * @param {string} url
 * @returns {string}
 */
function extractRoutePath(url) {
  try {
    const u = new URL(url);
    return u.pathname + u.search;
  } catch (e) {
    return url;
  }
}

/**
 * 获取路由名称（已知路由映射或未知）
 * @param {string} path
 * @returns {string}
 */
function getRouteName(path) {
  return KNOWN_ROUTES[path] || `未知路由(${path})`;
}

/**
 * 判断 URL 是否是框架-web 应用内跳转
 * @param {string} currentUrl
 * @param {string} newUrl
 * @returns {boolean}
 */
function isSameAppNavigation(currentUrl, newUrl) {
  try {
    const cur = new URL(currentUrl);
    const next = new URL(newUrl);
    return cur.origin === next.origin && !next.pathname.includes('/login');
  } catch (e) {
    return false;
  }
}

// ═══════════════════════════════════════════════════════════════
// 导航录制处理
// ═══════════════════════════════════════════════════════════════

/**
 * 处理路由变化并生成 Playwright 代码
 * @param {object} navInfo - 导航信息
 * @param {string} navInfo.from - 来源 URL
 * @param {string} navInfo.to - 目标 URL
 * @param {'click'|'popstate'|'pushState'} navInfo.trigger - 触因
 * @returns {string} Playwright 代码片段
 */
function handleRouteChange(navInfo) {
  const { from, to, trigger } = navInfo;
  if (!to || to === from) return '';

  const lines = [];
  const toPath = extractRoutePath(to);
  const routeName = getRouteName(toPath);

  lines.push(`  // 导航: ${routeName}`);

  if (trigger === 'pushState' || trigger === 'click') {
    // SPA 内路由跳转 — 使用 waitForURL 等待
    lines.push(`  await page.waitForURL('${escapeStr(toPath)}', { timeout: 15000 });`);
    lines.push(`  await page.waitForTimeout(500);`);
  } else {
    // popstate (浏览器前进/后退) 或未知
    lines.push(`  await page.waitForURL('${escapeStr(toPath)}', { timeout: 10000 });`);
  }

  return lines.join('\n');
}

/**
 * 分析录制的操作列表，识别需要添加导航等待的位置
 * 在 route changes 后插入 waitForURL
 *
 * @param {Array<object>} actions - 录制操作列表
 * @returns {Array<string>} 需要插入的导航等待代码片段
 */
function analyzeNavigationNeeds(actions) {
  if (!actions || actions.length === 0) return [];

  const inserts = [];
  let lastUrl = '';

  for (let i = 0; i < actions.length; i++) {
    const action = actions[i];

    // 记录 URL 上下文
    if (action.type === 'navigate' && action.url) {
      lastUrl = action.url;
      continue;
    }

    // 点击操作可能导致路由跳转，在点击后需要等待
    if (action.type === 'click') {
      // 检查下一次操作是否在同一 page（非 navigate 类型）
      const nextAction = actions[i + 1];
      if (nextAction && nextAction.type !== 'navigate') {
        // 可能点击触发了路由变化，建议添加 waitForURL
        inserts.push({
          afterIndex: i,
          code: `  await page.waitForTimeout(800); // 等待路由导航完成`,
        });
      }
    }
  }

  return inserts;
}

/**
 * 为 SPA 路由切换优化测试脚本
 * 确保每次页面跳转都有适当的等待策略
 *
 * @param {string} scriptContent - 原始脚本内容
 * @returns {string} 优化后的脚本
 */
function enhanceNavigationScript(scriptContent) {
  if (!scriptContent) return scriptContent;

  let content = scriptContent;

  // 在 click 后添加 waitForLoadState，但排除 click 后紧跟 fill 的场景（输入操作）
  // 也排除 click 后已经有 waitForURL/waitForTimeout/waitForLoadState 的场景
  content = content.replace(
    /(await\s+\S+\.click\(\);)\s*\n(?!\s*await\s+\S+\.(?:fill|waitFor(?:URL|Timeout|LoadState)|click|selectOption|check|uncheck|press))/g,
    '$1\n  await page.waitForLoadState("networkidle", { timeout: 10000 });\n'
  );

  // 确保初始 goto 后有 waitForURL
  if (content.includes("await page.goto('") && !content.includes("await page.waitForURL('")) {
    content = content.replace(
      /(await page\.goto\('(.*?)'\);)/,
      '$1\n  await page.waitForURL(\'$2\');'
    );
  }

  return content;
}

// ═══════════════════════════════════════════════════════════════
// Vue Router 导航代码生成
// ═══════════════════════════════════════════════════════════════

/**
 * 生成 Vue Router 导航代码片段
 * @param {string} path - 路由路径
 * @param {string} [description] - 功能描述
 * @returns {string}
 */
function generateRouteNavigation(path, description) {
  const desc = description || getRouteName(path);
  const lines = [];
  lines.push(`// ${desc}`);
  lines.push(`await page.goto('${escapeStr(path)}');`);
  lines.push(`await page.waitForURL('${escapeStr(path)}', { timeout: 15000 });`);
  lines.push(`await page.waitForLoadState('networkidle');`);
  return lines.join('\n');
}

/**
 * 生成 multi-tab 切换代码
 * @param {number} tabIndex - 标签页索引 (0-based)
 * @returns {string}
 */
function generateTabSwitch(tabIndex) {
  const lines = [];
  lines.push(`// 切换到标签页 ${tabIndex + 1}`);
  lines.push(`const pages = context.pages();`);
  lines.push(`await pages[${tabIndex}].bringToFront();`);
  lines.push(`await pages[${tabIndex}].waitForLoadState('networkidle');`);
  return lines.join('\n');
}

// ═══════════════════════════════════════════════════════════════
// 导出
// ═══════════════════════════════════════════════════════════════

module.exports = {
  // 常量
  KNOWN_ROUTES,
  ROUTE_MODE,

  // 检测
  extractRoutePath,
  getRouteName,
  isSameAppNavigation,

  // 导航处理
  handleRouteChange,
  analyzeNavigationNeeds,
  enhanceNavigationScript,

  // 代码生成
  generateRouteNavigation,
  generateTabSwitch,
};
