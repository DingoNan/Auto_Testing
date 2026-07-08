/**
 * recorder-adapters.js — framework-web 专用录制适配器
 *
 * 为 Auto_Testing-v1.0 录制系统提供对 gap- 前缀 Ant Design Vue
 * (ConfigProvider prefixCls="gap") 以及 gap3 动态组件体系的支持。
 *
 * 覆盖:
 * - gap-form 动态表单 (Task 2)
 * - gap-leftTree 树导航 (Task 3)
 * - gap-toolbar 动态工具栏 (Task 4)
 * - gap-table 数据表格 (Task 5)
 */

const path = require('path');
const fs = require('fs');

// ═══════════════════════════════════════════════════════════════
// 常量定义
// ═══════════════════════════════════════════════════════════════

/** gap- 前缀的 Ant Design 选择器映射（前端注入脚本也用此集合） */
const GAP_SELECTOR_MAP = {
  // 通用组件
  '.ant-btn': '.gap-btn',
  '.ant-layout': '.gap-layout',
  '.ant-layout-sider': '.gap-layout-sider',
  '.ant-card': '.gap-card',
  '.ant-card-body': '.gap-card-body',
  '.ant-space': '.gap-space',
  '.ant-row': '.gap-row',
  '.ant-col': '.gap-col',
  '.ant-divider': '.gap-divider',
  '.ant-spin': '.gap-spin',
  '.ant-spin-container': '.gap-spin-container',
  '.ant-empty': '.gap-empty',
  '.ant-back-top': '.gap-back-top',
  '.ant-affix': '.gap-affix',

  // 表单
  '.ant-form': '.gap-form',
  '.ant-form-item': '.gap-form-item',
  '.ant-form-item-label': '.gap-form-item-label',
  '.ant-form-item-control': '.gap-form-item-control',
  '.ant-form-item-explain': '.gap-form-item-explain',
  '.ant-input': '.gap-input',
  '.ant-input-affix-wrapper': '.gap-input-affix-wrapper',
  '.ant-input-group': '.gap-input-group',
  '.ant-input-number': '.gap-input-number',
  '.ant-textarea': '.gap-textarea',
  '.ant-radio': '.gap-radio',
  '.ant-radio-group': '.gap-radio-group',
  '.ant-radio-wrapper': '.gap-radio-wrapper',
  '.ant-checkbox': '.gap-checkbox',
  '.ant-checkbox-group': '.gap-checkbox-group',
  '.ant-checkbox-wrapper': '.gap-checkbox-wrapper',
  '.ant-switch': '.gap-switch',
  '.ant-rate': '.gap-rate',
  '.ant-slider': '.gap-slider',

  // 选择器
  '.ant-select': '.gap-select',
  '.ant-select-selector': '.gap-select-selector',
  '.ant-select-selection-overflow': '.gap-select-selection-overflow',
  '.ant-select-selection-item': '.gap-select-selection-item',
  '.ant-select-dropdown': '.gap-select-dropdown',
  '.ant-select-item': '.gap-select-item',
  '.ant-select-item-option': '.gap-select-item-option',
  '.ant-cascader': '.gap-cascader',
  '.ant-cascader-menu': '.gap-cascader-menu',
  '.ant-cascader-menu-item': '.gap-cascader-menu-item',
  '.ant-tree-select': '.gap-tree-select',
  '.ant-tree-select-dropdown': '.gap-tree-select-dropdown',

  // 日期
  '.ant-picker': '.gap-picker',
  '.ant-picker-dropdown': '.gap-picker-dropdown',
  '.ant-picker-panel': '.gap-picker-panel',
  '.ant-picker-cell': '.gap-picker-cell',
  '.ant-picker-today-btn': '.gap-picker-today-btn',
  '.ant-calendar': '.gap-calendar',
  '.ant-time-picker': '.gap-time-picker',

  // 表格
  '.ant-table': '.gap-table',
  '.ant-table-container': '.gap-table-container',
  '.ant-table-thead': '.gap-table-thead',
  '.ant-table-tbody': '.gap-table-tbody',
  '.ant-table-row': '.gap-table-row',
  '.ant-table-cell': '.gap-table-cell',
  '.ant-table-wrapper': '.gap-table-wrapper',
  '.ant-table-striped': '.gap-table-striped',
  '.ant-table-column-title': '.gap-table-column-title',
  '.ant-table-column-sorter': '.gap-table-column-sorter',
  '.ant-table-filter': '.gap-table-filter',
  '.ant-table-pagination': '.gap-table-pagination',
  '.ant-table-summary': '.gap-table-summary',
  '.ant-table-expanded-row': '.gap-table-expanded-row',
  '.ant-table-placeholder': '.gap-table-placeholder',

  // 标签页
  '.ant-tabs': '.gap-tabs',
  '.ant-tabs-tab': '.gap-tabs-tab',
  '.ant-tabs-nav': '.gap-tabs-nav',
  '.ant-tabs-tabpane': '.gap-tabs-tabpane',
  '.ant-tabs-content': '.gap-tabs-content',

  // 菜单/下拉
  '.ant-menu': '.gap-menu',
  '.ant-menu-item': '.gap-menu-item',
  '.ant-menu-submenu': '.gap-menu-submenu',
  '.ant-menu-submenu-title': '.gap-menu-submenu-title',
  '.ant-dropdown': '.gap-dropdown',
  '.ant-dropdown-menu': '.gap-dropdown-menu',
  '.ant-dropdown-menu-item': '.gap-dropdown-menu-item',

  // 模态框/抽屉
  '.ant-modal': '.gap-modal',
  '.ant-modal-content': '.gap-modal-content',
  '.ant-modal-header': '.gap-modal-header',
  '.ant-modal-body': '.gap-modal-body',
  '.ant-modal-footer': '.gap-modal-footer',
  '.ant-modal-mask': '.gap-modal-mask',
  '.ant-modal-wrap': '.gap-modal-wrap',
  '.ant-drawer': '.gap-drawer',
  '.ant-drawer-content': '.gap-drawer-content',
  '.ant-drawer-header': '.gap-drawer-header',
  '.ant-drawer-body': '.gap-drawer-body',

  // 树
  '.ant-tree': '.gap-tree',
  '.ant-tree-node': '.gap-tree-node',
  '.ant-tree-title': '.gap-tree-title',
  '.ant-tree-treenode': '.gap-tree-treenode',
  '.ant-tree-switcher': '.gap-tree-switcher',
  '.ant-tree-node-content-wrapper': '.gap-tree-node-content-wrapper',

  // 描述/展示
  '.ant-descriptions': '.gap-descriptions',
  '.ant-descriptions-item': '.gap-descriptions-item',
  '.ant-descriptions-item-label': '.gap-descriptions-item-label',
  '.ant-descriptions-item-content': '.gap-descriptions-item-content',

  // 消息/通知
  '.ant-message': '.gap-message',
  '.ant-message-notice': '.gap-message-notice',
  '.ant-notification': '.gap-notification',
  '.ant-popover': '.gap-popover',
  '.ant-popconfirm': '.gap-popconfirm',
  '.ant-tooltip': '.gap-tooltip',

  // 分页
  '.ant-pagination': '.gap-pagination',
  '.ant-pagination-item': '.gap-pagination-item',

  // 上传
  '.ant-upload': '.gap-upload',
  '.ant-upload-list': '.gap-upload-list',

  // 进度
  '.ant-progress': '.gap-progress',
  '.ant-progress-bar': '.gap-progress-bar',
  '.ant-progress-text': '.gap-progress-text',

  // 标签Badge
  '.ant-badge': '.gap-badge',
  '.ant-tag': '.gap-tag',

  // 头像
  '.ant-avatar': '.gap-avatar',

  // 骨架屏
  '.ant-skeleton': '.gap-skeleton',

  // 步骤
  '.ant-steps': '.gap-steps',
  '.ant-steps-item': '.gap-steps-item',

  // 标题/结果
  '.ant-page-header': '.gap-page-header',
  '.ant-result': '.gap-result',
  '.ant-statistic': '.gap-statistic',

  // 排版
  '.ant-typography': '.gap-typography',

  // config provider
  '.ant-config-provider': '.gap-config-provider',
};

// ═══════════════════════════════════════════════════════════════
// 框架检测
// ═══════════════════════════════════════════════════════════════

/**
 * 检测页面是否使用了 gap- 前缀的 Ant Design Vue
 * @param {import('playwright').Page} page
 * @returns {Promise<boolean>}
 */
async function detectGapAntd(page) {
  try {
    return await page.evaluate(() => {
      return !!(document.querySelector('.gap-layout') ||
                document.querySelector('.gap-btn') ||
                document.querySelector('.gap-form-item'));
    });
  } catch (e) {
    return false;
  }
}

/**
 * 检测页面使用的 UI 框架
 * @param {import('playwright').Page} page
 * @returns {Promise<string>} 'gap-antd' | 'antd' | 'easyui' | 'element' | 'unknown'
 */
async function detectFramework(page) {
  try {
    return await page.evaluate(() => {
      if (document.querySelector('.gap-layout, .gap-btn, [class^="gap-"]')) return 'gap-antd';
      if (document.querySelector('.ant-layout, .ant-btn, [class*="ant-"]')) return 'antd';
      if (document.querySelector('.panel[class*="easyui-"], .easyui-datagrid')) return 'easyui';
      if (document.querySelector('.el-button, .el-input, [class*="el-"]')) return 'element';
      return 'unknown';
    });
  } catch (e) {
    return 'unknown';
  }
}

// ═══════════════════════════════════════════════════════════════
// 定位器转换
// ═══════════════════════════════════════════════════════════════

/**
 * 将标准 Ant Design 定位器转换为 gap- 前缀版本
 * @param {string} selector - CSS 选择器字符串
 * @returns {string} 转换后的选择器
 */
function transformSelectorToGap(selector) {
  if (!selector) return selector;
  let result = selector;
  // 按长度降序匹配，避免短前缀误匹配（如 .ant-table 误匹配 .ant-tabs）
  const sortedKeys = Object.keys(GAP_SELECTOR_MAP).sort((a, b) => b.length - a.length);
  for (const antSelector of sortedKeys) {
    const gapSelector = GAP_SELECTOR_MAP[antSelector];
    // 替换 .ant-xxx 为 .gap-xxx
    result = result.split(antSelector).join(gapSelector);
  }
  return result;
}

/**
 * 为 gap- 前缀系统优化生成的 Playwright 脚本
 * @param {string} scriptContent - 原始脚本内容
 * @returns {string} 优化后的脚本
 */
function postProcessScript(scriptContent) {
  if (!scriptContent) return scriptContent;

  let content = scriptContent;

  // 添加 ignoreHTTPSErrors（framework-web 使用 HTTPS）
  if (!content.includes('ignoreHTTPSErrors')) {
    content = content.replace(
      /import.*from\s+['"]@playwright\/test['"]/,
      (match) => `${match}\n\ntest.use({ ignoreHTTPSErrors: true });`
    );
  }

  // 去除重复的等待语句：连续 waitForTimeout 保留最后一个
  content = content.replace(/(await page\.waitForTimeout\(\d+\);\s*\n)\s*await page\.waitForTimeout\(\d+\);/g, '$1');

  return content;
}

// ═══════════════════════════════════════════════════════════════
// gap-form 表单字段适配
// ═══════════════════════════════════════════════════════════════

/**
 * gap-form 组件名到实际 DOM 控件的映射
 * gap-formCore 使用 :is="gap-${control_type}" 动态渲染
 */
const GAP_FORM_FIELD_TYPES = {
  input: 'a-input',
  datePicker: 'a-date-picker',
  monthPicker: 'a-month-picker',
  timePicker: 'a-time-picker',
  rangePicker: 'a-range-picker',
  radio: 'a-radio-group',
  checkbox: 'a-checkbox-group',
  switch: 'a-switch',
  rate: 'a-rate',
  treeSelect: 'a-tree-select',
  cascader: 'a-cascader',
  textarea: 'a-textarea',
  autoComplete: 'a-auto-complete',
  mentions: 'a-mentions',
  file: 'upload',
  currency: 'a-input',
  number: 'a-input-number',
  no: 'a-input',
  rangeCurrency: 'a-input',
  rangeNumber: 'a-input-number',
  select: 'a-select',
};

/**
 * 获取 gap-form 表单项的 label 文本
 * @param {import('playwright').Page} page
 * @param {string} fieldName - 字段标识 attr_name
 * @returns {Promise<string|null>}
 */
async function getGapFormLabel(page, fieldName) {
  try {
    return await page.evaluate((name) => {
      const formItems = document.querySelectorAll('.gap-form-item');
      for (const item of formItems) {
        const label = item.querySelector('.gap-form-item-label');
        if (label && label.textContent.trim()) {
          return label.textContent.trim().replace(/[：:]\s*$/, '');
        }
      }
      return null;
    }, fieldName);
  } catch (e) {
    return null;
  }
}

/**
 * 列出页面中所有 gap-form 表单项
 * @param {import('playwright').Page} page
 * @returns {Promise<Array<{label: string, field: string, type: string}>>}
 */
async function listGapFormFields(page) {
  try {
    return await page.evaluate(() => {
      const fields = [];
      const formItems = document.querySelectorAll('.gap-form-item');
      formItems.forEach((item) => {
        const labelEl = item.querySelector('.gap-form-item-label');
        const label = labelEl ? labelEl.textContent.trim().replace(/[：:]\s*$/, '') : '';
        // 检测控件类型
        const input = item.querySelector('input, textarea, .gap-select, .gap-tree-select, .gap-picker, .gap-cascader, .gap-radio-group, .gap-checkbox-group, .gap-switch');
        let type = 'unknown';
        if (input) {
          if (input.classList.contains('gap-select')) type = 'select';
          else if (input.classList.contains('gap-tree-select')) type = 'treeSelect';
          else if (input.classList.contains('gap-picker')) type = 'datePicker';
          else if (input.classList.contains('gap-cascader')) type = 'cascader';
          else if (input.classList.contains('gap-radio-group')) type = 'radio';
          else if (input.classList.contains('gap-checkbox-group')) type = 'checkbox';
          else if (input.classList.contains('gap-switch')) type = 'switch';
          else if (input.tagName === 'INPUT') type = 'input';
          else if (input.tagName === 'TEXTAREA') type = 'textarea';
        }
        if (label) {
          fields.push({ label, field: input?.name || '', type });
        }
      });
      return fields;
    });
  } catch (e) {
    return [];
  }
}

// ═══════════════════════════════════════════════════════════════
// gap-leftTree 树导航适配
// ═══════════════════════════════════════════════════════════════

/**
 * 获取 gap-leftTree 中可见的树节点文本列表
 * @param {import('playwright').Page} page
 * @returns {Promise<Array<string>>}
 */
async function listGapTreeNodes(page) {
  try {
    return await page.evaluate(() => {
      const nodes = [];
      const treeItems = document.querySelectorAll('.gap-tree [role="treeitem"], .gap-tree .gap-tree-treenode');
      treeItems.forEach((item) => {
        const titleEl = item.querySelector('.gap-tree-title, .gap-tree-node-content-wrapper');
        if (titleEl) {
          const text = (titleEl.textContent || '').trim();
          if (text) nodes.push(text);
        }
      });
      return nodes;
    });
  } catch (e) {
    return [];
  }
}

// ═══════════════════════════════════════════════════════════════
// gap-toolbar 工具栏适配
// ═══════════════════════════════════════════════════════════════

/**
 * 获取 gap-toolbar 中可见按钮文本列表
 * @param {import('playwright').Page} page
 * @returns {Promise<Array<string>>}
 */
async function listGapToolbarButtons(page) {
  try {
    return await page.evaluate(() => {
      const buttons = [];
      // gap-toolbar 包装在 card 内，按钮可能带 gap-btn 或 button 标签
      const toolbars = document.querySelectorAll('.gap-card .gap-btn, .gap-card button, [class*="buttonStyle"] .gap-btn');
      toolbars.forEach((btn) => {
        const text = (btn.textContent || '').trim();
        if (text && text.length < 40) buttons.push(text);
      });
      return [...new Set(buttons)];
    });
  } catch (e) {
    return [];
  }
}

// ═══════════════════════════════════════════════════════════════
// gap-table 表格适配
// ═══════════════════════════════════════════════════════════════

/**
 * 获取 gap-table 表格头信息
 * @param {import('playwright').Page} page
 * @returns {Promise<Array<string>>}
 */
async function listGapTableHeaders(page) {
  try {
    return await page.evaluate(() => {
      const headers = [];
      const headerCells = document.querySelectorAll('.gap-table-thead .gap-table-cell, .gap-table-thead th');
      headerCells.forEach((cell) => {
        const text = (cell.textContent || '').trim();
        if (text) headers.push(text);
      });
      return headers;
    });
  } catch (e) {
    return [];
  }
}

// ═══════════════════════════════════════════════════════════════
// 综合适配配置生成
// ═══════════════════════════════════════════════════════════════

/**
 * 为 framework-web 项目生成录制配置
 * @param {import('playwright').Page} page
 * @returns {Promise<object>} 框架诊断信息
 */
async function diagnoseFrameworkWeb(page) {
  const framework = await detectFramework(page);
  const info = {
    framework,
    isGapAntd: framework === 'gap-antd',
    isEasyUI: framework === 'easyui',
  };

  if (info.isGapAntd) {
    try {
      const formFields = await listGapFormFields(page);
      const treeNodes = await listGapTreeNodes(page);
      const toolbarBtns = await listGapToolbarButtons(page);
      const tableHeaders = await listGapTableHeaders(page);

      info.formFields = formFields;
      info.treeNodes = treeNodes;
      info.toolbarButtons = toolbarBtns;
      info.tableHeaders = tableHeaders;
      info.formFieldCount = formFields.length;
      info.treeNodeCount = treeNodes.length;
      info.toolbarButtonCount = toolbarBtns.length;
    } catch (e) {
      info.diagnoseError = e.message;
    }
  }

  return info;
}

// ═══════════════════════════════════════════════════════════════
// 导出
// ═══════════════════════════════════════════════════════════════

module.exports = {
  // 常量
  GAP_SELECTOR_MAP,
  GAP_FORM_FIELD_TYPES,

  // 框架检测
  detectGapAntd,
  detectFramework,

  // 定位器转换
  transformSelectorToGap,
  postProcessScript,

  // gap-form 适配
  getGapFormLabel,
  listGapFormFields,

  // gap-leftTree 适配
  listGapTreeNodes,

  // gap-toolbar 适配
  listGapToolbarButtons,

  // gap-table 适配
  listGapTableHeaders,

  // 综合诊断
  diagnoseFrameworkWeb,
};
