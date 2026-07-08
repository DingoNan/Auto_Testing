import { test, expect } from '@playwright/test';

test('UC-XT-12-03-信息项管理-增删改查', async ({ page }) => {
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
  // await page.locator('div.login-content > form.ant-form.ant-form-horizontal > div > div.ant-row.ant-form-item:nth-of-type(2) > div.ant-col.ant-form-item-control > div.ant-form-item-control-input > div.ant-form-item-control-input-content > span.ant-input-affix-wrapper.ant-input-affix-wrapper-lg').first().click();
  // 步骤 4: 点击
  await page.getByPlaceholder('密码').first().click();
  // 步骤 5: 输入 "1"
  await page.getByPlaceholder('密码').first().fill('1');
  // 步骤 6: 点击 "账号密码登录"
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
  // 步骤 7: 点击 "配置管理"
  await page.getByText('配置管理').first().click();
  // 步骤 8: 点击 "信息项管理"
  await page.getByText('信息项管理').first().click();
  // 步骤 9 [iframe]: 选择 [iframe] "未启用" [antd-select]
  // ⚠ 此操作在 iframe 内 (informationManage)
  const frame_9 = page.frameLocator('iframe[src*="informationManage"]');
  // 打开下拉面板
  await frame_9.locator('div.basice_layout_main.isMain > div.basice_layout_header:nth-of-type(1) > div.ant-row.bottom_row:nth-of-type(2) > div.ant-col.ant-col-6:nth-of-type(1) > div.ant-space.ant-space-horizontal > div.ant-space-item:nth-of-type(2) > div.ant-select.ant-select-single > div.ant-select-selector').first().click();
  await page.waitForTimeout(200);
  await frame_9.locator('.ant-select-dropdown:visible').waitFor({ state: 'visible', timeout: 10000 });
  await frame_9.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: '未启用' }).first().click();
  // 步骤 10 [iframe]: 点击 [iframe] "编辑"
  // ⚠ 复用上方 iframe: informationManage
  await frame_9.getByText('编辑').nth(1).click();
  // 步骤 11 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: informationManage
  // ⏳ 等待 Drawer/Modal 动画完成
  await page.waitForTimeout(500);
  await frame_9.locator('#formKbasic > div.formWrap > div.ant-spin-nested-loading > div.ant-spin-container > form.ant-form.ant-form-vertical > div.ant-row').first().click();
  // 步骤 12 [iframe]: 输入 [iframe] "c"
  // ⚠ 复用上方 iframe: informationManage
  // await frame_9.locator('#form_item_fieldName').first().fill('c');
  // 步骤 13 [iframe]: 输入 [iframe] "c=="
  // ⚠ 复用上方 iframe: informationManage
  // await frame_9.locator('#form_item_fieldName').first().fill('c==');
  // 步骤 14 [iframe]: 输入 [iframe] "测试启用"
  // ⚠ 复用上方 iframe: informationManage
  await frame_9.locator('#form_item_fieldName').first().fill('测试启用');
  // 步骤 15 [iframe]: 选择 [iframe] "基本信息" [antd-select]
  // ⚠ 复用上方 iframe: informationManage
  // 打开下拉面板
  await frame_9.locator('.ant-form-item').filter({ hasText: '人事项性质' }).locator('.ant-select-selector').first().click();
  await page.waitForTimeout(200);
  await frame_9.locator('.ant-select-dropdown:visible').waitFor({ state: 'visible', timeout: 10000 });
  await frame_9.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: '基本信息' }).first().click();
  // 步骤 16 [iframe]: 选择 [iframe] "是" [antd-select]
  // ⚠ 复用上方 iframe: informationManage
  // 打开下拉面板
  await frame_9.locator('.ant-form-item').filter({ hasText: '是否启用' }).locator('.ant-select-selector').first().click();
  await page.waitForTimeout(200);
  await frame_9.locator('.ant-select-dropdown:visible').waitFor({ state: 'visible', timeout: 10000 });
  await frame_9.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: '是' }).first().click();
  // 步骤 17 [iframe]: 选择 [iframe] "是" [antd-select]
  // ⚠ 复用上方 iframe: informationManage
  // 打开下拉面板
  await frame_9.locator('.ant-form-item').filter({ hasText: '是否可见' }).locator('.ant-select-selector').first().click();
  await page.waitForTimeout(200);
  await frame_9.locator('.ant-select-dropdown:visible').waitFor({ state: 'visible', timeout: 10000 });
  await frame_9.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: '是' }).first().click();
  // 步骤 18 [iframe]: 选择 [iframe] "是" [antd-select]
  // ⚠ 复用上方 iframe: informationManage
  // 打开下拉面板
  await frame_9.locator('.ant-form-item').filter({ hasText: '是否可编辑' }).locator('.ant-select-selector').first().click();
  await page.waitForTimeout(200);
  await frame_9.locator('.ant-select-dropdown:visible').waitFor({ state: 'visible', timeout: 10000 });
  await frame_9.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: '是' }).first().click();
  // 步骤 19 [iframe]: 选择 [iframe] "是" [antd-select]
  // ⚠ 复用上方 iframe: informationManage
  // 打开下拉面板
  await frame_9.locator('.ant-form-item').filter({ hasText: '是否必填' }).locator('.ant-select-selector').first().click();
  await page.waitForTimeout(200);
  await frame_9.locator('.ant-select-dropdown:visible').waitFor({ state: 'visible', timeout: 10000 });
  await frame_9.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: '是' }).first().click();
  // 步骤 20 [iframe]: 点击 [iframe] "保存"
  // ⚠ 复用上方 iframe: informationManage
  await frame_9.getByText('保存').first().click();
  // 步骤 21 [iframe]: 选择 [iframe] "已启用" [antd-select]
  // ⚠ 复用上方 iframe: informationManage
  // 打开下拉面板
  await frame_9.locator('div.basice_layout_main.isMain > div.basice_layout_header:nth-of-type(1) > div.ant-row.bottom_row:nth-of-type(2) > div.ant-col.ant-col-6:nth-of-type(1) > div.ant-space.ant-space-horizontal > div.ant-space-item:nth-of-type(2) > div.ant-select.ant-select-single > div.ant-select-selector').first().click();
  await page.waitForTimeout(200);
  await frame_9.locator('.ant-select-dropdown:visible').waitFor({ state: 'visible', timeout: 10000 });
  await frame_9.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: '已启用' }).first().click();
  // 步骤 22 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: informationManage
  await frame_9.getByPlaceholder('请输入字段显示名').first().click();
  // 步骤 23 [iframe]: 输入 [iframe] "c"
  // ⚠ 复用上方 iframe: informationManage
  // await frame_9.getByPlaceholder('请输入字段显示名').first().fill('c');
  // 步骤 24 [iframe]: 输入 [iframe] "测试启用"
  // ⚠ 复用上方 iframe: informationManage
  await frame_9.getByPlaceholder('请输入字段显示名').first().fill('测试启用');
  // 步骤 25 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: informationManage
  await frame_9.locator('.filterWrap .advanced-search').first().click();
  // 步骤 26: 悬停 "信息项采集"
  await page.getByText('信息项采集').hover();
  // 步骤 27: 点击 "信息项采集"
  await page.getByText('信息项采集').first().click();
  // 步骤 28 [iframe]: 勾选 [iframe]
  // ⚠ 此操作在 iframe 内 (informationCollect)
  const frame_28 = page.frameLocator('iframe[src*="informationCollect"]');
  await frame_28.getByLabel('Press Space to toggle row selection (unchecked)').first().click();
  // 步骤 29 [iframe]: 输入 [iframe] "on"
  // ⚠ 复用上方 iframe: informationCollect
  // await frame_28.getByLabel('Press Space to toggle row selection (checked)').fill('on');
  // 步骤 30 [iframe]: 点击 [iframe] "采集 →"
  // ⚠ 复用上方 iframe: informationCollect
  await frame_28.getByText('采集 →').first().click();
  // 步骤 31 [iframe]: 点击 [iframe] "保存"
  // ⚠ 复用上方 iframe: informationCollect
  await frame_28.getByText('保存').first().click();
  // 流程结束
});
