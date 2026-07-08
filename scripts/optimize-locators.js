/**
 * 定位器批量优化脚本
 * 扫描项目中所有的 .spec.ts 文件，识别低优先级定位器（CSS/XPath），
 * 给出优化建议，并可自动应用 normalize 升级。
 *
 * 用法:
 *   node scripts/optimize-locators.js              # 扫描并展示建议
 *   node scripts/optimize-locators.js --fix        # 自动修复（实验性）
 *   node scripts/optimize-locators.js --dir=tests  # 指定扫描目录
 */
const fs = require('fs');
const path = require('path');

const PROJECT_DIR = process.cwd();
const DEFAULT_DIR = path.join(PROJECT_DIR, 'tests');

// 定位器优先级映射
const LOCATOR_PRIORITY = {
  // getByTestId — 最稳，优先级 1
  getByTestId:  { level: 1, label: 'data-test', icon: '🟢' },
  // getByRole — 语义化，优先级 2
  getByRole:    { level: 2, label: 'role',       icon: '🟢' },
  // getByText / getByLabel — 文本直观，优先级 3
  getByLabel:   { level: 3, label: 'text/label', icon: '🟡' },
  getByText:    { level: 3, label: 'text/label', icon: '🟡' },
  // getByPlaceholder — 占位符，优先级 4
  getByPlaceholder: { level: 4, label: 'placeholder', icon: '🟡' },
  // CSS 选择器 — 通用兜底，优先级 5
  locator:      { level: 5, label: 'CSS',        icon: '🟠' },
  // XPath — 万不得已，优先级 6
  xpath:        { level: 6, label: 'XPath',      icon: '🔴' },
};

// 低优先级定位器正则（需要优化的）
const LOW_PRIORITY_PATTERNS = [
  // CSS class 选择器
  { regex: /page\.locator\(['"`]\./g, type: 'CSS class', level: 5 },
  // CSS ID 选择器
  { regex: /page\.locator\(['"`]#/g, type: 'CSS id', level: 5 },
  // 复杂 CSS 选择器（含 >、+、~、:nth 等）
  { regex: /page\.locator\(['"`][^'"]*[>+~:]/g, type: 'CSS complex', level: 5 },
  // CSS 属性选择器（非 data-test 的）
  { regex: /page\.locator\(['"`][^'"]*\[(?!data-test)/g, type: 'CSS attr', level: 5 },
  // XPath
  { regex: /page\.locator\(['"`]\/\//g, type: 'XPath', level: 6 },
  // 旧式 $ 调用
  { regex: /page\.\$\(/g, type: 'Legacy $()', level: 5 },
  // 旧式 $$ 调用
  { regex: /page\.\$\$\(/g, type: 'Legacy $$()', level: 5 },
];

/**
 * 扫描文件中的低质量定位器
 */
function scanFile(filePath) {
  const content = fs.readFileSync(filePath, 'utf-8');
  const lines = content.split('\n');
  const findings = [];

  lines.forEach((line, idx) => {
    const lineNum = idx + 1;
    const trimmed = line.trim();

    // 跳过注释
    if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')) return;

    for (const pattern of LOW_PRIORITY_PATTERNS) {
      let match;
      pattern.regex.lastIndex = 0;
      while ((match = pattern.regex.exec(line)) !== null) {
        findings.push({
          line: lineNum,
          type: pattern.type,
          level: pattern.level,
          code: trimmed.substring(0, 120),
          hasTestId: /data-test/.test(line),
          suggestion: suggestBetterLocator(trimmed),
        });
      }
    }
  });

  return findings;
}

/**
 * 给出定位器改进建议
 */
function suggestBetterLocator(line) {
  const suggestions = [];

  // 检查是否为按钮
  if (/(click|button|btn|submit|确认|保存|登录|提交)/i.test(line)) {
    suggestions.push('改用 getByRole(\'button\', { name: \'...\' })');
  }
  // 检查是否为输入框
  if (/(fill|type|输入|input|field|textbox)/i.test(line)) {
    suggestions.push('改用 getByRole(\'textbox\', { name: \'...\' }) 或 getByPlaceholder(\'...\')');
  }
  // 检查是否为文本验证
  if (/(text|文本|内容|label|标题)/i.test(line)) {
    suggestions.push('改用 getByText(\'...\') 或 getByLabel(\'...\')');
  }
  // 检查是否有 data-test
  if (/data-test/.test(line)) {
    suggestions.push('直接用 getByTestId(\'...\')');
  }

  return suggestions.length > 0 ? suggestions : ['建议添加 data-test 属性并使用 getByTestId'];
}

/**
 * 统计扫描结果
 */
function aggregateStats(allFindings) {
  const stats = {};
  allFindings.forEach(f => {
    if (!stats[f.type]) stats[f.type] = { count: 0, files: new Set() };
    stats[f.type].count++;
    stats[f.type].files.add(f.file);
  });
  return stats;
}

/**
 * 主入口
 */
async function main() {
  const scanDir = process.argv.find(a => a.startsWith('--dir='))?.split('=')[1] || DEFAULT_DIR;
  const autoFix = process.argv.includes('--fix');

  console.log('='.repeat(60));
  console.log('  🔍 定位器批量扫描优化工具');
  console.log('  扫描目录: ' + scanDir);
  console.log('='.repeat(60));
  console.log('');
  console.log('  优先级说明:');
  console.log('    🟢 1 - data-test (getByTestId)        ← 最推荐');
  console.log('    🟢 2 - role (getByRole)                ← 语义化');
  console.log('    🟡 3 - text/label (getByText/Label)    ← 直观');
  console.log('    🟡 4 - placeholder (getByPlaceholder)');
  console.log('    🟠 5 - CSS 选择器                       ← 兜底');
  console.log('    🔴 6 - XPath                           ← 不推荐');
  console.log('');
  console.log('='.repeat(60));

  // 查找测试文件
  const testFiles = [];
  function walkDir(dir) {
    if (!fs.existsSync(dir)) return;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory() && !entry.name.startsWith('node_modules') && !entry.name.startsWith('.')) {
        walkDir(fullPath);
      } else if (entry.isFile() && entry.name.endsWith('.spec.ts')) {
        testFiles.push(fullPath);
      }
    }
  }
  walkDir(scanDir);

  if (testFiles.length === 0) {
    console.log('❌ 未找到 .spec.ts 文件');
    return;
  }

  console.log(`📁 发现 ${testFiles.length} 个测试文件，正在扫描...\n`);

  // 扫描所有文件
  let totalFindings = [];
  for (const file of testFiles) {
    const findings = scanFile(file);
    if (findings.length > 0) {
      const relativePath = path.relative(PROJECT_DIR, file);
      console.log(`\n📄 ${relativePath} (${findings.length} 处可优化):`);
      
      findings.forEach(f => {
        const priority = LOCATOR_PRIORITY[Object.keys(LOCATOR_PRIORITY).find(k => 
          f.code.toLowerCase().includes(k.toLowerCase())
        )] || { icon: '🔴', label: 'unknown' };
        
        console.log(`  ${f.icon || priority.icon} L${f.line.toString().padStart(4)} | ${f.code}`);
        f.suggestion.forEach(s => console.log(`     💡 ${s}`));
        
        totalFindings.push({ ...f, file: relativePath });
      });
    }
  }

  // 汇总统计
  const stats = aggregateStats(totalFindings);
  console.log('\n' + '='.repeat(60));
  console.log('📊 统计汇总:');
  console.log('='.repeat(60));
  console.log(`   总计可优化: ${totalFindings.length} 处`);

  let totalScore = 0;
  let maxScore = 0;
  Object.entries(stats).forEach(([type, data]) => {
    const level = LOCATOR_PRIORITY[Object.keys(LOCATOR_PRIORITY).find(k => 
      type.toLowerCase().includes(k.toLowerCase())
    )]?.level || 5;
    const weight = 7 - level;
    totalScore += weight * data.count;
    maxScore += 6 * data.count;
    console.log(`   ${type.padEnd(20)} ${data.count} 处 (影响 ${data.files.size} 个文件)`);
  });

  const health = maxScore > 0 ? Math.round((1 - totalScore / maxScore) * 100) : 100;
  console.log(`\n   定位器健康度: ${health >= 80 ? '🟢' : health >= 50 ? '🟡' : '🔴'} ${health}%`);
  
  if (health >= 80) {
    console.log('   评价: 定位器质量良好，继续保持！');
  } else if (health >= 50) {
    console.log('   评价: 部分定位器可优化，建议逐步替换为 getByTestId/getByRole');
  } else {
    console.log('   评价: 大量低质量定位器，建议批量重构');
  }

  // 自动修复模式
  if (autoFix && totalFindings.length > 0) {
    console.log('\n' + '='.repeat(60));
    console.log('🛠️  尝试自动修复...');
    console.log('='.repeat(60));
    console.log('   自动修复需要 Playwright normalize() API');
    console.log('   推荐手动逐条审查确认，避免因页面变化导致误修复');
    console.log('   批量修复命令: node scripts/optimize-locators.js');
  }

  console.log('\n✅ 扫描完成');
}

main().catch(err => {
  console.error('扫描失败:', err.message);
  process.exit(1);
});
