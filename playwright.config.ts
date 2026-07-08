const { defineConfig, devices } = require('@playwright/test');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config();

module.exports = defineConfig({
  // 测试文件存放目录
  testDir: './tests',

  // 超时配置
  timeout: 120 * 1000,           // 单个测试最大执行时间（120秒）
  expect: { timeout: 15000 },    // 断言超时时间（15秒）

  // 并行测试配置
  fullyParallel: true,
  workers: process.env.CI ? 1 : '50%',

  // 重试策略
  retries: process.env.CI ? 2 : 1,

  // 全局 setup（认证状态保存/加载）
  globalSetup: path.resolve(__dirname, 'tests/fixtures/global-setup.js'),
  globalTeardown: path.resolve(__dirname, 'tests/fixtures/global-teardown.js'),

  // 报告配置
  reporter: [
    ['list'],
    ['./src/reporter/custom-reporter.js', { outputDir: './playback-reports' }],
    ['html', {
      outputFolder: 'playwright-report',
      open: 'never'
    }]
  ],

  // 全局测试环境配置
  use: {
    baseURL: process.env.BASE_URL || 'http://172.16.21.242:8080/caic/#/caic-web/login',
    headless: true,
    viewport: { width: 1920, height: 1080 },
    ignoreHTTPSErrors: true,
    actionTimeout: 30000,
    navigationTimeout: 30000,

    // 全量采集（截图/视频/Trace），支持步骤级明细 + 对比报告
    screenshot: 'on',
    video: 'on',
    trace: 'on',

    // 认证状态复用
    storageState: process.env.AUTH_STORAGE_PATH || './auth.json',

    // 浏览器启动配置
    launchOptions: {
      slowMo: 100,
      args: [
        '--disable-web-security',
        '--disable-infobars',
        '--no-sandbox',
        '--ignore-certificate-errors'
      ]
    }
  },

  // 多浏览器项目配置
  projects: [
    {
      name: 'chromium',
      use: {
        browserName: 'chromium',
            ...devices['Desktop Chrome'],
        permissions: ['geolocation']
      },
    },
    {
      name: 'firefox',
      use: {
        browserName: 'firefox',
      },
    },
    {
      name: 'webkit',
      use: {
        browserName: 'webkit',
        ...devices['Desktop Safari'],
      },
    },
  ],
});
