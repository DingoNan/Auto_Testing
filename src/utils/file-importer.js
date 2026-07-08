/**
 * 多格式测试用例文件导入器
 * 支持从 XMind (.xmind)、Excel (.xlsx/.xls)、Markdown (.md) 文件中提取测试用例
 * 输出统一的数据结构供 AI 生成脚本使用
 *
 * 统一输出格式：
 * {
 *   testCases: [{ id, title, steps[], expected[] }],
 *   metadata: { baseUrl, credentials, testData }
 * }
 */
const fs = require('fs');
const path = require('path');
const AdmZip = require('adm-zip');
const { XMLParser } = require('fast-xml-parser');
const XLSX = require('xlsx');
const Logger = require('./logger');

const logger = new Logger({ moduleName: 'file-importer' });

// XMind XML 命名空间
const XMIND_NS = 'urn:xmind:xmap:xmlns:content:2.0';

// ============ 统一输出格式 ============

/**
 * @typedef {Object} TestCase
 * @property {string} id - 用例编号，如 TC-001
 * @property {string} title - 用例名称
 * @property {string[]} steps - 操作步骤列表
 * @property {string[]} expected - 预期结果列表
 */

/**
 * @typedef {Object} ImportResult
 * @property {TestCase[]} testCases - 提取的测试用例列表
 * @property {Object} metadata - 文档元数据
 * @property {string} metadata.baseUrl - 被测系统 URL
 * @property {string[]} metadata.credentials - [账号, 密码]
 * @property {Object[]} metadata.testData - 测试数据表
 */

// ============ 入口函数 ============

/**
 * 根据文件扩展名自动选择解析器
 * @param {string} filePath - 文件路径
 * @returns {Promise<ImportResult>}
 */
async function importFromFile(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`文件不存在: ${filePath}`);
  }

  const ext = path.extname(filePath).toLowerCase();

  switch (ext) {
    case '.xmind':
      return parseXMind(filePath);
    case '.xlsx':
    case '.xls':
      return parseExcel(filePath);
    case '.md':
      return parseMarkdown(filePath);
    default:
      throw new Error(`不支持的文件格式: ${ext}，支持 .xmind / .xlsx / .xls / .md`);
  }
}

/**
 * 获取支持的文件扩展名列表
 * @returns {string[]}
 */
function getSupportedExtensions() {
  return ['.xmind', '.xlsx', '.xls', '.md'];
}

// ============ XMind 解析 ============

/**
 * 解析 XMind 文件，提取带星标的测试用例节点
 * XMind 文件实质是 zip 包，内包含 content.xml
 * 星标节点（marker-id 以 star- 开头）视为测试用例
 * 第一层子节点 → 操作步骤，第二层子节点（孙节点）→ 预期结果
 *
 * @param {string} filePath - .xmind 文件路径
 * @returns {ImportResult}
 */
function parseXMind(filePath) {
  logger.info(`正在解析 XMind 文件: ${path.basename(filePath)}`);

  // 1. 解压 XMind zip 包
  const zip = new AdmZip(filePath);
  const contentXml = zip.readAsText('content.xml');
  if (!contentXml) {
    throw new Error('XMind 文件中未找到 content.xml');
  }

  // 2. 解析 XML
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
    isArray: (name) => ['sheet', 'topic', 'marker-ref'].includes(name),
  });
  const doc = parser.parse(contentXml);
  const root = doc['xmap-content'] || doc;
  if (!root) {
    throw new Error('无法解析 XMind XML 结构');
  }

  // 3. 遍历 sheets
  // 注意：由于 isArray: ['topic']，sheet.topic 是数组 [topicObj]，需要解包
  const allCases = [];
  const sheets = root.sheet || [];
  for (const sheet of sheets) {
    const rootTopic = Array.isArray(sheet.topic) ? sheet.topic[0] : sheet.topic;
    if (rootTopic) {
      walkXMindTopics(rootTopic, [], allCases);
    }
  }

  if (allCases.length === 0) {
    logger.info('XMind 文件中未找到带星标的测试用例节点');
    logger.info('提示：在 XMind 中为目标用例节点添加星标标记');
    return { testCases: [], metadata: {} };
  }

  // 4. 转换为统一格式
  const testCases = allCases.map((c, i) => {
    const steps = [];
    const expected = [];

    for (const step of c.steps) {
      const stepLines = step.text.split(/[\n\r]+/).filter(Boolean).map(s => s.replace(/^\d+[.、]\s*/, '').trim());
      for (const sl of stepLines) {
        if (sl) steps.push(sl);
      }
      if (step.expected) {
        for (const expText of step.expected) {
          const expLines = expText.split(/[\n\r]+/).filter(Boolean).map(e => e.replace(/^\d+[.、]\s*/, '').trim());
          for (const el of expLines) {
            if (el) expected.push(el);
          }
        }
      }
    }

    const modulePath = c.modulePath.filter(Boolean);
    const title = modulePath.length > 0
      ? `[${modulePath.join(' > ')}] ${c.caseName}`
      : c.caseName;

    return {
      id: `TC-${String(i + 1).padStart(3, '0')}`,
      title,
      steps: steps.length > 0 ? steps : ['执行测试操作'],
      expected: expected.length > 0 ? expected : ['验证结果正确'],
    };
  });

  logger.info(`XMind 解析完成，提取 ${testCases.length} 个测试用例`);
  return { testCases, metadata: {} };
}

/**
 * 递归遍历 XMind topic 节点
 */
function walkXMindTopics(topic, parentPath, results) {
  const topicTitle = getXMindTopicTitle(topic);
  const currentPath = topicTitle ? [...parentPath, topicTitle] : parentPath;

  // 获取星标标记
  const markers = getXMindMarkers(topic);
  const hasStar = markers.some(m => m.startsWith('star-'));

  if (hasStar) {
    // 星标节点 = 测试用例
    const children = getXMindChildTopics(topic);
    const steps = [];

    for (const child of children) {
      const childTitle = getXMindTopicTitle(child);
      if (!childTitle) continue;

      const grandChildren = getXMindChildTopics(child);
      const childExpected = grandChildren
        .map(gc => getXMindTopicTitle(gc))
        .filter(Boolean);

      steps.push({
        text: childTitle,
        expected: childExpected,
      });
    }

    results.push({
      caseName: topicTitle || '未命名用例',
      modulePath: parentPath,
      starMarker: markers.find(m => m.startsWith('star-')) || '',
      steps,
    });
  }

  // 继续递归子节点
  for (const child of getXMindChildTopics(topic)) {
    walkXMindTopics(child, currentPath, results);
  }
}

/**
 * 获取 XMind topic 的标题文本
 */
function getXMindTopicTitle(topic) {
  if (!topic) return '';
  if (typeof topic.title === 'string') return topic.title.trim();
  if (topic.title && typeof topic.title === 'object') {
    // fast-xml-parser 可能将文本内容解析为对象
    const text = topic.title['#text'] || '';
    return text.trim();
  }
  return '';
}

/**
 * 获取 XMind topic 的所有 marker-id
 */
function getXMindMarkers(topic) {
  const markers = [];
  if (topic['marker-refs'] && topic['marker-refs']['marker-ref']) {
    const refs = topic['marker-refs']['marker-ref'];
    for (const ref of (Array.isArray(refs) ? refs : [refs])) {
      if (ref['@_marker-id']) {
        markers.push(ref['@_marker-id']);
      }
    }
  }
  return markers;
}

/**
 * 获取 XMind topic 的直接子节点列表
 */
function getXMindChildTopics(topic) {
  if (!topic.children || !topic.children.topics) return [];
  const topics = topic.children.topics;
  // topics 可能是数组（多个 type），取 type='attached' 的节点
  if (Array.isArray(topics)) {
    const attached = topics.find(t => t['@_type'] === 'attached');
    if (attached && attached.topic) {
      return Array.isArray(attached.topic) ? attached.topic : [attached.topic];
    }
    // 兜底：没有 type 属性时直接取第一个
    if (topics.length > 0 && topics[0].topic) {
      return Array.isArray(topics[0].topic) ? topics[0].topic : [topics[0].topic];
    }
    return [];
  }
  // topics 是单个对象
  if (topics.topic) {
    return Array.isArray(topics.topic) ? topics.topic : [topics.topic];
  }
  return [];
}

// ============ Excel 解析 ============

/**
 * Excel 列名映射表（中英文列名 → 标准字段）
 */
const COLUMN_MAPPINGS = [
  // 用例编号
  { patterns: ['用例编号', '用例id', '用例ID', '编号', 'id', 'tc id', 'tc_id', 'tc-id'], field: 'id' },
  // 用例名称
  { patterns: ['用例名称', '用例标题', '用例名', '测试场景', '场景', '标题', '名称', 'title', 'test case', 'testcase'], field: 'title' },
  // 操作步骤
  { patterns: ['操作步骤', '测试步骤', '步骤', '操作描述', '操作', '步骤描述', 'steps', 'step', 'test steps'], field: 'steps' },
  // 预期结果
  { patterns: ['预期结果', '预期', '期望结果', '期望', '结果', 'expected', 'expect', 'expected result'], field: 'expected' },
  // 前置条件
  { patterns: ['前置条件', '前提条件', '前置', 'precondition', 'pre-condition', 'pre_condition'], field: 'precondition' },
  // 被测系统 URL
  { patterns: ['被测系统', '被测系统url', '系统url', 'url', '测试环境', '环境地址'], field: 'baseUrl' },
  // 账号
  { patterns: ['账号', '用户名', '用户', '账户', 'username', 'account', 'user'], field: 'account' },
  // 密码
  { patterns: ['密码', '口令', 'password', 'pwd', 'pass'], field: 'password' },
  // 操作类型（零代码格式）
  { patterns: ['操作类型', '动作', 'action', 'operation'], field: 'actionType' },
  // 元素文本（零代码格式）
  { patterns: ['元素文本', '定位文本', '元素', '元素定位', 'locator', 'element', 'element text'], field: 'elementText' },
  // 输入值（零代码格式）
  { patterns: ['输入值', '值', '测试数据', '数据', 'value', 'test data', 'input'], field: 'inputValue' },
];

/**
 * 解析 Excel 文件
 * 支持标准格式（每行一个 TC，包含 用例名称/步骤/预期 列）
 * 和宽松模式（行级操作，如 操作类型/元素文本/输入值）
 * 以及兜底模式（AI 分析）
 *
 * @param {string} filePath - .xlsx/.xls 文件路径
 * @returns {ImportResult}
 */
function parseExcel(filePath) {
  logger.info(`正在解析 Excel 文件: ${path.basename(filePath)}`);

  const workbook = XLSX.readFile(filePath, { cellDates: true });
  const allTestCases = [];
  let metadata = {};

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json(sheet, { defval: '', header: 1 });

    if (data.length < 2) continue;

    // 检测表头行
    const headerRow = detectHeaderRow(data);
    if (headerRow < 0) continue;

    const headers = data[headerRow].map(h => String(h).trim().toLowerCase());
    const columnMap = mapColumns(headers);

    // 判断格式类型
    const formatType = detectFormatType(columnMap);
    logger.info(`  Sheet "${sheetName}" - ${formatType}`);

    const rows = data.slice(headerRow + 1).filter(r => r.some(c => String(c).trim() !== ''));
    const sheetCases = parseExcelRows(rows, columnMap, headers, formatType);
    allTestCases.push(...sheetCases.cases);
    metadata = { ...metadata, ...sheetCases.metadata };
  }

  // 编号归一化
  const testCases = allTestCases.map((tc, i) => ({
    ...tc,
    id: tc.id || `TC-${String(i + 1).padStart(3, '0')}`,
  }));

  logger.info(`Excel 解析完成，共提取 ${testCases.length} 个测试用例`);
  return { testCases, metadata };
}

/**
 * 检测表头行（第一行非空行，且包含至少一个已知列名模式）
 */
function detectHeaderRow(data) {
  for (let i = 0; i < Math.min(data.length, 5); i++) {
    const row = data[i];
    const cellTexts = row.map(c => String(c).trim().toLowerCase()).filter(Boolean);
    if (cellTexts.length < 2) continue;

    // 检查是否匹配已知列名
    for (const cell of cellTexts) {
      for (const mapping of COLUMN_MAPPINGS) {
        if (mapping.patterns.some(p => cell.includes(p))) {
          return i;
        }
      }
    }
  }
  // 兜底：取第一行非空行
  for (let i = 0; i < Math.min(data.length, 3); i++) {
    if (data[i].some(c => String(c).trim() !== '')) return i;
  }
  return -1;
}

/**
 * 将表头映射到标准字段
 */
function mapColumns(headers) {
  const map = {};
  for (let i = 0; i < headers.length; i++) {
    const header = headers[i];
    for (const mapping of COLUMN_MAPPINGS) {
      if (mapping.patterns.some(p => header.includes(p))) {
        map[mapping.field] = i;
        break;
      }
    }
  }
  return map;
}

/**
 * 检测 Excel 格式类型
 */
function detectFormatType(columnMap) {
  if (columnMap.id && (columnMap.steps !== undefined || columnMap.expected !== undefined)) {
    return '标准用例格式';
  }
  if (columnMap.actionType !== undefined || columnMap.elementText !== undefined) {
    return '零代码操作格式';
  }
  if (columnMap.title && (columnMap.steps !== undefined || columnMap.expected !== undefined)) {
    return '标准用例格式';
  }
  return '宽松格式';
}

/**
 * 解析 Excel 行数据
 */
function parseExcelRows(rows, columnMap, headers, formatType) {
  const cases = [];
  const metadata = {};

  // 提取全局元数据（第一行中匹配的 baseUrl、credentials）
  if (rows.length > 0) {
    const firstRow = rows[0];
    if (columnMap.baseUrl !== undefined && firstRow[columnMap.baseUrl]) {
      metadata.baseUrl = String(firstRow[columnMap.baseUrl]).trim();
    }
    if (columnMap.account !== undefined && columnMap.password !== undefined) {
      const account = firstRow[columnMap.account];
      const password = firstRow[columnMap.password];
      if (account && password) {
        metadata.credentials = [String(account).trim(), String(password).trim()];
      }
    }
  }

  if (formatType === '零代码操作格式') {
    // 零代码格式：每行是一个操作步骤，按标题分组
    return parseZeroCodeFormat(rows, columnMap);
  }

  if (formatType === '标准用例格式') {
    // 标准格式：每行一个完整 TC
    for (const row of rows) {
      const tc = buildTestCaseFromRow(row, columnMap);
      if (tc && tc.title) {
        cases.push(tc);
      }
    }
  } else {
    // 宽松格式：尝试自适应解析
    for (const row of rows) {
      const tc = buildTestCaseFromRow(row, columnMap);
      if (tc && tc.title) {
        cases.push(tc);
      }
    }
  }

  return { cases, metadata };
}

/**
 * 从单行数据构建测试用例
 */
function buildTestCaseFromRow(row, columnMap) {
  const getVal = (idx) => (idx !== undefined && row[idx] !== undefined) ? String(row[idx]).trim() : '';

  const id = getVal(columnMap.id);
  const title = getVal(columnMap.title) || id;
  const stepsRaw = getVal(columnMap.steps);
  const expectedRaw = getVal(columnMap.expected);
  const precondition = getVal(columnMap.precondition);

  if (!title && !stepsRaw) return null;

  // 解析步骤（支持编号列表、换行分隔、分号分隔）
  const steps = parseMultilineText(stepsRaw);
  const expected = parseMultilineText(expectedRaw);
  if (precondition) steps.unshift(`前置条件: ${precondition}`);

  return {
    id: id || '',
    title: title || '未命名用例',
    steps: steps.length > 0 ? steps : ['执行测试操作'],
    expected: expected.length > 0 ? expected : ['验证结果正确'],
  };
}

/**
 * 解析零代码操作格式
 * 每行是一个操作步骤，按标题字段（如果有）或连续分组
 */
function parseZeroCodeFormat(rows, columnMap) {
  const cases = [];
  let currentTC = null;
  let stepCounter = 1;

  for (const row of rows) {
    const getVal = (idx) => (idx !== undefined && row[idx] !== undefined) ? String(row[idx]).trim() : '';
    const actionType = getVal(columnMap.actionType);
    const elementText = getVal(columnMap.elementText);
    const inputValue = getVal(columnMap.inputValue);
    const description = getVal(columnMap.steps !== undefined ? columnMap.steps : -1) || '';
    const expected = getVal(columnMap.expected !== undefined ? columnMap.expected : -1) || '';

    // 如果有标题列且值变化，开启新 TC
    const title = getVal(columnMap.title !== undefined ? columnMap.title : -1);
    const id = getVal(columnMap.id !== undefined ? columnMap.id : -1);

    if (title || id) {
      if (currentTC) cases.push(currentTC);
      currentTC = {
        id: id || '',
        title: title || `测试用例 ${cases.length + 1}`,
        steps: [],
        expected: [],
      };
      stepCounter = 1;
    }

    if (!currentTC) {
      currentTC = {
        id: '',
        title: `测试用例 1`,
        steps: [],
        expected: [],
      };
    }

    // 构建操作步骤文本
    let stepText = '';
    if (actionType && elementText) {
      stepText = `${actionType} "${elementText}"`;
      if (inputValue) stepText += `，输入: ${inputValue}`;
    } else if (description) {
      stepText = description;
    } else if (actionType) {
      stepText = actionType;
    }

    if (stepText) {
      currentTC.steps.push(stepText);
    }

    if (expected) {
      currentTC.expected.push(expected);
    }
  }

  if (currentTC) cases.push(currentTC);

  // 如果没有分组的标题，合并为一个 TC
  if (cases.length === 1 && !cases[0].title) {
    cases[0].title = '测试操作流程';
  }

  return { cases, metadata: {} };
}

/**
 * 解析多行文本为步骤数组
 * 支持编号列表（1. 2. 3.）、换行分隔、分号分隔
 */
function parseMultilineText(text) {
  if (!text) return [];

  // 尝试按编号分隔（1. xxx / 2. xxx）
  const numberedItems = text.split(/\d+[.、\)]\s*/).filter(Boolean).map(s => s.trim());
  if (numberedItems.length > 1) {
    return numberedItems.filter(Boolean);
  }

  // 按换行符分隔
  const byNewline = text.split(/[\n\r]+/).map(s => s.trim()).filter(Boolean);
  if (byNewline.length > 1) {
    return byNewline;
  }

  // 按分号/中文分号分隔
  const bySemicolon = text.split(/[;；]/).map(s => s.trim()).filter(Boolean);
  if (bySemicolon.length > 1) {
    return bySemicolon;
  }

  return [text.trim()];
}

// ============ Markdown 解析（复用 recorder 现有逻辑）============

/**
 * 解析测试用例 Markdown 文件
 * 兼容主项目 specs/ 目录标准格式
 * @param {string} filePath - .md 文件路径
 * @returns {ImportResult}
 */
function parseMarkdown(filePath) {
  const content = fs.readFileSync(filePath, 'utf-8');
  const lines = content.split('\n');

  // 元数据提取
  const metadata = {
    baseUrl: '',
    credentials: [],
    testData: [],
  };

  let inBasicInfo = false;
  let testDataHeaders = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (/^##\s+基本信息/.test(line)) { inBasicInfo = true; continue; }
    if (/^##\s+测试数据/.test(line)) { inBasicInfo = false; continue; }
    if (/^##\s+/.test(line)) { inBasicInfo = false; continue; }

    if (inBasicInfo && trimmed.startsWith('|') && trimmed.endsWith('|')) {
      const cells = trimmed.split('|').map(c => c.trim().replace(/\*\*/g, '')).filter(Boolean);
      if (cells.length >= 2) {
        const key = cells[0];
        const val = cells[1];
        if (key.includes('被测系统') && val) metadata.baseUrl = val;
        if (key.includes('测试环境')) {
          const parts = val.split(/\s*\/\s*/);
          if (parts.length >= 2) metadata.credentials = [parts[0].trim(), parts[1].trim()];
        }
      }
    }

    // 测试数据表
    if (trimmed.startsWith('|') && !trimmed.includes('---')) {
      const dataCells = trimmed.split('|').map(c => c.trim().replace(/^`|`$/g, '')).filter(Boolean);
      if (dataCells.length >= 4 && dataCells[0] === '账号') {
        testDataHeaders = dataCells;
        continue;
      }
      if (testDataHeaders.length > 0 && dataCells.length >= 2) {
        const account = dataCells[0].replace(/[`"()（空）]/g, '').trim();
        const password = dataCells[1].replace(/[`"()（空）]/g, '').trim();
        if (account || password) metadata.testData.push({ account, password });
      }
    }
  }

  // TC 提取
  const testCases = [];
  let currentTC = null;
  let section = null;

  for (const line of lines) {
    const tcMatch = line.match(/^###\s+(TC-[\w-]+)\s*[:：）]?\s*(.+)/);
    if (tcMatch) {
      if (currentTC) testCases.push(currentTC);
      currentTC = {
        id: tcMatch[1].trim(),
        title: `${tcMatch[1].trim()}: ${tcMatch[2].trim()}`,
        steps: [],
        expected: [],
      };
      section = null;
      continue;
    }

    if (!currentTC) continue;

    if (line.includes('操作步骤')) { section = 'steps'; continue; }
    if (line.includes('预期结果')) { section = 'expected'; continue; }
    if (/^#{1,4}\s/.test(line)) { section = null; continue; }

    if (section === 'steps') {
      const stepMatch = line.match(/^\s*\d+[.、]\s*(.+)/);
      if (stepMatch) currentTC.steps.push(stepMatch[1].trim());
    }

    if (section === 'expected') {
      const trimmedExp = line.replace(/^-\s*/, '').trim();
      if (trimmedExp) currentTC.expected.push(trimmedExp);
    }
  }

  if (currentTC) testCases.push(currentTC);

  if (testCases.length === 0) {
    logger.info('MD 文件中未识别到标准测试用例格式，将降级为全文导入');
    return {
      testCases: [{
        id: 'TC-001',
        title: path.basename(filePath, '.md'),
        steps: ['参考需求文档'],
        expected: ['验证功能正确'],
      }],
      metadata,
    };
  }

  return { testCases, metadata };
}

/**
 * 对已存在的 specs/ 目录做增量更新
 * 同名用例对比步骤和预期结果，无变化跳过
 * @param {TestCase[]} newCases - 新解析的用例
 * @param {string} specsDir - specs/ 目录路径
 * @returns {Object} { generated, updated, skipped, files }
 */
function incrementalUpdate(newCases, specsDir) {
  if (!fs.existsSync(specsDir)) {
    fs.mkdirSync(specsDir, { recursive: true });
  }

  // 扫描现有文件
  const existingFiles = {};
  let maxIndex = 0;
  if (fs.existsSync(specsDir)) {
    for (const f of fs.readdirSync(specsDir)) {
      const m = f.match(/^TC-(\d+)_/);
      if (m) {
        const idx = parseInt(m.group(1));
        existingFiles[f] = { idx, path: path.join(specsDir, f) };
        if (idx > maxIndex) maxIndex = idx;
      }
    }
  }

  let generated = 0;
  let updated = 0;
  let skipped = 0;
  const resultFiles = [];

  for (const tc of newCases) {
    // 清理文件名
    const safeName = tc.title.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').substring(0, 100);
    const expectedFilename = `TC-${tc.id}_${safeName}.md`;

    // 检查同名文件（通过 id 匹配）
    const existingKey = Object.keys(existingFiles).find(f => f.includes(`TC-${tc.id}_`));

    if (existingKey) {
      // 对比内容
      const existingPath = existingFiles[existingKey].path;
      const oldContent = fs.readFileSync(existingPath, 'utf-8');
      const newContent = formatSingleTC(tc, specsDir);

      // 提取步骤和预期文本进行比较
      const oldSteps = extractStepsFromMd(oldContent);
      const newSteps = extractStepsFromMd(newContent);

      if (oldSteps === newSteps) {
        resultFiles.push(existingKey);
        skipped++;
        continue;
      }

      // 有变化：更新
      fs.writeFileSync(existingPath, newContent, 'utf-8');
      resultFiles.push(existingKey);
      updated++;
    } else {
      // 新用例
      const content = formatSingleTC(tc, specsDir);
      const filePath = path.join(specsDir, expectedFilename);
      fs.writeFileSync(filePath, content, 'utf-8');
      resultFiles.push(expectedFilename);
      generated++;
    }
  }

  return { generated, updated, skipped, files: resultFiles };
}

/**
 * 将单个用例格式化为 specs/ 标准 MD 格式
 */
function formatSingleTC(tc, specsDir) {
  const lines = [];
  lines.push(`### ${tc.id}: ${tc.title.replace(/^TC-[\w-]+:\s*/, '')}`);
  lines.push('');
  lines.push('- 操作步骤:');
  tc.steps.forEach((step, i) => {
    lines.push(`  ${i + 1}. ${step}`);
  });
  lines.push('');
  lines.push('- 预期结果:');
  tc.expected.forEach(exp => {
    lines.push(`  - ${exp}`);
  });
  lines.push('');
  return lines.join('\n');
}

/**
 * 从 MD 内容中提取步骤文本（用于对比）
 */
function extractStepsFromMd(content) {
  const match = content.match(/- 操作步骤:\n([\s\S]*?)(?=- 预期结果:|$)/);
  if (!match) return '';
  return match[1].replace(/^\s*\d+\.\s*/gm, '').trim();
}

module.exports = {
  importFromFile,
  getSupportedExtensions,
  parseXMind,
  parseExcel,
  parseMarkdown,
  incrementalUpdate,
};
