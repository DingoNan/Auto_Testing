/**
 * AI 测试规划 Agent
 * 分析应用页面结构，生成结构化测试计划
 */
const OllamaClient = require('../../Auto_Testing-v1.0/src/ollama/client');

class TestPlannerAgent {
  constructor() {
    this.ollama = new OllamaClient();
  }

  /**
   * 基于页面 DOM 结构和需求描述生成测试计划
   * @param {object} pageContext - 页面上下文 { url, domStructure, features }
   * @param {string} requirement - 测试需求描述
   * @returns {Promise<string>} Markdown 格式的测试计划
   */
  async plan(pageContext, requirement) {
    const systemPrompt = `你是一个专业的测试规划专家。根据提供的页面信息和测试需求，生成详细的测试计划。
测试计划应包含：
1. 测试场景列表（正常流程、异常流程、边界值）
2. 每个场景的测试步骤（精确到操作动作）
3. 预期结果（可验证的断言标准）
4. 测试数据要求

请用 Markdown 格式输出。`;

    const prompt = `## 页面信息
URL: ${pageContext.url || '未知'}
页面主要功能: ${pageContext.features || '待分析'}

## DOM 结构摘要
${(pageContext.domStructure || '未知').substring(0, 3000)}

## 测试需求
${requirement}

请根据以上信息生成详细的测试计划。`;

    const result = await this.ollama.generate(prompt, {
      system: systemPrompt,
      temperature: 0.3,
      maxTokens: 8192,
    });

    return result.response;
  }

  /**
   * 将测试计划保存到 specs 目录
   * @param {string} plan - Markdown 测试计划
   * @param {string} name - 计划名称
   * @returns {string} 保存路径
   */
  async savePlan(plan, name) {
    const fs = require('fs');
    const path = require('path');
    const specsDir = path.resolve(process.cwd(), 'specs');
    
    if (!fs.existsSync(specsDir)) {
      fs.mkdirSync(specsDir, { recursive: true });
    }

    const filePath = path.join(specsDir, `${name}.md`);
    fs.writeFileSync(filePath, plan, 'utf-8');
    console.log(`[TestPlanner] 测试计划已保存: ${filePath}`);
    return filePath;
  }
}

module.exports = TestPlannerAgent;
