/**
 * SmartRecorder 注入脚本
 * 在浏览器端运行，拦截用户操作事件，生成 EasyUI/antd 等框架友好的定位器
 * 通过 window.__recordAction 与 Node.js 进程通信（由 page.exposeFunction 注册）
 */
(function () {
  'use strict';

  // ═══════════════════════════════════════════════════════════════
  // §1  UI 框架检测
  // ═══════════════════════════════════════════════════════════════
  function detectUIFramework() {
    if (document.querySelector('.panel[class*="easyui-"], .easyui-datagrid, [class*="easyui-"]')) return 'easyui';
    if (document.querySelector('.ant-layout, .ant-btn, [class*="ant-"]')) return 'antd';
    // gap- 前缀的 Ant Design Vue (ConfigProvider prefixCls="gap")
    if (document.querySelector('.gap-layout, .gap-btn, [class^="gap-"]')) return 'gap-antd';
    if (document.querySelector('.el-button, .el-input, [class*="el-"]')) return 'element';
    if (document.querySelector('.ivu-btn, .ivu-input, [class*="ivu-"]')) return 'iview';
    return 'unknown';
  }

  // ═══════════════════════════════════════════════════════════════
  // §2  选择器生成（SmartSelector 引擎）
  // ═══════════════════════════════════════════════════════════════

  function escapeText(text) {
    return (text || '').replace(/'/g, "\\'").replace(/\n/g, ' ').trim();
  }

  function isTextNode(el) {
    return el && el.nodeType === 3;
  }

  function getElementText(el) {
    if (!el) return '';
    // EasyUI 特殊：.textbox-text 的输入值
    var textboxVal = el.value || '';
    if (textboxVal) return textboxVal;
    return (el.textContent || '').trim();
  }

  /** 生成定位器代码，返回 { code, strategy } */
  function generateSelector(element) {
    if (!element || element === document.body || element === document.documentElement) {
      return { code: "'body'", strategy: 'fallback' };
    }
    var strategies = [
      tryEasyUI,
      tryGapAntd,
      tryText, tryRole, tryPlaceholder, tryTitle, tryLabel,
      tryFormLabel, tryId, tryCssPath,
    ];
    for (var i = 0; i < strategies.length; i++) {
      var result = strategies[i](element);
      if (result) return result;
    }
    return { code: "'" + element.tagName.toLowerCase() + "'", strategy: 'tag-fallback' };
  }

  // ─── EasyUI 专用策略 ───
  function tryEasyUI(el) {
    var tag = el.tagName.toLowerCase();

    // EasyUI combobox - 点击箭头打开下拉
    if (el.classList && el.classList.contains('combo-arrow')) {
      // 查找 combo 容器前的 label 或关联文本
      var combo = el.closest('.combo');
      if (combo) {
        // 尝试找前一个兄弟节点的 label
        var prev = combo.previousElementSibling;
        if (prev && (prev.tagName === 'LABEL' || prev.classList.contains('label'))) {
          return { code: "page.locator('.combo').filter({ has: page.locator('" + escapeCSS(prev.textContent.trim()) + "') }).locator('.combo-arrow')", strategy: 'easyui-combo-label' };
        }
        // 尝试找 combo 所在表单行的 label
        var td = combo.closest('td');
        if (td) {
          var labelCell = td.previousElementSibling;
          if (labelCell && labelCell.textContent.trim()) {
            var labelText = escapeText(labelCell.textContent.trim().replace(/[：:]\s*$/, ''));
            return { code: "page.locator('tr').filter({ hasText: '" + labelText + "' }).locator('.combo-arrow')", strategy: 'easyui-combo-label' };
          }
        }
        return { code: "page.locator('.combo-arrow')", strategy: 'easyui-combo' };
      }
    }

    // EasyUI combobox - 点击输入框区域
    if (el.classList && el.classList.contains('textbox-text') && el.closest('.combo')) {
      var combo2 = el.closest('.combo');
      if (combo2) {
        var prev2 = combo2.previousElementSibling;
        if (prev2 && prev2.textContent.trim()) {
          var labelText2 = escapeText(prev2.textContent.trim().replace(/[：:]\s*$/, ''));
          return { code: "page.locator('tr').filter({ hasText: '" + labelText2 + "' }).locator('.combo-arrow')", strategy: 'easyui-combo-text' };
        }
      }
      return { code: "page.locator('.combo-arrow')", strategy: 'easyui-combo-text' };
    }

    // EasyUI tree node
    if (el.classList && el.classList.contains('tree-title')) {
      var text = escapeText((el.textContent || '').trim());
      if (text) {
        return { code: "page.getByText('" + text + "')", strategy: 'easyui-tree-text' };
      }
    }
    if (el.classList && el.classList.contains('tree-node')) {
      var titleEl = el.querySelector('.tree-title');
      if (titleEl && titleEl.textContent.trim()) {
        var treeText = escapeText(titleEl.textContent.trim());
        return { code: "page.getByText('" + treeText + "').first()", strategy: 'easyui-tree-node' };
      }
    }

    // EasyUI combobox-item / dropdown options
    if (el.classList && (el.classList.contains('combobox-item') || el.classList.contains('easyui-combobox-item'))) {
      var optText = escapeText((el.textContent || '').trim());
      if (optText) {
        // 返回选项文本，由上层处理（这通常是下拉选项点击）
        return { code: "page.getByRole('option', { name: '" + optText + "' })", strategy: 'easyui-option' };
      }
    }

    // EasyUI datagrid row
    if (el.classList && el.classList.contains('datagrid-row')) {
      var firstCell = el.querySelector('td[field]');
      if (firstCell) {
        var cellText = escapeText((firstCell.textContent || '').trim());
        if (cellText) {
          return { code: "page.locator('.datagrid-row').filter({ hasText: '" + cellText + "' })", strategy: 'easyui-datagrid-row' };
        }
      }
    }

    return null;
  }

  // ─── gap- 前缀 Ant Design Vue 专用策略 ───
  function tryGapAntd(el) {
    var tag = el.tagName.toLowerCase();

    // gap-tree-select 下拉面板选项
    if (el.closest('.gap-tree-select-dropdown, .gap-select-dropdown')) {
      var optText = escapeText((el.textContent || '').trim());
      if (optText) {
        // 尝试先找 label 中匹配的文本
        var labelText = findGapFormLabel(el);
        if (labelText) {
          return { code: "page.getByLabel('" + escapeText(labelText) + "').getByRole('treeitem', { name: '" + optText + "' })", strategy: 'gap-antd-tree-select-label' };
        }
        return { code: "page.getByRole('treeitem', { name: '" + optText + "' })", strategy: 'gap-antd-tree-select' };
      }
    }

    // gap-tree node (a-tree)
    if (el.closest('.gap-tree')) {
      var treeText = el.getAttribute('title') || (el.textContent || '').trim();
      if (treeText) {
        var cleanText = escapeText(treeText);
        // gap-tree 节点使用 role='treeitem'
        return { code: "page.getByRole('treeitem', { name: '" + cleanText + "' })", strategy: 'gap-antd-tree' };
      }
    }

    // gap-form-item 内的控件
    if (el.closest('.gap-form-item')) {
      var labelText = findGapFormLabel(el);
      if (labelText && (tag === 'input' || tag === 'textarea' || tag === 'select')) {
        return { code: "page.getByLabel('" + escapeText(labelText) + "')", strategy: 'gap-antd-form-label' };
      }
    }

    // gap-btn 按钮
    if (el.classList && (el.classList.contains('gap-btn') || el.tagName === 'BUTTON')) {
      var btnText = (el.textContent || '').trim();
      if (btnText && btnText.length < 40) {
        return { code: "page.getByRole('button', { name: '" + escapeText(btnText) + "' })", strategy: 'gap-antd-button' };
      }
    }

    // gap-tabs tab标签
    if (el.closest('.gap-tabs')) {
      var tabText = (el.textContent || '').trim();
      if (tabText) {
        return { code: "page.getByRole('tab', { name: '" + escapeText(tabText) + "' })", strategy: 'gap-antd-tab' };
      }
    }

    // gap-table 行操作
    if (el.closest('.gap-table')) {
      // 表格中 getByRole 行定位
      var rowEl = el.closest('.gap-table-row, tr');
      if (rowEl) {
        var cellTexts = [];
        var cells = rowEl.querySelectorAll('td, .gap-table-td');
        for (var ci = 0; ci < cells.length && ci < 2; ci++) {
          var ct = (cells[ci].textContent || '').trim();
          if (ct) cellTexts.push(ct);
        }
        if (cellTexts.length > 0) {
          return { code: "page.getByRole('row').filter({ hasText: '" + escapeText(cellTexts[0]) + "' })", strategy: 'gap-antd-table-row' };
        }
      }
    }

    // gap-dropdown 内菜单项
    if (el.closest('.gap-dropdown') || el.closest('.gap-menu')) {
      var menuText = (el.textContent || '').trim();
      if (menuText) {
        return { code: "page.getByRole('menuitem', { name: '" + escapeText(menuText) + "' })", strategy: 'gap-antd-menuitem' };
      }
    }

    // gap-select / gap-cascader 下拉里的选项
    if (el.closest('.gap-select-item, .gap-cascader-menu-item')) {
      var optText2 = (el.textContent || '').trim();
      if (optText2) {
        return { code: "page.getByRole('option', { name: '" + escapeText(optText2) + "' })", strategy: 'gap-antd-option' };
      }
    }

    return null;
  }

  /** 在 gap-form-item 中查找 label 文本 */
  function findGapFormLabel(el) {
    var formItem = el.closest('.gap-form-item');
    if (!formItem) return '';
    var labelEl = formItem.querySelector('.gap-form-item-label');
    if (!labelEl) return '';
    return (labelEl.textContent || '').trim().replace(/[：:]\s*$/, '');
  }
  function tryText(el, tag) {
    tag = tag || el.tagName.toLowerCase();
    var textTags = ['button', 'a', 'span', 'div', 'li', 'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'label', 'th', 'td', 'dt', 'dd'];
    if (textTags.indexOf(tag) === -1) return null;
    var text = (el.textContent || '').trim();
    if (!text || text.length > 80 || /[\n\r]{2,}/.test(text)) return null;
    if (el.children.length > 3 && text.length > 30) return null;
    return { code: "page.getByText('" + escapeText(text) + "')", strategy: 'text' };
  }

  // ─── Role 策略 ───
  function tryRole(el) {
    var tag = el.tagName.toLowerCase();
    var roleMap = { button: 'button', a: 'link', select: 'combobox', table: 'table' };
    var role = el.getAttribute('role') || roleMap[tag] || null;
    if (!role) return null;

    // 查找 name
    var name = el.getAttribute('aria-label') || el.getAttribute('title') || '';
    // 对于 input，用 placeholder
    if (tag === 'input' && !name) name = el.placeholder || '';

    if (name) {
      return { code: "page.getByRole('" + role + "', { name: '" + escapeText(name) + "' })", strategy: 'role' };
    }
    // 有 role 但无 name，尝试用文本
    var text = (el.textContent || '').trim();
    if (text && text.length < 40) {
      return { code: "page.getByRole('" + role + "', { name: '" + escapeText(text) + "' })", strategy: 'role-text' };
    }
    return null;
  }

  // ─── Placeholder 策略 ───
  function tryPlaceholder(el) {
    var placeholder = el.getAttribute('placeholder');
    if (!placeholder) return null;
    return { code: "page.getByPlaceholder('" + escapeText(placeholder) + "')", strategy: 'placeholder' };
  }

  // ─── Title 策略 ───
  function tryTitle(el) {
    var title = el.getAttribute('title');
    if (!title) return null;
    return { code: "page.getByTitle('" + escapeText(title) + "')", strategy: 'title' };
  }

  // ─── Label 策略 ───
  function tryLabel(el) {
    // 通过 for/id 关联 label
    var id = el.id;
    if (id) {
      var label = document.querySelector('label[for="' + id.replace(/['"]/g, '') + '"]');
      if (label && label.textContent.trim()) {
        return { code: "page.getByLabel('" + escapeText(label.textContent.trim()) + "')", strategy: 'label' };
      }
    }
    return null;
  }

  // ─── 表单 label 策略（antd/EasyUI 表单单） ───
  function tryFormLabel(el) {
    // 查找 ant-form-item 或 easyui 表单项或 gap-form-item 中的 label
    var formItem = el.closest('.ant-form-item, .gap-form-item, .form-item, tr');
    if (!formItem) return null;
    var labelEl = formItem.querySelector('.ant-form-item-label label, .ant-form-item-label, .gap-form-item-label label, .gap-form-item-label, label');
    if (!labelEl) return null;
    var labelText = labelEl.textContent.trim().replace(/[：:]\s*$/, '');
    if (!labelText) return null;

    if (el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA') {
      return { code: "page.getByLabel('" + escapeText(labelText) + "')", strategy: 'form-label' };
    }
    return null;
  }

  // ─── ID 策略 ───
  function tryId(el) {
    var id = el.id;
    if (!id || id.length > 50) return null;
    return { code: "page.locator('#" + escapeCSS(id) + "')", strategy: 'id' };
  }

  // ─── CSS 路径兜底 ───
  function tryCssPath(el) {
    var path = [];
    var current = el;
    var maxDepth = 4;  // 限制深度，避免太长

    while (current && current !== document.body && current !== document.documentElement && path.length < maxDepth) {
      var tag = current.tagName.toLowerCase();
      var segment = tag;

      // 用 id 缩短路径
      if (current.id) {
        path.unshift('#' + escapeCSS(current.id));
        break;
      }

      // 用 class（取有意义的前 2 个）
      if (current.classList && current.classList.length > 0) {
        var classes = [];
        for (var ci = 0; ci < current.classList.length && classes.length < 2; ci++) {
          var cls = current.classList[ci];
          // 过滤 EasyUI 自动生成的动态 class
          if (cls.indexOf('easyui-') === 0 || cls === 'combo' || cls === 'combo-arrow' ||
              cls === 'textbox-text' || cls === 'tree-node' || cls === 'tree-title' ||
              cls === 'datagrid-row' || cls === 'combobox-item') continue;
          if (cls.match(/^[a-zA-Z][a-zA-Z0-9_-]*$/)) classes.push(cls);
        }
        if (classes.length > 0) segment += '.' + classes.join('.');
      }

      // 用 nth-child 区分同级
      var parent = current.parentElement;
      if (parent) {
        var siblings = parent.querySelectorAll(':scope > ' + tag);
        if (siblings.length > 1) {
          var idx = 1;
          for (var si = 0; si < siblings.length; si++) {
            if (siblings[si] === current) { idx = si + 1; break; }
          }
          segment += ':nth-child(' + idx + ')';
        }
      }

      path.unshift(segment);
      current = current.parentElement;
    }

    if (path.length === 0) return null;
    return { code: "page.locator('" + path.join(' > ') + "')", strategy: 'css' };
  }

  function escapeCSS(str) {
    return str.replace(/['"\\#.]/g, '\\$&');
  }

  // ═══════════════════════════════════════════════════════════════
  // §3  事件拦截与录制
  // ═══════════════════════════════════════════════════════════════

  var recordedActions = [];
  var isRecording = false;
  var startTime = Date.now();

  function recordAction(type, selectorInfo, extra) {
    if (!isRecording) return;
    var action = {
      type: type,
      selector: selectorInfo.code,
      strategy: selectorInfo.strategy,
      timestamp: Date.now() - startTime,
      url: location.href,
      ...extra,
    };
    recordedActions.push(action);
    // 通过 exposed 函数通知 Node.js
    if (typeof window.__recordAction === 'function') {
      window.__recordAction(action);
    }
  }

  // ─── 点击拦截 ───
  document.addEventListener('click', function (e) {
    if (!isRecording) return;
    var target = e.target;

    // 忽略录制控制面板的点击
    if (target.closest && target.closest('#__pw_recorder_panel')) return;

    // EasyUI 特殊处理：点击 combobox 选项 → 视为 select 操作
    if (target.classList && (target.classList.contains('combobox-item') || target.classList.contains('easyui-combobox-item'))) {
      var optText = (target.textContent || '').trim();
      // 寻找触发这个下拉的 combo 元素
      var comboPanel = target.closest('.combo-panel');
      var comboArrow = comboPanel ? document.querySelector('.combo[combo-name="' + (comboPanel.getAttribute('combo-name') || '') + '"] .combo-arrow, .combo-arrow') : null;
      if (comboArrow) {
        var comboSelector = generateSelector(comboArrow);
        recordAction('select', comboSelector, { value: optText });
      } else {
        // 兜底：使用选项文本
        recordAction('click', { code: "page.getByRole('option', { name: '" + escapeText(optText) + "' })", strategy: 'easyui-option-click' }, {});
      }
      return;
    }

    // EasyUI 特殊处理：点击 tree node
    if (target.classList && target.classList.contains('tree-title')) {
      var nodeText = (target.textContent || '').trim();
      recordAction('click', { code: "page.getByText('" + escapeText(nodeText) + "')", strategy: 'easyui-tree-click' }, {});
      return;
    }

    // EasyUI 特殊处理：点击 combo-arrow（下拉箭头）
    if (target.classList && target.classList.contains('combo-arrow')) {
      var combo = target.closest('.combo');
      var comboSelector = generateSelector(target);
      // 等待下拉出现后再点击选项
      setTimeout(function () {
        // 检查下拉面板是否出现
        var panel = document.querySelector('.combo-panel[style*="display: block"]');
        if (!panel) {
          // 没出现下拉面板，可能只是点击箭头本身
          recordAction('click', comboSelector, { description: '点击下拉箭头' });
        }
      }, 100);
      return;
    }

    // gap-antd tree-select 下拉选项点击
    if (target.closest('.gap-tree-select-dropdown') || target.closest('.gap-select-dropdown')) {
      var optText = escapeText((target.textContent || '').trim());
      if (optText) {
        var labelText = findGapFormLabel(target);
        if (labelText) {
          recordAction('select', { code: "page.getByLabel('" + escapeText(labelText) + "').getByRole('treeitem', { name: '" + optText + "' })", strategy: 'gap-antd-tree-select-click' }, { value: optText });
        } else {
          recordAction('select', { code: "page.getByRole('treeitem', { name: '" + optText + "' })", strategy: 'gap-antd-tree-select-click' }, { value: optText });
        }
        return;
      }
    }

    // gap-antd tree 节点点击
    if (target.closest('.gap-tree') && !target.closest('.gap-tree-select-dropdown')) {
      var treeItem = target.closest('[role="treeitem"]');
      if (!treeItem) treeItem = target.closest('.gap-tree-node');
      if (treeItem) {
        var nodeText = treeItem.getAttribute('title') || (treeItem.textContent || '').trim();
        if (nodeText) {
          recordAction('click', { code: "page.getByRole('treeitem', { name: '" + escapeText(nodeText) + "' })", strategy: 'gap-antd-tree-click' }, {});
          return;
        }
      }
    }

    // gap-antd tab 点击
    if (target.closest('.gap-tabs-tab')) {
      var tabEl = target.closest('.gap-tabs-tab');
      var tabText = (tabEl.textContent || '').trim();
      if (tabText) {
        recordAction('click', { code: "page.getByRole('tab', { name: '" + escapeText(tabText) + "' })", strategy: 'gap-antd-tab-click' }, {});
        return;
      }
    }

    // gap-antd dropdown 菜单项点击
    if (target.closest('.gap-dropdown-menu') || target.closest('.gap-menu-item')) {
      var menuText = (target.textContent || '').trim();
      if (menuText) {
        recordAction('click', { code: "page.getByRole('menuitem', { name: '" + escapeText(menuText) + "' })", strategy: 'gap-antd-menuitem-click' }, {});
        return;
      }
    }

    // 通用点击
    var sel = generateSelector(target);
    recordAction('click', sel, {});
  }, true);

  // ─── 输入拦截 ───
  document.addEventListener('change', function (e) {
    if (!isRecording) return;
    var target = e.target;

    // native <select> 变更
    if (target.tagName === 'SELECT') {
      var sel = generateSelector(target);
      // 查找选中的 option 文本
      var selectedOpt = target.options[target.selectedIndex];
      var value = selectedOpt ? selectedOpt.text : target.value;
      recordAction('select', sel, { value: value });
      return;
    }

    // EasyUI combobox 输入框值变更（combo 内 textbox）
    if (target.classList && target.classList.contains('textbox-text') && target.closest('.combo')) {
      // 已经通过 select 处理了，不再重复记录
      return;
    }
  }, true);

  // ─── 文本输入拦截 ───
  var inputTimer = null;
  document.addEventListener('input', function (e) {
    if (!isRecording) return;
    var target = e.target;

    if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
      // 忽略 EasyUI combobox 内的输入框（应该当作 select 处理）
      if (target.classList && target.classList.contains('textbox-text') && target.closest('.combo')) return;

      // 防抖：用户连续输入只记录一次
      if (inputTimer) clearTimeout(inputTimer);
      inputTimer = setTimeout(function () {
        var sel = generateSelector(target);
        recordAction('fill', sel, { value: target.value, description: '输入文本' });
      }, 300);
    }
  }, true);

  // ─── 导航拦截 ───
  var lastUrl = location.href;
  var navTimer = null;

  function recordNavIfChanged() {
    if (!isRecording) return;
    if (navTimer) clearTimeout(navTimer);
    navTimer = setTimeout(function () {
      if (location.href !== lastUrl) {
        recordAction('navigate', { code: "'" + location.href + "'", strategy: 'url' }, { url: location.href });
        lastUrl = location.href;
      }
    }, 500);
  }

  // 浏览器前进/后退
  window.addEventListener('popstate', recordNavIfChanged);

  // SPA pushState/replaceState 拦截（Vue/React/Angular 路由跳转）
  (function() {
    var origPushState = history.pushState;
    var origReplaceState = history.replaceState;

    history.pushState = function() {
      origPushState.apply(this, arguments);
      recordNavIfChanged();
    };

    history.replaceState = function() {
      origReplaceState.apply(this, arguments);
      recordNavIfChanged();
    };
  })();

  // ─── 页面卸载前上报剩余操作 ───
  // 注意：实时操作已通过 __recordAction 逐条上报，
  // 此处只处理卸载前还未上报的残留操作，上报后立即清空避免重复
  window.addEventListener('beforeunload', function () {
    if (recordedActions.length > 0 && typeof window.__flushActions === 'function') {
      var remaining = recordedActions.slice();
      recordedActions = [];
      window.__flushActions(remaining);
    }
  });

  // ═══════════════════════════════════════════════════════════════
  // §4  录制控制接口
  // ═══════════════════════════════════════════════════════════════

  window.__startSmartRecording = function () {
    isRecording = true;
    startTime = Date.now();
    recordedActions = [];
    lastUrl = location.href;
    console.log('[SmartRecorder] 录制已开始');
    return true;
  };

  window.__stopSmartRecording = function () {
    isRecording = false;
    var actions = recordedActions.slice();
    recordedActions = [];
    console.log('[SmartRecorder] 录制已停止，共 ' + actions.length + ' 条操作');
    return actions;
  };

  window.__isSmartRecording = function () {
    return isRecording;
  };

  // 输出框架检测结果
  console.log('[SmartRecorder] UI框架: ' + detectUIFramework() + ' | 等待启动录制...');
})();
