/**
 * AI 客户端模块
 * 支持两种模式：
 * 1. 本地 Ollama 模式（默认） — 调用本地的 Ollama 服务
 * 2. 云 DeepSeek 模式 — 调用 DeepSeek 云端 API（OpenAI 兼容格式）
 *
 * 通过 .env 中的 CLOUD_AI_ENABLED 切换（false=本地 Ollama，true=云端 DeepSeek）
 */
const http = require('http');
const https = require('https');
const Logger = require('../utils/logger');

const logger = new Logger({ moduleName: 'ai-client' });

class OllamaClient {
  constructor(options = {}) {
    // === 本地 Ollama 配置 ===
    this.host = options.host || process.env.OLLAMA_HOST || 'http://localhost:11434';
    this.defaultModel = options.model || process.env.OLLAMA_MODEL || 'qwen2.5-coder:32b';
    this.visionModel = options.visionModel || process.env.OLLAMA_VISION_MODEL || 'llama3.2-vision:latest';
    this.timeout = options.timeout || 120000;

    // === 云端 DeepSeek 配置 ===
    this.cloudEnabled = process.env.CLOUD_AI_ENABLED === 'true';
    this.deepseekApiKey = process.env.DEEPSEEK_API_KEY || '';
    this.deepseekBaseUrl = process.env.DEEPSEEK_API_BASE || 'https://api.deepseek.com/v1';
    this.deepseekModel = process.env.DEEPSEEK_MODEL || 'deepseek-v4-flash';
    this.deepseekVisionModel = process.env.DEEPSEEK_VISION_MODEL || 'deepseek-v4-pro';
  }

  /**
   * 判断当前是否为云模式
   */
  _isCloudMode() {
    return this.cloudEnabled;
  }

  /**
   * 获取当前模式的显示名称
   */
  _modeLabel() {
    return this._isCloudMode() ? 'DeepSeek' : 'Ollama';
  }

  // ============ 本地 Ollama API 方法 ============

  /**
   * 获取 Ollama 基础 URL 的解析对象
   */
  _parseUrl() {
    let rawHost = this.host;
    if (!/^https?:\/\//i.test(rawHost)) {
      rawHost = `http://${rawHost}`;
    }
    const url = new URL(rawHost);
    return {
      hostname: url.hostname,
      port: url.port || 11434,
      protocol: url.protocol === 'https:' ? https : http,
    };
  }

  /**
   * 发送 HTTP 请求（通用）
   */
  _request(method, path, body, extraHeaders = {}) {
    const { hostname, port, protocol } = this._parseUrl();
    return new Promise((resolve, reject) => {
      const options = {
        hostname,
        port,
        path,
        method,
        timeout: this.timeout,
        headers: {
          'Content-Type': 'application/json',
          ...extraHeaders,
        },
      };

      const req = protocol.request(options, (res) => {
        let data = '';
        res.on('data', (chunk) => { data += chunk; });
        res.on('end', () => {
          try {
            const parsed = JSON.parse(data);
            if (parsed.error) {
              reject(new Error(`${this._modeLabel()} 错误: ${parsed.error}`));
            } else {
              resolve(parsed);
            }
          } catch {
            resolve({ response: data });
          }
        });
      });

      req.on('error', (err) => reject(err));
      req.on('timeout', () => {
        req.destroy();
        reject(new Error(`请求超时 (${this.timeout}ms)`));
      });

      if (body) {
        req.write(JSON.stringify(body));
      }
      req.end();
    });
  }

  // ============ 云端 DeepSeek API（OpenAI 兼容格式）============

  /**
   * 解析 DeepSeek API 基础 URL
   */
  _parseDeepSeekUrl() {
    const url = new URL(this.deepseekBaseUrl);
    return {
      hostname: url.hostname,
      port: url.port || 443,
      protocol: https,
      pathPrefix: url.pathname.replace(/\/$/, ''),
    };
  }

  /**
   * 发送请求到 DeepSeek API
   */
  _deepseekRequest(method, path, body) {
    const { hostname, port, protocol, pathPrefix } = this._parseDeepSeekUrl();

    return new Promise((resolve, reject) => {
      const options = {
        hostname,
        port,
        path: `${pathPrefix}${path}`,
        method,
        timeout: this.timeout,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.deepseekApiKey}`,
        },
      };

      const req = protocol.request(options, (res) => {
        let data = '';
        res.on('data', (chunk) => { data += chunk; });
        res.on('end', () => {
          try {
            const parsed = JSON.parse(data);
            // OpenAI 格式错误处理
            if (parsed.error) {
              reject(new Error(`DeepSeek 错误: ${parsed.error.message || JSON.stringify(parsed.error)}`));
            } else {
              resolve(parsed);
            }
          } catch {
            reject(new Error(`DeepSeek 返回非 JSON 响应: ${data.substring(0, 200)}`));
          }
        });
      });

      req.on('error', (err) => reject(err));
      req.on('timeout', () => {
        req.destroy();
        reject(new Error(`DeepSeek 请求超时 (${this.timeout}ms)`));
      });

      if (body) {
        req.write(JSON.stringify(body));
      }
      req.end();
    });
  }

  /**
   * 调用 DeepSeek Chat Completions API（非流式）
   * 将 Ollama 的 prompt/system 格式转为 OpenAI messages 格式
   */
  async _deepseekChatCompletion(prompt, options = {}, forceVisionModel = false) {
    const model = forceVisionModel
      ? (options.model || this.deepseekVisionModel)
      : (options.model || this.deepseekModel);

    const messages = [];
    if (options.system) {
      messages.push({ role: 'system', content: options.system });
    }
    messages.push({ role: 'user', content: prompt });

    const body = {
      model,
      messages,
      temperature: options.temperature ?? 0.2,
      max_tokens: options.maxTokens || 4096,
      stream: false,
    };

    const result = await this._deepseekRequest('POST', '/chat/completions', body);

    const responseText = result.choices && result.choices[0]
      ? result.choices[0].message.content
      : '';

    // DEBUG 级别记录 AI 交互详情
    logger.logAI(
      'System: ' + (options.system || '(none)') + '\n\nUser: ' + prompt,
      responseText,
      model
    );

    return { response: responseText };
  }

  /**
   * DeepSeek Vision：将图片转为 OpenAI 多模态消息格式
   */
  async _deepseekVision(imageBase64, prompt) {
    const model = this.deepseekVisionModel;
    const body = {
      model,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: prompt },
            {
              type: 'image_url',
              image_url: { url: `data:image/png;base64,${imageBase64}` },
            },
          ],
        },
      ],
      temperature: 0.1,
      max_tokens: 2048,
      stream: false,
    };

    const result = await this._deepseekRequest('POST', '/chat/completions', body);

    const responseText = result.choices && result.choices[0]
      ? result.choices[0].message.content
      : '';

    logger.logAI(prompt, responseText, model);

    return { response: responseText };
  }

  // ============ 统一对外接口 ============

  /**
   * 检查 AI 服务是否可用
   */
  async ping() {
    if (this._isCloudMode()) {
      // DeepSeek 模式：尝试列出模型来验证 API 可用性
      try {
        const body = {
          model: this.deepseekModel,
          messages: [{ role: 'user', content: 'ping' }],
          max_tokens: 1,
          stream: false,
        };
        await this._deepseekRequest('POST', '/chat/completions', body);
        return true;
      } catch {
        return false;
      }
    }

    // Ollama 模式
    try {
      const res = await this._request('GET', '/api/tags');
      return Array.isArray(res.models) && res.models.length > 0;
    } catch {
      return false;
    }
  }

  /**
   * 全面检查 AI 服务健康状态
   * @returns {{ available: boolean, modelExists: boolean, modelName: string, message: string }}
   */
  async checkHealth() {
    if (this._isCloudMode()) {
      try {
        const body = {
          model: this.deepseekModel,
          messages: [{ role: 'user', content: 'ping' }],
          max_tokens: 1,
          stream: false,
        };
        await this._deepseekRequest('POST', '/chat/completions', body);
        return {
          available: true,
          modelExists: true,
          modelName: this.deepseekModel,
          message: `✅ DeepSeek 云 AI 可用，模型 ${this.deepseekModel} 已就绪`,
        };
      } catch (err) {
        return {
          available: false,
          modelExists: false,
          modelName: this.deepseekModel,
          message: `❌ DeepSeek 云 AI 不可用 — ${err.message}`,
        };
      }
    }

    // Ollama 模式
    try {
      const res = await this._request('GET', '/api/tags');
      const models = Array.isArray(res.models) ? res.models : [];
      if (models.length === 0) {
        return {
          available: true,
          modelExists: false,
          modelName: this.defaultModel,
          message: `Ollama 服务在线，但未找到任何模型，请先拉取模型: ollama pull ${this.defaultModel}`,
        };
      }
      const modelNames = models.map(m => m.name);
      const exactMatch = modelNames.find(n => n === this.defaultModel);
      const fuzzyMatch = !exactMatch ? modelNames.find(n => this.defaultModel.startsWith(n) || n.startsWith(this.defaultModel)) : null;
      const modelExists = !!exactMatch;
      return {
        available: true,
        modelExists,
        modelName: this.defaultModel,
        message: modelExists
          ? `✅ AI 服务可用 (${this.host})，模型 ${this.defaultModel} 已就绪`
          : `⚠️  AI 服务在线 (${this.host})，但默认模型 ${this.defaultModel} 未找到（可用: ${modelNames.slice(0, 5).join(', ')}${modelNames.length > 5 ? '...' : ''}）`,
      };
    } catch (err) {
      return {
        available: false,
        modelExists: false,
        modelName: this.defaultModel,
        message: `❌ AI 服务不可用 (${this.host}) — ${err.code === 'ECONNREFUSED' ? '请确认 Ollama 服务已启动' : err.message}`,
      };
    }
  }

  /**
   * 列出可用模型
   */
  async listModels() {
    if (this._isCloudMode()) {
      const res = await this._deepseekRequest('GET', '/models');
      return res.data || [];
    }
    const res = await this._request('GET', '/api/tags');
    return res.models || [];
  }

  /**
   * 生成文本（非流式）
   * @param {string} prompt - 提示词
   * @param {object} options - 可选参数 { model, system, temperature, maxTokens }
   */
  async generate(prompt, options = {}) {
    if (this._isCloudMode()) {
      return this._deepseekChatCompletion(prompt, options);
    }

    // Ollama 模式：保持原有逻辑
    const body = {
      model: options.model || this.defaultModel,
      prompt,
      system: options.system || '',
      temperature: options.temperature ?? 0.2,
      stream: options.stream ?? false,
      options: {
        num_predict: options.maxTokens || 4096,
      },
    };

    const result = await this._request('POST', '/api/generate', body);

    logger.logAI(
      'System: ' + (options.system || '(none)') + '\n\nUser: ' + prompt,
      result.response,
      body.model
    );

    return result;
  }

  /**
   * 视觉模型识别（用于验证码等图片识别）
   * @param {string} imageBase64 - 图片的 Base64 编码
   * @param {string} prompt - 识别提示词
   */
  async vision(imageBase64, prompt = '请识别图片中的文字内容，只返回识别的文字结果') {
    if (this._isCloudMode()) {
      return this._deepseekVision(imageBase64, prompt);
    }

    // Ollama 模式：保持原有逻辑
    const body = {
      model: this.visionModel,
      prompt,
      images: [imageBase64],
      temperature: 0.1,
      stream: false,
    };

    return this._request('POST', '/api/generate', body);
  }

  /**
   * 流式生成文本（适用于长文本生成）
   * @param {string} prompt - 提示词
   * @param {function} onChunk - 每个数据块的回调
   * @param {object} options - 可选参数
   */
  async generateStream(prompt, onChunk, options = {}) {
    if (this._isCloudMode()) {
      // DeepSeek 流式模式
      const { hostname, port, protocol, pathPrefix } = this._parseDeepSeekUrl();
      const model = options.model || this.deepseekModel;

      const messages = [];
      if (options.system) {
        messages.push({ role: 'system', content: options.system });
      }
      messages.push({ role: 'user', content: prompt });

      const body = JSON.stringify({
        model,
        messages,
        temperature: options.temperature ?? 0.2,
        max_tokens: options.maxTokens || 4096,
        stream: true,
      });

      return new Promise((resolve, reject) => {
        const req = protocol.request(
          {
            hostname,
            port,
            path: `${pathPrefix}/chat/completions`,
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${this.deepseekApiKey}`,
            },
          },
          (res) => {
            let fullResponse = '';
            let buffer = '';

            res.on('data', (chunk) => {
              buffer += chunk.toString();
              const lines = buffer.split('\n');
              buffer = lines.pop() || '';

              for (const line of lines) {
                const trimmed = line.trim();
                if (!trimmed || trimmed === 'data: [DONE]') continue;
                if (!trimmed.startsWith('data: ')) continue;

                try {
                  const parsed = JSON.parse(trimmed.slice(6));
                  const content = parsed.choices?.[0]?.delta?.content || '';
                  if (content) {
                    fullResponse += content;
                    if (onChunk) onChunk(content);
                  }
                } catch { /* skip invalid lines */ }
              }
            });

            res.on('end', () => resolve({ response: fullResponse }));
          }
        );

        req.on('error', reject);
        req.write(body);
        req.end();
      });
    }

    // Ollama 模式：保持原有逻辑
    const { hostname, port, protocol } = this._parseUrl();
    const body = JSON.stringify({
      model: options.model || this.defaultModel,
      prompt,
      system: options.system || '',
      temperature: options.temperature ?? 0.2,
      stream: true,
    });

    return new Promise((resolve, reject) => {
      const req = protocol.request(
        {
          hostname,
          port,
          path: '/api/generate',
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        },
        (res) => {
          let fullResponse = '';
          res.on('data', (chunk) => {
            const lines = chunk.toString().split('\n').filter(Boolean);
            for (const line of lines) {
              try {
                const parsed = JSON.parse(line);
                if (parsed.response) {
                  fullResponse += parsed.response;
                  if (onChunk) onChunk(parsed.response);
                }
                if (parsed.done) {
                  resolve({ response: fullResponse });
                }
              } catch { /* skip invalid JSON lines */ }
            }
          });
          res.on('end', () => resolve({ response: fullResponse }));
        }
      );

      req.on('error', reject);
      req.write(body);
      req.end();
    });
  }
}

module.exports = OllamaClient;
