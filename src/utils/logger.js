/**
 * 统一日志模块
 * 支持：日志级别控制 | 自动分割 | AI交互日志 | .env配置
 */
const fs = require('fs');
const path = require('path');

const LOG_LEVELS = { DEBUG: 0, INFO: 1, WARN: 2, ERROR: 3 };
const COLORS = { DEBUG: '\x1b[36m', INFO: '\x1b[32m', WARN: '\x1b[33m', ERROR: '\x1b[31m' };

class Logger {
  constructor(options = {}) {
    this.moduleName = options.moduleName || 'app';
    this.logDir = options.logDir || process.env.LOG_DIR || path.resolve(process.cwd(), 'logs');
    this.level = (options.level || process.env.LOG_LEVEL || 'DEBUG').toUpperCase();
    this.maxSize = parseInt(options.maxSize || process.env.LOG_MAX_SIZE || '10485760', 10); // 10MB 默认
    this.consoleEnabled = options.consoleEnabled !== false;
    this.logFile = null;
    this._ensureDir();
    this._rotate();
  }

  _ensureDir() {
    if (!fs.existsSync(this.logDir)) {
      fs.mkdirSync(this.logDir, { recursive: true });
    }
  }

  _rotate() {
    const ts = new Date().toISOString().replace(/[:.]/g, '-');
    this.logFile = path.join(this.logDir, `${this.moduleName}_${ts}.log`);
  }

  _rotateIfNeeded() {
    try {
      const stat = fs.statSync(this.logFile);
      if (stat.size > this.maxSize) {
        console.log(`[Logger] 日志文件超过 ${this.maxSize} 字节，自动轮转`);
        this._rotate();
      }
    } catch (e) { /* 新文件不存在，忽略 */ }
  }

  _log(level, message, extra) {
    const levelNum = LOG_LEVELS[level];
    if (levelNum == null || levelNum < (LOG_LEVELS[this.level] || 0)) return;

    this._rotateIfNeeded();
    const ts = new Date().toISOString();
    let logLine = `[${ts}] [${level}] [${this.moduleName}] ${message}`;
    if (extra) {
      if (typeof extra === 'string') logLine += '\n' + extra;
      else logLine += '\n' + JSON.stringify(extra, null, 2);
    }

    // 写入文件
    try {
      fs.appendFileSync(this.logFile, logLine + '\n', 'utf-8');
    } catch (e) {
      console.error(`[Logger] 写入日志失败: ${e.message}`);
    }

    // 控制台输出
    if (this.consoleEnabled) {
      const color = COLORS[level] || '';
      console.log(`${color}${logLine}\x1b[0m`);
    }
  }

  debug(msg, extra) { this._log('DEBUG', msg, extra); }
  info(msg, extra) { this._log('INFO', msg, extra); }
  warn(msg, extra) { this._log('WARN', msg, extra); }
  error(msg, extra) { this._log('ERROR', msg, extra); }

  /** 记录 AI 交互详情（prompt/response） */
  logAI(prompt, response, model) {
    if (LOG_LEVELS[this.level] > LOG_LEVELS.DEBUG) return; // 非 DEBUG 级别不记录详情

    const ts = new Date().toISOString();
    var lines = [
      `[${ts}] [DEBUG] [${this.moduleName}] === AI 交互 ===`,
      `模型: ${model}`,
      `--- Prompt (${prompt.length} 字符) ---`,
      prompt,
      `--- Response (${response ? response.length : 0} 字符) ---`,
      response || '(空)',
      `=== AI 交互结束 ===`,
    ];

    this._rotateIfNeeded();
    try {
      fs.appendFileSync(this.logFile, lines.join('\n') + '\n', 'utf-8');
      this.debug(`AI 交互已记录: prompt=${prompt.length}字符, response=${(response||'').length}字符`);
    } catch (e) {
      console.error(`[Logger] AI 日志写入失败: ${e.message}`);
    }
  }
}

module.exports = Logger;
