/**
 * Prompt 模板管理器
 *
 * ═══════════════════════════════════════════════════════════
 *  Prompt 模板体系 — 使用说明
 * ═══════════════════════════════════════════════════════════
 *
 * 【体系架构】
 *   prompt-templates/
 *   ├── index.json                 ← 模板注册表（定义所有模板元信息）
 *   ├── PromptTemplateManager.js   ← 模板渲染引擎（本文件）
 *   ├── login-test.md              ← 具体模板文件（.md 格式）
 *   ├── form-test.md
 *   └── ...
 *
 * 【模板语法】
 *   1. 变量替换:     {{varName}}
 *   2. 多行注入:     {{{varName}}}  （用于 ARIA 快照等多行文本）
 *   3. 条件显示:     {{#if varName}}...{{/if}}
 *   4. 条件否定:     {{#unless varName}}...{{/unless}}
 *   5. 循环遍历:     {{#each items}}{{this}}{{/each}}
 *   6. 对象遍历:     {{#each items}}{{key}}: {{value}}{{/each}}
 *
 * 【如何添加新模板】
 *   1. 在 prompt-templates/ 下创建 .md 模板文件
 *   2. 在 index.json 的 templates 数组中注册（id唯一）
 *   3. 重启 Agent 后自动加载
 *
 * 【变量注入规则】
 *   模板中引用的变量通过 render() 的 vars 参数传入：
 *   - description: 测试需求的自然语言描述
 *   - url: 目标页面 URL
 *   - pageStructure: { snapshot, title } ARIA 快照对象
 *   - expectedResult: 预期结果的文字描述
 *   - assertions: 断言列表（数组，配合 {{#each}}）
 *   - 任何自定义变量（如 username, password）
 *
 * 【模板匹配规则】
 *   当不指定模板ID时，系统自动根据描述关键词匹配：
 *   - 含"登录/登出/login/auth" → 登录模板
 *   - 含"表格/分页/列表"       → 表格模板
 *   - 含"表单/新增/编辑/填写"   → 表单模板
 *   - 含"查询/搜索/筛选"       → 查询模板
 *   - 含"iframe"               → iframe 模板
 *   详见 _calcMatchScore() 中的关键词映射
 *
 * 【与 Agents 集成】
 *   - test-generator.js: 自动根据测试描述推荐模板并渲染
 *   - test-planner.js:   注入模板目录到规划上下文
 *   - test-healer.js:    注入项目上下文到诊断 Prompt
 *
 * ═══════════════════════════════════════════════════════════
 *
 * 职责：
 * 1. 从 prompt-templates/ 目录加载模板注册表和模板文件
 * 2. 支持模板变量替换 ({{VAR_NAME}})
 * 3. 支持动态上下文注入（ARIA 快照、页面标题等）
 * 4. 支持条件区块（{{#if VAR}} ... {{/if}} / {{#unless VAR}} ... {{/unless}}）
 * 5. 支持 forEach 循环（{{#each items}} ... {{/each}}）
 * 6. 提供模板自动匹配推荐
 *
 * 使用示例：
 *   const tmpl = new PromptTemplateManager();
 *   await tmpl.init();
 *   const prompt = tmpl.render('login-test', {
 *     url: 'http://localhost:8080',
 *     username: 'admin',
 *     password: '123456',
 *     pageStructure: ariaSnapshot,
 *   });
 */

const fs = require('fs');
const path = require('path');

class PromptTemplateManager {
  constructor(options = {}) {
    this.templateDir = options.templateDir || path.resolve(__dirname, '../prompt-templates');
    this.registry = null;
    this.templates = {};
    this.systemPrompt = '';
  }

  /**
   * 初始化：加载注册表和所有模板文件
   */
  async init() {
    await this.loadRegistry();
    await this.loadAllTemplates();
    return this;
  }

  /**
   * 加载模板注册表 index.json
   */
  async loadRegistry() {
    const indexPath = path.join(this.templateDir, 'index.json');
    if (!fs.existsSync(indexPath)) {
      throw new Error(`模板注册表不存在: ${indexPath}`);
    }
    const raw = fs.readFileSync(indexPath, 'utf-8');
    this.registry = JSON.parse(raw);
    this.systemPrompt = this.registry.defaultSystemPrompt || '';
  }

  /**
   * 加载所有模板文件内容
   */
  async loadAllTemplates() {
    if (!this.registry || !this.registry.templates) {
      throw new Error('请先调用 loadRegistry() 加载注册表');
    }
    for (const meta of this.registry.templates) {
      const filePath = path.join(this.templateDir, meta.file);
      if (fs.existsSync(filePath)) {
        this.templates[meta.id] = {
          meta,
          content: fs.readFileSync(filePath, 'utf-8'),
        };
      } else {
        console.warn(`[PromptTemplate] 模板文件缺失: ${meta.file} (id: ${meta.id})`);
      }
    }
  }

  // ============================================================
  // 模板渲染
  // ============================================================

  /**
   * 渲染指定模板
   * @param {string} templateId - 模板 ID（对应 index.json 中的 id）
   * @param {object} vars - 插值变量 { url, pageStructure, ... }
   * @param {object} options - 可选参数 { systemPrompt, outputType, ... }
   * @returns {string} 渲染后的完整 Prompt
   */
  render(templateId, vars = {}, options = {}) {
    const templateObj = this.templates[templateId];
    if (!templateObj) {
      throw new Error(`模板不存在: ${templateId}，可用模板: ${Object.keys(this.templates).join(', ')}`);
    }

    let content = templateObj.content;

    // 1. 条件区块处理 ({{#if VAR}}...{{/if}} / {{#unless VAR}}...{{/unless}})
    content = this._processConditionalBlocks(content, vars);

    // 2. forEach 循环处理 ({{#each items}}...{{/each}})
    content = this._processEachBlocks(content, vars);

    // 3. 简单变量替换 ({{VAR_NAME}})
    content = this._processVariables(content, vars);

    // 4. 构建完整的 Prompt 结构
    return this._buildPrompt(templateId, content, vars, options);
  }

  /**
   * 从自然语言描述自动推荐最佳模板
   * @param {string} description - 测试需求自然语言描述
   * @returns {object|null} 匹配的模板元信息 { id, name, matchScore, ... }
   */
  suggestTemplate(description) {
    if (!this.registry || !this.registry.templates) return null;

    const desc = description.toLowerCase();
    const results = this.registry.templates.map(t => {
      const score = this._calcMatchScore(t, desc);
      return { ...t, matchScore: score };
    });

    results.sort((a, b) => b.matchScore - a.matchScore);
    return results[0].matchScore > 0 ? results[0] : null;
  }

  /**
   * 搜索模板
   * @param {string} keyword - 搜索关键词
   * @returns {Array} 匹配的模板列表
   */
  searchTemplates(keyword) {
    if (!this.registry || !this.registry.templates) return [];
    const kw = keyword.toLowerCase();
    return this.registry.templates.filter(t => {
      return t.name.toLowerCase().includes(kw)
        || t.description.toLowerCase().includes(kw)
        || t.tags.some(tag => tag.toLowerCase().includes(kw))
        || t.category.toLowerCase().includes(kw);
    });
  }

  /**
   * 获取所有模板列表
   */
  getAllTemplates() {
    return this.registry ? this.registry.templates : [];
  }

  /**
   * 获取系统 Prompt
   */
  getSystemPrompt(customPrompt) {
    return customPrompt || this.systemPrompt;
  }

  // ============================================================
  // 内部方法
  // ============================================================

  /**
   * 处理条件区块
   * {{#if VAR}}内容{{/if}}
   * {{#unless VAR}}内容{{/unless}}
   */
  _processConditionalBlocks(content, vars) {
    // {{#if VAR}}...{{/if}} — 当变量存在且非空时保留内容
    content = content.replace(/\{\{#if\s+([^}]+)\}\}([\s\S]*?)\{\{\/if\}\}/g, (match, varName, blockContent) => {
      const value = this._resolveVar(varName.trim(), vars);
      return (value !== undefined && value !== null && value !== '' && value !== false) ? blockContent : '';
    });

    // {{#unless VAR}}...{{/unless}} — 当变量不存在或为空时保留内容
    content = content.replace(/\{\{#unless\s+([^}]+)\}\}([\s\S]*?)\{\{\/unless\}\}/g, (match, varName, blockContent) => {
      const value = this._resolveVar(varName.trim(), vars);
      return (value === undefined || value === null || value === '' || value === false) ? blockContent : '';
    });

    return content;
  }

  /**
   * 处理 forEach 循环
   * {{#each items}}<li>{{this}}</li>{{/each}}
   * {{#each items}}<li>{{name}}: {{value}}</li>{{/each}}
   */
  _processEachBlocks(content, vars) {
    return content.replace(/\{\{#each\s+([^}]+)\}\}([\s\S]*?)\{\{\/each\}\}/g, (match, varName, template) => {
      const items = this._resolveVar(varName.trim(), vars);
      if (!Array.isArray(items) || items.length === 0) return '';

      return items.map(item => {
        let itemContent = template;
        // 如果是简单值 (string/number)，替换 {{this}}
        if (typeof item !== 'object' || item === null) {
          itemContent = itemContent.replace(/\{\{this\}\}/g, String(item));
        } else {
          // 如果是对象，替换 {{key}}
          itemContent = itemContent.replace(/\{\{(\w+)\}\}/g, (m, key) => {
            return item[key] !== undefined ? String(item[key]) : m;
          });
        }
        return itemContent;
      }).join('\n');
    });
  }

  /**
   * 简单变量替换
   * {{VAR_NAME}} — 替换为变量值（自动转义）
   * {{{VAR_NAME}}} — 替换为原始值（不转义，用于多行文本）
   */
  _processVariables(content, vars) {
    // 先处理 {{{VAR}}}（不转义，用于多行文本注入）
    content = content.replace(/\{\{\{([^}]+)\}\}\}/g, (match, varName) => {
      const value = this._resolveVar(varName.trim(), vars);
      return value !== undefined ? String(value) : match;
    });

    // 再处理 {{VAR}}（普通替换）
    content = content.replace(/\{\{([^}]+)\}\}/g, (match, varName) => {
      const value = this._resolveVar(varName.trim(), vars);
      return value !== undefined ? String(value) : match;
    });

    return content;
  }

  /**
   * 解析变量名（支持嵌套路径如 pageStructure.snapshot）
   */
  _resolveVar(varPath, vars) {
    const parts = varPath.split('.');
    let current = vars;
    for (const part of parts) {
      if (current === null || current === undefined || typeof current !== 'object') {
        return undefined;
      }
      current = current[part];
    }
    return current;
  }

  /**
   * 计算模板匹配度
   */
  _calcMatchScore(template, desc) {
    let score = 0;
    const keywords = [
      { words: ['登录', 'login', '认证', 'auth', '登出', 'logout'], templateTag: '登录' },
      { words: ['菜单', '导航', 'menu', '侧边栏', 'tree', '左侧'], templateTag: '菜单' },
      { words: ['表格', 'table', '列表', '分页', 'grid', 'datatable'], templateTag: '表格' },
      { words: ['表单', 'form', '新增', '编辑', '添加', '填写'], templateTag: '表单' },
      { words: ['查询', '搜索', '筛选', 'search', 'filter', '条件'], templateTag: '查询' },
      { words: ['iframe', '内嵌', '子页面', 'frame'], templateTag: 'iframe' },
      { words: ['审批', '工作流', 'workflow', '审核', '流程'], templateTag: '工作流' },
      { words: ['上传', '下载', 'upload', 'download', '附件', '导入', '导出'], templateTag: '上传' },
      { words: ['权限', '角色', 'role', 'permission', 'rbac'], templateTag: '角色' },
      { words: ['弹窗', '模态', 'modal', 'dialog', '确认', '提示'], templateTag: '弹窗' },
      { words: ['报表', 'report', '打印', 'print', 'excel', 'pdf'], templateTag: '报表' },
      { words: ['api', '接口', 'http', 'post', 'get', 'rest'], templateTag: 'API' },
    ];

    for (const rule of keywords) {
      for (const word of rule.words) {
        if (desc.includes(word)) {
          // 匹配到 tag 的权重更高
          if (template.tags.some(t => t.toLowerCase().includes(rule.templateTag.toLowerCase()))) {
            score += 3;
          } else if (template.name.toLowerCase().includes(rule.templateTag.toLowerCase())) {
            score += 2;
          } else {
            score += 1;
          }
          break;
        }
      }
    }
    return score;
  }

  /**
   * 构建完整 Prompt（system + user 消息结构）
   */
  _buildPrompt(templateId, renderedContent, vars, options) {
    const customSystem = options.systemPrompt;
    const systemPart = customSystem || this.systemPrompt;

    // 组合目标 URL
    const urlInfo = vars.url ? `## 目标页面\nURL: ${vars.url}\n` : '';

    // 组合 ARIA 快照（如果已注入，模板本身也会处理）
    let snapshotBlock = '';
    if (vars.pageStructure) {
      if (typeof vars.pageStructure === 'string') {
        snapshotBlock = `\n## 页面 ARIA 结构快照\n${vars.pageStructure.substring(0, 4000)}`;
      } else if (vars.pageStructure.snapshot) {
        snapshotBlock = `\n## 页面 ARIA 结构快照\n${vars.pageStructure.snapshot.substring(0, 4000)}`;
      }
    }

    return {
      system: systemPart,
      prompt: [urlInfo, renderedContent, snapshotBlock].filter(Boolean).join('\n'),
    };
  }
}

module.exports = PromptTemplateManager;
