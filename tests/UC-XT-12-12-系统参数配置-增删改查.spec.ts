import { test, expect } from '@playwright/test';

test('UC-XT-12-12-系统参数配置-增删改查', async ({ page }) => {
  // 视口与录制时一致 (1920x879)
  await page.setViewportSize({ width: 1440, height: 900 });

  await page.goto('http://172.16.21.242:8080/caic/#/caic-web/login');
  await page.waitForLoadState('networkidle');

  // v1.1.1: 等待页面元素就绪（含折叠面板自动展开）
  try {
    await page.getByPlaceholder('账号').first().waitFor({ state: 'visible', timeout: 3000 });
  } catch (_) {
    // 元素可能在折叠面板中，留待 safeClick 自动处理
    await page.waitForTimeout(500);
  }
  // 步骤 1: 点击
  await page.getByPlaceholder('账号').first().click();
  // 步骤 2: 输入 "admin"
  await page.getByPlaceholder('账号').first().fill('admin');
  // 步骤 3: 点击
  await page.getByPlaceholder('密码').first().click();
  // 步骤 4: 输入 "1"
  await page.getByPlaceholder('密码').first().fill('1');
  // 步骤 5: 点击 "账号密码登录"
  await page.getByText('账号密码登录').first().click();
  await page.waitForURL('**/caic/#/caic-web', { timeout: 10000 });
  await page.goto('http://172.16.21.242:8080/caic/#/caic-web');
  await page.waitForLoadState('networkidle');

  // v1.1.1: 等待页面元素就绪（含折叠面板自动展开）
  try {
    await page.getByText('配置管理').first().waitFor({ state: 'visible', timeout: 3000 });
  } catch (_) {
    // 元素可能在折叠面板中，留待 safeClick 自动处理
    await page.waitForTimeout(500);
  }
  // 步骤 6: 点击 "配置管理"
  await page.getByText('配置管理').first().click();
  // 步骤 7: 点击 "系统参数配置"
  await page.getByText('系统参数配置').first().click();
  // 步骤 8 [iframe]: 点击 [iframe] "新增"
  // ⚠ 此操作在 iframe 内 (systemConfig)
  const frame_8 = page.frameLocator('iframe[src*="systemConfig"]');
  await frame_8.getByText('新增').first().click();
  // 步骤 9 [iframe]: 选择 [iframe] "人事管理" [antd-select]
  // ⚠ 复用上方 iframe: systemConfig
  // 打开下拉面板
  await frame_8.locator('.ant-form-item').filter({ hasText: '所属模块' }).locator('.ant-select-selector').first().click();
  await page.waitForTimeout(200);
  await frame_8.locator('.ant-select-dropdown:visible').waitFor({ state: 'visible', timeout: 10000 });
  await frame_8.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: '人事管理' }).first().click();
  // 步骤 10 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: systemConfig
  // ⏳ 等待 Drawer/Modal 动画完成
  await page.waitForTimeout(500);
  await frame_8.getByPlaceholder('请输入参数编码').first().click();
  // 步骤 11 [iframe]: 输入 [iframe] "测试编码"
  // ⚠ 复用上方 iframe: systemConfig
  await frame_8.getByPlaceholder('请输入参数编码').first().fill('测试编码');
  // 步骤 12 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: systemConfig
  await frame_8.getByPlaceholder('请输入参数名称').first().click();
  // 步骤 13 [iframe]: 输入 [iframe] "测试名称"
  // ⚠ 复用上方 iframe: systemConfig
  await frame_8.getByPlaceholder('请输入参数名称').first().fill('测试名称');
  // 步骤 14 [iframe]: 选择 [iframe] "数值" [antd-select]
  // ⚠ 复用上方 iframe: systemConfig
  // 打开下拉面板
  await frame_8.locator('.ant-form-item').filter({ hasText: '参数类型' }).locator('.ant-select-selector').first().click();
  await page.waitForTimeout(200);
  await frame_8.locator('.ant-select-dropdown:visible').waitFor({ state: 'visible', timeout: 10000 });
  await frame_8.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: '数值' }).first().click();
  // 步骤 15 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: systemConfig
  await frame_8.locator("input[placeholder='请输入']").first().click();
  // 步骤 16 [iframe]: 输入 [iframe] "12"
  // ⚠ 复用上方 iframe: systemConfig
  await frame_8.locator("input[placeholder='请输入']").first().fill('12');
  // 步骤 17 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: systemConfig
  await frame_8.getByPlaceholder('请输入备注说明').first().click();
  // 步骤 18 [iframe]: 输入 [iframe] "ceshi"
  // ⚠ 复用上方 iframe: systemConfig
  // 步骤 21 [iframe]: 输入 [iframe] "测试备注"
  // ⚠ 复用上方 iframe: systemConfig
  await frame_8.getByPlaceholder('请输入备注说明').first().fill('测试备注');
  // 步骤 22 [iframe]: 点击 [iframe] "保存"
  // ⚠ 复用上方 iframe: systemConfig
  await frame_8.getByText('保存').first().click();
  // 步骤 23 [iframe]: 点击 [iframe] "编辑"
  // ⚠ 复用上方 iframe: systemConfig
  await frame_8.getByText('编辑').first().click();
  // 步骤 24 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: systemConfig
  // ⏳ 等待 Drawer/Modal 动画完成
  await page.waitForTimeout(500);
  await frame_8.getByPlaceholder('请输入参数名称').first().click();
  // 步骤 25 [iframe]: 输入 [iframe] "测试名称修改"
  // ⚠ 复用上方 iframe: systemConfig
  await frame_8.getByPlaceholder('请输入参数名称').first().fill('测试名称修改');
  // 步骤 26 [iframe]: 选择 [iframe] "字符串" [antd-select]
  // ⚠ 复用上方 iframe: systemConfig
  // 打开下拉面板
  await frame_8.locator('.ant-form-item').filter({ hasText: '参数类型' }).locator('.ant-select-selector').first().click();
  await page.waitForTimeout(200);
  await frame_8.locator('.ant-select-dropdown:visible').waitFor({ state: 'visible', timeout: 10000 });
  await frame_8.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: '字符串' }).first().click();
  // 步骤 27 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: systemConfig
  await frame_8.locator("input[placeholder='请输入']").first().click();
  // 步骤 28 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: systemConfig
  
  await frame_8.locator("input[placeholder='请输入']").first().fill('10000000');
  // 步骤 29 [iframe]: 输入 [iframe] "10000000"
  // ⚠ 复用上方 iframe: systemConfig
  await frame_8.getByPlaceholder('请输入备注说明').first().click();
  // 步骤 30 [iframe]: 输入 [iframe] "测试备注修改"
  // ⚠ 复用上方 iframe: systemConfig
  await frame_8.getByPlaceholder('请输入备注说明').first().fill('测试备注修改');
  // 步骤 31 [iframe]: 点击 [iframe] "保存"
  // ⚠ 复用上方 iframe: systemConfig
  await frame_8.getByText('保存').first().click();
  // 步骤 32 [iframe]: 点击 [iframe] "删除"
  // ⚠ 复用上方 iframe: systemConfig
  await frame_8.getByText('删除').first().click();
  // 步骤 33 [iframe]: 点击 [iframe] "OK"
  // ⚠ 复用上方 iframe: systemConfig
  // ⏳ 等待 Drawer/Modal 动画完成
  await page.waitForTimeout(500);
  // ⚠ Modal 确认弹窗内点击（由前一步触发）
  await frame_8.locator('.ant-modal:visible').waitFor({ state: 'visible', timeout: 5000 });
  await frame_8.locator('.ant-modal:visible').getByText('OK').first().click();
  // 流程结束
});
