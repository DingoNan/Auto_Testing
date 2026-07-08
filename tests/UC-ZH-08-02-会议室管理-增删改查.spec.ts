import { test, expect } from '@playwright/test';

test('UC-ZH-08-02-会议室管理-增删改查', async ({ page }) => {
  // 视口与录制时一致 (1920x879)
  await page.setViewportSize({ width: 1440, height: 900 });

  await page.goto('http://172.16.21.242:8080/caic/#/caic-web/login');
  await page.waitForLoadState('networkidle');

  // v1.1.1: 等待页面元素就绪（含折叠面板自动展开）
  try {
    await page.locator('div.login-content > form.ant-form.ant-form-horizontal > div > div.ant-row.ant-form-item:nth-of-type(1) > div.ant-col.ant-form-item-control > div.ant-form-item-control-input > div.ant-form-item-control-input-content > span.ant-input-affix-wrapper.ant-input-affix-wrapper-lg').first().waitFor({ state: 'visible', timeout: 3000 });
  } catch (_) {
    // 元素可能在折叠面板中，留待 safeClick 自动处理
    await page.waitForTimeout(500);
  }
  // 步骤 1: 点击
  await page.locator('div.login-content > form.ant-form.ant-form-horizontal > div > div.ant-row.ant-form-item:nth-of-type(1) > div.ant-col.ant-form-item-control > div.ant-form-item-control-input > div.ant-form-item-control-input-content > span.ant-input-affix-wrapper.ant-input-affix-wrapper-lg').first().click();
  // 步骤 2: 点击
  await page.getByPlaceholder('账号').first().click();
  // 步骤 3: 输入 "admin"
  await page.getByPlaceholder('账号').first().fill('admin');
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
  // 步骤 8: 点击 "会议室管理"
  await page.getByText('会议室管理').first().click();
  // 步骤 9 [iframe]: 点击 [iframe] "新增"
  // ⚠ 此操作在 iframe 内 (meetingRoomManage)
  const frame_9 = page.frameLocator('iframe[src*="meetingRoomManage"]');
  await frame_9.getByText('新增').first().click();
  // 步骤 10 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: meetingRoomManage
  // ⏳ 等待 Drawer/Modal 动画完成
  await page.waitForTimeout(500);
  await frame_9.getByPlaceholder('请输入会议室编码').first().click();
  // 步骤 11 [iframe]: 输入 [iframe] "c"
  // ⚠ 复用上方 iframe: meetingRoomManage
  // await frame_9.getByPlaceholder('请输入会议室编码').first().fill('c');
  // 步骤 12 [iframe]: 输入 [iframe] "测试"
  // ⚠ 复用上方 iframe: meetingRoomManage
  await frame_9.getByPlaceholder('请输入会议室编码').first().fill('测试');
  // 步骤 13 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: meetingRoomManage
  await frame_9.locator('#form_item_roomName').first().click();
  // 步骤 14 [iframe]: 输入 [iframe] "c"
  // ⚠ 复用上方 iframe: meetingRoomManage
  // await frame_9.locator('#form_item_roomName').first().fill('c');
  // 步骤 15 [iframe]: 输入 [iframe] "测试"
  // ⚠ 复用上方 iframe: meetingRoomManage
  await frame_9.locator('#form_item_roomName').first().fill('测试');
  // 步骤 16 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: meetingRoomManage
  await frame_9.getByPlaceholder('请输入会议室所在位置').first().click();
  // 步骤 17 [iframe]: 输入 [iframe] "测试"
  // ⚠ 复用上方 iframe: meetingRoomManage
  await frame_9.getByPlaceholder('请输入会议室所在位置').first().fill('测试');
  // 步骤 18 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: meetingRoomManage
  await frame_9.getByPlaceholder('请输入会议室房间号').first().click();
  // 步骤 19 [iframe]: 输入 [iframe] "测试"
  // ⚠ 复用上方 iframe: meetingRoomManage
  await frame_9.getByPlaceholder('请输入会议室房间号').first().fill('测试');
  // 步骤 20 [iframe]: 选择 [iframe] "未使用/可用" [antd-select]
  // ⚠ 复用上方 iframe: meetingRoomManage
  // 打开下拉面板
  await frame_9.locator('.ant-form-item').filter({ hasText: '会议室状态' }).locator('.ant-select-selector').first().click();
  await page.waitForTimeout(200);
  await frame_9.locator('.ant-select-dropdown:visible').waitFor({ state: 'visible', timeout: 10000 });
  await frame_9.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: '未使用/可用' }).first().click();
  // 步骤 21 [iframe]: 点击 [iframe] "确定"
  // ⚠ 复用上方 iframe: meetingRoomManage
  await frame_9.getByText('确定').first().click();
  // 步骤 22 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: meetingRoomManage
  await frame_9.locator('div.basice_layout_main.isMain > div.basice_layout_header:nth-of-type(1) > div.ant-row.bottom_row:nth-of-type(1) > div.ant-col.ant-col-14:nth-of-type(2) > div.filterWrap > div.ant-space.ant-space-horizontal > div.ant-space-item:nth-of-type(2) > input.ant-input').first().click();
  // 步骤 23 [iframe]: 输入 [iframe] "测试"
  // ⚠ 复用上方 iframe: meetingRoomManage
  await frame_9.locator('div.basice_layout_main.isMain > div.basice_layout_header:nth-of-type(1) > div.ant-row.bottom_row:nth-of-type(1) > div.ant-col.ant-col-14:nth-of-type(2) > div.filterWrap > div.ant-space.ant-space-horizontal > div.ant-space-item:nth-of-type(2) > input.ant-input').first().fill('测试');
  // 步骤 24 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: meetingRoomManage
  await frame_9.locator('.filterWrap .advanced-search').first().click();
  // 步骤 25 [iframe]: 点击 [iframe] "删除"
  // ⚠ 复用上方 iframe: meetingRoomManage
  // await frame_9.getByText('删除').first().click();
  // 步骤 26 [iframe]: 点击 [iframe] "取消"
  // ⚠ 复用上方 iframe: meetingRoomManage
  // ⏳ 等待 Drawer/Modal 动画完成
  // await page.waitForTimeout(500);
  // ⚠ Modal 确认弹窗内点击（由前一步触发）
  // await frame_9.locator('.ant-modal:visible').waitFor({ state: 'visible', timeout: 5000 });
  // await frame_9.locator('.ant-modal:visible').getByText('取消').first().click();
  // 步骤 27 [iframe]: 点击 [iframe] "编辑"
  // ⚠ 复用上方 iframe: meetingRoomManage
  await frame_9.getByText('编辑').first().click();
  // 步骤 28 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: meetingRoomManage
  // ⏳ 等待 Drawer/Modal 动画完成
  await page.waitForTimeout(500);
  await frame_9.getByPlaceholder('请输入会议室编码').first().click();
  // 步骤 29 [iframe]: 输入 [iframe] "测试修改"
  // ⚠ 复用上方 iframe: meetingRoomManage
  await frame_9.getByPlaceholder('请输入会议室编码').first().fill('测试修改');
  // 步骤 30 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: meetingRoomManage
  await frame_9.locator('#form_item_roomName').first().click();
  // 步骤 31 [iframe]: 输入 [iframe] "测试修改"
  // ⚠ 复用上方 iframe: meetingRoomManage
  await frame_9.locator('#form_item_roomName').first().fill('测试修改');
  // 步骤 32 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: meetingRoomManage
  await frame_9.getByPlaceholder('请输入会议室所在位置').first().click();
  // 步骤 33 [iframe]: 输入 [iframe] "测试修改"
  // ⚠ 复用上方 iframe: meetingRoomManage
  await frame_9.getByPlaceholder('请输入会议室所在位置').first().fill('测试修改');
  // 步骤 34 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: meetingRoomManage
  await frame_9.getByPlaceholder('请输入会议室房间号').first().click();
  // 步骤 35 [iframe]: 输入 [iframe] "测试修改"
  // ⚠ 复用上方 iframe: meetingRoomManage
  await frame_9.getByPlaceholder('请输入会议室房间号').first().fill('测试修改');
  // 步骤 36 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: meetingRoomManage
  await frame_9.getByPlaceholder('请输入备注').first().click();
  // 步骤 37 [iframe]: 输入 [iframe] "修改"
  // ⚠ 复用上方 iframe: meetingRoomManage
  await frame_9.getByPlaceholder('请输入备注').first().fill('修改');
  // 步骤 38 [iframe]: 选择 [iframe] "不可用" [antd-select]
  // ⚠ 复用上方 iframe: meetingRoomManage
  // 打开下拉面板
  await frame_9.locator('.ant-form-item').filter({ hasText: '会议室状态' }).locator('.ant-select-selector').first().click();
  await page.waitForTimeout(200);
  await frame_9.locator('.ant-select-dropdown:visible').waitFor({ state: 'visible', timeout: 10000 });
  await frame_9.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: '不可用' }).first().click();
  // 步骤 39 [iframe]: 点击 [iframe] "确定"
  // ⚠ 复用上方 iframe: meetingRoomManage
  await frame_9.getByText('确定').first().click();
  // 步骤 40 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: meetingRoomManage
  await frame_9.locator('div.basice_layout_main.isMain > div.basice_layout_header:nth-of-type(1) > div.ant-row.bottom_row:nth-of-type(1) > div.ant-col.ant-col-14:nth-of-type(2) > div.filterWrap > div.ant-space.ant-space-horizontal > div.ant-space-item:nth-of-type(2) > input.ant-input').first().click();
  // 步骤 41 [iframe]: 输入 [iframe] "测试修改"
  // ⚠ 复用上方 iframe: meetingRoomManage
  await frame_9.locator('div.basice_layout_main.isMain > div.basice_layout_header:nth-of-type(1) > div.ant-row.bottom_row:nth-of-type(1) > div.ant-col.ant-col-14:nth-of-type(2) > div.filterWrap > div.ant-space.ant-space-horizontal > div.ant-space-item:nth-of-type(2) > input.ant-input').first().fill('测试修改');
  // 步骤 42 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: meetingRoomManage
  await frame_9.locator('.filterWrap .advanced-search').first().click();
  // 步骤 43 [iframe]: 点击 [iframe] "删除"
  // ⚠ 复用上方 iframe: meetingRoomManage
  await frame_9.getByText('删除').first().click();
  // 步骤 44 [iframe]: 点击 [iframe] "确认"
  // ⚠ 复用上方 iframe: meetingRoomManage
  // ⏳ 等待 Drawer/Modal 动画完成
  await page.waitForTimeout(500);
  // ⚠ Modal 确认弹窗内点击（由前一步触发）
  await frame_9.locator('.ant-modal:visible').waitFor({ state: 'visible', timeout: 5000 });
  await frame_9.locator('.ant-modal:visible').getByText('确认').last().click();
  
  // 流程结束
});
