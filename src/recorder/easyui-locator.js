/**
 * easyui-locator.js — EasyUI 组件定位器适配模块
 *
 * 为 JSP/EasyUI 遗留页面提供定位器生成和 iframe 处理能力。
 * 基于 testing-tips.md 的 EasyUI 定位技巧。
 *
 * 覆盖组件:
 * - textbox: 生成多个同名节点，需 .first()
 * - tree: li:has-text + div.tree-node
 * - datagrid: .datagrid-row + getByRole
 * - tabs/combo/datebox/dialog/layout
 *
 * Task 6 — JSP / EasyUI 遗留页面 iframe 录制适配
 */

const path = require('path');
const fs = require('fs');

// ═══════════════════════════════════════════════════════════════
// EasyUI 页面检测
// ═══════════════════════════════════════════════════════════════

/** EasyUI JSP 页面 URL 模式 */
const EASYUI_URL_PATTERNS = [
  /card-core\//,
  /workflow\//,
  /easyui/,
  /\.jsp/i,
  /portalCenter/,
  /cardMarket/,
  /subsystem/,
  /portal-programme/,
  /workflowManage/,
  /workflowDetail/,
];

/**
 * 检测 URL 是否为 EasyUI JSP 页面
 * @param {string} url
 * @returns {boolean}
 */
function isEasyUIPage(url) {
  if (!url) return false;
  return EASYUI_URL_PATTERNS.some(pattern => pattern.test(url));
}

/**
 * 检测 iframe 元素是否加载了 EasyUI 页面
 * @param {import('playwright').FrameLocator} frameLocator
 * @returns {Promise<boolean>}
 */
async function detectEasyUIInFrame(frameLocator) {
  try {
    return await frameLocator.evaluate(() => {
      return !!(
        document.querySelector('.easyui-datagrid') ||
        document.querySelector('.panel[class*="easyui-"]') ||
        document.querySelector('[class*="easyui-"]')
      );
    });
  } catch (e) {
    return false;
  }
}

/**
 * 从 page 中查找所有 EasyUI iframe 并返回信息
 * @param {import('playwright').Page} page
 * @returns {Promise<Array<{index: number, url: string, isEasyUI: boolean}>>}
 */
async function findEasyUIIframes(page) {
  try {
    const iframes = page.frames();
    const results = [];
    for (let i = 0; i < iframes.length; i++) {
      const f = iframes[i];
      // 跳过主页面
      if (f === page.mainFrame()) continue;
      const url = f.url();
      if (url && url !== 'about:blank') {
        const isEasyUI = isEasyUIPage(url);
        results.push({ index: i, url, isEasyUI });
      }
    }
    return results;
  } catch (e) {
    return [];
  }
}

// ═══════════════════════════════════════════════════════════════
// EasyUI 组件定位策略
// ═══════════════════════════════════════════════════════════════

/**
 * EasyUI 组件类型定义
 * 每个策略包含: 检测函数 + 定位器生成函数
 */
const EASYUI_STRATEGIES = {
  /**
   * textbox — EasyUI 文本框
   * DOM: 生成 input.textbox-text(隐藏) + input.textbox-text(可见)
   * 定位: .textbox-text.first() 或按 name 属性
   */
  textbox: {
    detect(el) {
      return el.classList && el.classList.contains('textbox-text');
    },
    generate(el) {
      // 优先用 name 属性
      const name = el.name || el.getAttribute('combo-name') || '';
      if (name) {
        return {
          code: `page.locator('input[name="${name}"]').first()`,
          strategy: 'easyui-textbox-name',
        };
      }
      // 查找关联 label
      const td = el.closest('td');
      if (td) {
        const prevTd = td.previousElementSibling;
        if (prevTd && prevTd.textContent.trim()) {
          const label = prevTd.textContent.trim().replace(/[：:]\s*$/, '');
          return {
            code: `page.locator('tr').filter({ hasText: '${escapeStr(label)}' }).locator('.textbox-text').first()`,
            strategy: 'easyui-textbox-label',
          };
        }
      }
      return { code: `page.locator('.textbox-text').first()`, strategy: 'easyui-textbox' };
    },
  },

  /**
   * tree — EasyUI 树
   * DOM: ul.easyui-tree > li > div.tree-node > span.tree-title
   * 定位: li:has-text("文本") > div.tree-node
   */
  tree: {
    detect(el) {
      return !!(
        el.closest('.easyui-tree') ||
        (el.classList && el.classList.contains('tree-node')) ||
        (el.classList && el.classList.contains('tree-title'))
      );
    },
    generate(el) {
      const titleEl = el.classList.contains('tree-title')
        ? el
        : el.querySelector('.tree-title');
      const treeText = titleEl ? (titleEl.textContent || '').trim() : '';
      if (treeText) {
        return {
          code: `page.locator('li:has-text("${escapeStr(treeText)}") > div.tree-node')`,
          strategy: 'easyui-tree-text',
        };
      }
      return null;
    },
  },

  /**
   * datagrid — EasyUI 数据表格
   * DOM: table.easyui-datagrid > tr.datagrid-row
   * 定位: .datagrid-row + filter by text
   */
  datagrid: {
    detect(el) {
      return !!(
        el.closest('.easyui-datagrid') ||
        (el.classList && el.classList.contains('datagrid-row')) ||
        (el.classList && el.classList.contains('datagrid-cell'))
      );
    },
    generate(el) {
      const row = el.closest('.datagrid-row');
      if (row) {
        const firstCell = row.querySelector('td[field]');
        const cellText = firstCell ? (firstCell.textContent || '').trim() : '';
        if (cellText) {
          return {
            code: `page.getByRole('row').filter({ hasText: '${escapeStr(cellText)}' })`,
            strategy: 'easyui-datagrid-row',
          };
        }
      }
      return null;
    },
  },

  /**
   * tabs — EasyUI 标签页
   * DOM: div.easyui-tabs > div.tabs-header > div.tabs-wrap > ul > li.tabs-first
   * 定位: getByRole('tab', { name: '标题' })
   */
  tabs: {
    detect(el) {
      return !!(
        el.closest('.easyui-tabs') ||
        (el.classList && (el.classList.contains('tabs-header') || el.classList.contains('tabs-wrap')))
      );
    },
    generate(el) {
      const tabEl = el.closest('li[class*="tabs"]') || el;
      const tabText = (tabEl.textContent || '').trim();
      if (tabText) {
        return {
          code: `page.getByRole('tab', { name: '${escapeStr(tabText)}' })`,
          strategy: 'easyui-tab',
        };
      }
      return null;
    },
  },

  /**
   * dialog/window — EasyUI 对话框
   * DOM: div.easyui-dialog / div.easyui-window
   * 定位: 按标题文本 + 按钮定位
   */
  dialog: {
    detect(el) {
      return !!(
        el.closest('.easyui-dialog') ||
        el.closest('.easyui-window') ||
        (el.classList && (el.classList.contains('panel-header') || el.classList.contains('dialog-button')))
      );
    },
    generate(el) {
      // 按钮在 dialog footer
      const btnText = (el.textContent || '').trim();
      if (btnText && btnText.length < 20) {
        const dialog = el.closest('.easyui-dialog, .easyui-window');
        if (dialog) {
          const header = dialog.querySelector('.panel-header .panel-title');
          const title = header ? (header.textContent || '').trim() : '';
          if (title) {
            return {
              code: `page.locator('.easyui-dialog:has(.panel-title:has-text("${escapeStr(title)}"))').getByRole('button', { name: '${escapeStr(btnText)}' })`,
              strategy: 'easyui-dialog-btn',
            };
          }
        }
      }
      return null;
    },
  },

  /**
   * combobox — EasyUI 下拉框
   * DOM: 类似 textbox + 下拉面板 .combo-panel
   */
  combobox: {
    detect(el) {
      return !!(
        el.closest('.combo') ||
        (el.classList && (el.classList.contains('combo-arrow') || el.classList.contains('combobox-item')))
      );
    },
    generate(el) {
      if (el.classList && el.classList.contains('combo-arrow')) {
        const combo = el.closest('.combo');
        if (combo) {
          const prev = combo.previousElementSibling;
          if (prev && prev.textContent.trim()) {
            const label = prev.textContent.trim().replace(/[：:]\s*$/, '');
            return {
              code: `page.locator('tr').filter({ hasText: '${escapeStr(label)}' }).locator('.combo-arrow')`,
              strategy: 'easyui-combo-arrow',
            };
          }
        }
      }
      return null;
    },
  },

  /**
   * layout — EasyUI 布局区域
   * DOM: div.easyui-layout > div[region]
   */
  layout: {
    detect(el) {
      return !!(
        el.closest('.easyui-layout') ||
        (el.getAttribute && el.getAttribute('region'))
      );
    },
    generate(el) {
      const region = el.getAttribute ? el.getAttribute('region') : '';
      if (region) {
        return {
          code: `page.locator('div[region="${region}"]')`,
          strategy: 'easyui-layout-region',
        };
      }
      return null;
    },
  },
};

// ═══════════════════════════════════════════════════════════════
// iframe 录制辅助
// ═══════════════════════════════════════════════════════════════

/**
 * 为 EasyUI iframe 生成录制配置
 * @param {import('playwright').Page} page
 * @returns {Promise<object>} iframe 诊断信息
 */
async function diagnoseEasyUI(page) {
  const result = {
    isEasyUIPage: false,
    iframes: [],
    easyUIComponents: [],
  };

  try {
    // 检测主页面
    result.isEasyUIPage = isEasyUIPage(page.url());
    if (!result.isEasyUIPage) {
      // 检查 iframe
      const iframes = await findEasyUIIframes(page);
      result.iframes = iframes;
      result.isEasyUIPage = iframes.some(f => f.isEasyUI);
    }

    // 如果当前页面是 EasyUI，检测组件
    if (result.isEasyUIPage) {
      result.easyUIComponents = await page.evaluate(() => {
        const components = [];
        if (document.querySelector('.easyui-datagrid, table.easyui-datagrid')) components.push('datagrid');
        if (document.querySelector('.easyui-tree, ul.easyui-tree')) components.push('tree');
        if (document.querySelector('.easyui-tabs')) components.push('tabs');
        if (document.querySelector('.easyui-dialog')) components.push('dialog');
        if (document.querySelector('.easyui-layout')) components.push('layout');
        if (document.querySelector('.combo')) components.push('combobox');
        if (document.querySelector('.textbox-text')) components.push('textbox');
        return components;
      });
    }
  } catch (e) {
    result.error = e.message;
  }

  return result;
}

/**
 * 为 EasyUI 页面生成 Playwright 代码片段
 * @param {string} iframeSelector - iframe 的 CSS 选择器或 URL 模式
 * @param {Array<{type: string, selector: string, value?: string}>} actions
 * @returns {string} Playwright 代码
 */
function generateIframeScript(iframeSelector, actions) {
  if (!actions || actions.length === 0) return '';

  const lines = [];
  lines.push('// 等待 iframe 加载并进入 EasyUI 页面上下文');
  lines.push(`const iframe = page.frameLocator('${iframeSelector}');`);
  lines.push("await iframe.locator('body').waitFor({ state: 'visible' });");
  lines.push('');

  for (const action of actions) {
    switch (action.type) {
      case 'click':
        lines.push(`  await iframe.locator('${action.selector}').click();`);
        break;
      case 'fill':
        lines.push(`  await iframe.locator('${action.selector}').fill('${escapeStr(action.value || '')}');`);
        break;
      case 'select':
        lines.push(`  await iframe.locator('${action.selector}').click();`);
        lines.push("  await page.waitForTimeout(300);");
        if (action.value) {
          lines.push(`  await iframe.getByRole('option', { name: '${escapeStr(action.value)}' }).click();`);
        }
        break;
      default:
        lines.push(`  await iframe.locator('${action.selector}').click();`);
    }
  }

  return lines.join('\n');
}

// ═══════════════════════════════════════════════════════════════
// 工具函数
// ═══════════════════════════════════════════════════════════════

function escapeStr(str) {
  if (typeof str !== 'string') return '';
  return str.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n');
}

// ═══════════════════════════════════════════════════════════════
// 导出
// ═══════════════════════════════════════════════════════════════

module.exports = {
  // 检测
  isEasyUIPage,
  detectEasyUIInFrame,
  findEasyUIIframes,
  diagnoseEasyUI,

  // 策略
  EASYUI_STRATEGIES,

  // iframe 录制
  generateIframeScript,

  // 常量
  EASYUI_URL_PATTERNS,
};
