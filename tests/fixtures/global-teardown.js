/**
 * 全局 Teardown - 测试结束后清理
 *
 * 功能：
 * 1. 输出测试完成标记
 * 2. 可扩展：清理临时文件、关闭服务等
 */
const fs = require('fs');
const path = require('path');

module.exports = async () => {
  console.log('');
  console.log('  ╔══════════════════════════════════════════╗');
  console.log('  ║   ✅ 测试执行完成 (globalTeardown)      ║');
  console.log('  ╚══════════════════════════════════════════╝');
  console.log('');

  // 可扩展：清理临时 auth 文件
  // 可扩展：发送测试完成通知
};
