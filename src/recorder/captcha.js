/**
 * 验证码识别模块
 * 支持两种识别方式：
 * 1. Ollama Vision 模型 (llama3.2-vision) - 主要方案
 * 2. Tesseract.js - 备选方案
 */
const path = require('path');
const fs = require('fs');
const Tesseract = require('tesseract.js');
const OllamaClient = require('../ollama/client');

class CaptchaRecognizer {
  constructor() {
    this.ollama = new OllamaClient();
  }

  /**
   * 使用 Ollama Vision 模型识别验证码
   * @param {string} imagePath - 验证码图片路径
   * @returns {Promise<string>} 识别出的验证码文本
   */
  async recognizeWithVision(imagePath) {
    try {
      const imageBuffer = fs.readFileSync(imagePath);
      const base64Image = imageBuffer.toString('base64');

      const result = await this.ollama.vision(
        base64Image,
        '请识别图片中的验证码文字内容，请只返回识别的文字结果，不要包含任何其他说明。验证码通常由数字和字母组成。'
      );

      // 清理结果：去除空格和特殊字符
      const code = (result.response || '').replace(/[\s\n\r]/g, '');
      return code;
    } catch (error) {
      console.warn(`[Captcha] Ollama Vision 识别失败: ${error.message}`);
      return null;
    }
  }

  /**
   * 使用 Tesseract.js 识别验证码（备选方案）
   * @param {string} imagePath - 验证码图片路径
   * @returns {Promise<string>} 识别出的验证码文本
   */
  async recognizeWithTesseract(imagePath) {
    try {
      const { data } = await Tesseract.recognize(imagePath, 'eng', {
        logger: () => {}, // 静默模式
      });
      return (data.text || '').replace(/[\s\n\r]/g, '');
    } catch (error) {
      console.warn(`[Captcha] Tesseract 识别失败: ${error.message}`);
      return null;
    }
  }

  /**
   * 智能识别验证码（优先使用 Ollama Vision，失败则降级到 Tesseract）
   * @param {string} imagePath - 验证码图片路径
   * @returns {Promise<string>} 识别出的验证码文本
   */
  async recognize(imagePath) {
    if (!fs.existsSync(imagePath)) {
      throw new Error(`验证码图片不存在: ${imagePath}`);
    }

    console.log(`[Captcha] 开始识别验证码: ${imagePath}`);

    // 优先使用 Ollama Vision
    const visionResult = await this.recognizeWithVision(imagePath);
    if (visionResult && visionResult.length >= 2) {
      console.log(`[Captcha] Ollama Vision 识别成功: ${visionResult}`);
      return visionResult;
    }

    console.log('[Captcha] Ollama Vision 识别结果不理想，降级到 Tesseract...');

    // 降级到 Tesseract
    const tesseractResult = await this.recognizeWithTesseract(imagePath);
    if (tesseractResult && tesseractResult.length >= 2) {
      console.log(`[Captcha] Tesseract 识别成功: ${tesseractResult}`);
      return tesseractResult;
    }

    console.warn('[Captcha] 所有识别方式均失败');
    return '';
  }

  /**
   * 从页面元素截图并识别验证码
   * @param {object} page - Playwright page 对象
   * @param {string} imageSelector - 验证码图片的选择器
   * @param {string} savePath - 截图保存路径
   * @returns {Promise<string>} 识别出的验证码文本
   */
  async recognizeFromPage(page, imageSelector, savePath = 'captcha.png') {
    const captchaElement = await page.$(imageSelector);
    if (!captchaElement) {
      throw new Error(`未找到验证码图片元素: ${imageSelector}`);
    }

    await captchaElement.screenshot({ path: savePath });
    return this.recognize(savePath);
  }
}

module.exports = CaptchaRecognizer;
