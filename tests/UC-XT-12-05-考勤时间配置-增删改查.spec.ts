import { test, expect } from '@playwright/test';

test('UC-XT-12-05-考勤时间配置-增删改查', async ({ page }) => {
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
  // 步骤 7: 点击 "考勤时间配置"
  await page.getByText('考勤时间配置').first().click();
  // 步骤 8 [iframe]: 点击 [iframe] "新增"
  // ⚠ 此操作在 iframe 内 (attendanceConfig)
  const frame_8 = page.frameLocator('iframe[src*="attendanceConfig"]');
  await frame_8.getByText('新增').first().click();
  // 步骤 9 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: attendanceConfig
  // ⏳ 等待 Drawer/Modal 动画完成
  await page.waitForTimeout(500);
  await frame_8.locator('#form_item_code').first().click();
  // 步骤 10 [iframe]: 输入 [iframe] "1"
  // ⚠ 复用上方 iframe: attendanceConfig
  await frame_8.locator('#form_item_code').first().fill('1');
  // 步骤 11 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: attendanceConfig
  await frame_8.locator('#form_item_name').first().click();
  // 步骤 12 [iframe]: 输入 [iframe] "ce'shi"
  // ⚠ 复用上方 iframe: attendanceConfig
  // await frame_8.locator('#form_item_name').first().fill('ce\'shi');
  // 步骤 13 [iframe]: 输入 [iframe] "测试考勤ci'shi"
  // ⚠ 复用上方 iframe: attendanceConfig
  // await frame_8.locator('#form_item_name').first().fill('测试考勤ci\'shi');
  // 步骤 14 [iframe]: 输入 [iframe] "测试考勤次数"
  // ⚠ 复用上方 iframe: attendanceConfig
  await frame_8.locator('#form_item_name').first().fill('测试考勤次数');
  // 步骤 15 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: attendanceConfig
  await frame_8.locator('#form_item_remark').first().click();
  // 步骤 16 [iframe]: 输入 [iframe] "无"
  // ⚠ 复用上方 iframe: attendanceConfig
  await frame_8.locator('#form_item_remark').first().fill('无');
  // 步骤 17 [iframe]: 点击 [iframe] "保存"
  // ⚠ 复用上方 iframe: attendanceConfig
  await frame_8.getByText('保存').first().click();
  // 步骤 18 [iframe]: 点击 [iframe] "新增"
  // ⚠ 复用上方 iframe: attendanceConfig
  await frame_8.getByText('新增').nth(1).click();
  // 步骤 19 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: attendanceConfig
  // ⏳ 等待 Drawer/Modal 动画完成
  await page.waitForTimeout(500);
  await frame_8.locator('#form_item_code').first().click();
  // 步骤 20 [iframe]: 输入 [iframe] "3"
  // ⚠ 复用上方 iframe: attendanceConfig
  await frame_8.locator('#form_item_code').first().fill('3');
  // 步骤 21 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: attendanceConfig
  await frame_8.locator('#form_item_name').first().click();
  // 步骤 22 [iframe]: 输入 [iframe] "zao'shang"
  // ⚠ 复用上方 iframe: attendanceConfig
  // await frame_8.locator('#form_item_name').first().fill('zao\'shang');
  // 步骤 23 [iframe]: 输入 [iframe] "早上"
  // ⚠ 复用上方 iframe: attendanceConfig
  await frame_8.locator('#form_item_name').first().fill('早上');
  // 步骤 24 [iframe]: 选择 [iframe] "以最早时间为准" [antd-select]
  // ⚠ 复用上方 iframe: attendanceConfig
  // 打开下拉面板
  await frame_8.locator('.ant-form-item').filter({ hasText: '时间基准' }).locator('.ant-select-selector').first().click();
  await page.waitForTimeout(200);
  await frame_8.locator('.ant-select-dropdown:visible').waitFor({ state: 'visible', timeout: 10000 });
  await frame_8.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: '以最早时间为准' }).first().click();
  // 步骤 25 [iframe]: 选择 [iframe] "是" [antd-select]
  // ⚠ 复用上方 iframe: attendanceConfig
  // 打开下拉面板
  await frame_8.locator('.ant-form-item').filter({ hasText: '上午请假是否打卡' }).locator('.ant-select-selector').first().click();
  await page.waitForTimeout(200);
  await frame_8.locator('.ant-select-dropdown:visible').waitFor({ state: 'visible', timeout: 10000 });
  await frame_8.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: '是' }).first().click();
  // 步骤 26 [iframe]: 选择 [iframe] "是" [antd-select]
  // ⚠ 复用上方 iframe: attendanceConfig
  // 打开下拉面板
  await frame_8.locator('.ant-form-item').filter({ hasText: '下午请假是否打卡' }).locator('.ant-select-selector').first().click();
  await page.waitForTimeout(200);
  await frame_8.locator('.ant-select-dropdown:visible').waitFor({ state: 'visible', timeout: 10000 });
  await frame_8.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: '是' }).first().click();
  // 步骤 27 [iframe]: 点击 [iframe] "保存"
  // ⚠ 复用上方 iframe: attendanceConfig
  await frame_8.getByText('保存').first().click();
  // 步骤 28 [iframe]: 点击 [iframe] "新增"
  // ⚠ 复用上方 iframe: attendanceConfig
  await frame_8.getByText('新增').last().click();
  // 步骤 29 [iframe]: 选择 [iframe] "正常" [antd-select]
  // ⚠ 复用上方 iframe: attendanceConfig
  // 打开下拉面板
  await frame_8.locator('.ant-form-item').filter({ hasText: '编码' }).locator('.ant-select-selector').first().click();
  await page.waitForTimeout(200);
  await frame_8.locator('.ant-select-dropdown:visible').waitFor({ state: 'visible', timeout: 10000 });
  await frame_8.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: '正常' }).first().click();
  // 步骤 30 [iframe]: 选择 [iframe] "00" [antd-timepicker]
  // ⚠ 复用上方 iframe: attendanceConfig
  // 打开下拉面板
  await frame_8.locator('.ant-form-item').filter({ hasText: '开始时间' }).locator('.ant-picker').first().click();
  await page.waitForTimeout(200);
  await frame_8.locator('.ant-picker-dropdown:visible').waitFor({ state: 'visible', timeout: 10000 });
  await frame_8.locator('.ant-picker-dropdown:visible .ant-picker-time-panel-cell').filter({ hasText: '00' }).first().click();
  // 步骤 31 [iframe]: 点击 [iframe] "确 定"
  // ⚠ 复用上方 iframe: attendanceConfig
  // ⏳ 等待 Drawer/Modal 动画完成
  await page.waitForTimeout(500);
  await frame_8.getByText('确 定').first().click();
  // 步骤 32 [iframe]: 选择 [iframe] "05" [antd-timepicker]
  // ⚠ 复用上方 iframe: attendanceConfig
  // 打开下拉面板
  await frame_8.locator('.ant-form-item').filter({ hasText: '结束时间' }).locator('.ant-picker').first().click();
  await page.waitForTimeout(200);
  await frame_8.locator('.ant-picker-dropdown:visible').waitFor({ state: 'visible', timeout: 10000 });
  await frame_8.locator('.ant-picker-dropdown:visible .ant-picker-time-panel-cell').filter({ hasText: '05' }).first().click();
  // 步骤 33 [iframe]: 点击 [iframe] "确 定"
  // ⚠ 复用上方 iframe: attendanceConfig
  await frame_8.getByText('确 定').last().click();
  // 步骤 34 [iframe]: 点击 [iframe] "保存"
  // ⚠ 复用上方 iframe: attendanceConfig
  await frame_8.getByText('保存').first().click();
  // 步骤 35 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: attendanceConfig
  await frame_8.locator('#app > div.attendanceConfigWrap:nth-of-type(1) > div.bdcolor').first().click();
  // 步骤 36 [iframe]: 点击 [iframe] "删除"
  // ⚠ 复用上方 iframe: attendanceConfig
  await frame_8.getByText('删除').last().click({ force: true });
  // 步骤 37 [iframe]: 点击 [iframe] "早上以最早时间为准是是 删除"
  // ⚠ 复用上方 iframe: attendanceConfig
  // await frame_8.getByText('删除').last().click();
  // 步骤 38 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: attendanceConfig
  await frame_8.locator('div.spinWrapper > div.basice_layout_container > div.basice_layout_main.isMain > div.basice_layout_table_container:nth-of-type(2) > div.attendanceCountPane > div.ant-spin-nested-loading:nth-of-type(1) > div.ant-spin-container > div.threeTableWrap').first().click();
  // 步骤 39 [iframe]: 点击 [iframe] "删除"
  // ⚠ 复用上方 iframe: attendanceConfig
  await frame_8.getByText('删除').last().click({ force: true });
  // 步骤 40 [iframe]: 点击 [iframe] "删除"
  // ⚠ 复用上方 iframe: attendanceConfig
  await frame_8.getByText('删除').nth(1).click({ force: true });
  // 流程结束
});
