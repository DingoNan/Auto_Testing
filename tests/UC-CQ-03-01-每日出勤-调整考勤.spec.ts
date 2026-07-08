import { test, expect } from '@playwright/test';

test('UC-CQ-03-01-每日出勤-调整考勤', async ({ page }) => {
  // 视口与录制时一致 (2048x937)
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
  // 步骤 2: 输入 "a'd'm"
  // await page.getByPlaceholder('账号').first().fill('a\'d\'m');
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
    await page.getByText('出勤管理').first().waitFor({ state: 'visible', timeout: 3000 });
  } catch (_) {
    // 元素可能在折叠面板中，留待 safeClick 自动处理
    await page.waitForTimeout(500);
  }
  // 步骤 7: 点击 "出勤管理"
  await page.getByText('出勤管理').first().click();
  // 步骤 8: 点击 "每日出勤"
  await page.getByText('每日出勤').first().click();
  // 步骤 9 [iframe]: 点击 [iframe]
  // ⚠ 此操作在 iframe 内 (dailyAttendance)
  const frame_9 = page.frameLocator('iframe[src*="dailyAttendance"]');
  await frame_9.getByPlaceholder('请输入姓名').first().click();
  // 步骤 10 [iframe]: 输入 [iframe] "h"
  // ⚠ 复用上方 iframe: dailyAttendance
  // await frame_9.getByPlaceholder('请输入姓名').first().fill('h');
  // 步骤 11 [iframe]: 输入 [iframe] "黄忠"
  // ⚠ 复用上方 iframe: dailyAttendance
  await frame_9.getByPlaceholder('请输入姓名').first().fill('黄忠');
  // 步骤 12 [iframe]: 点击 [iframe] "模糊查询："
  // ⚠ 复用上方 iframe: dailyAttendance
  // await frame_9.getByText('模糊查询：').first().click();
  // 步骤 13 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: dailyAttendance
  await frame_9.locator('.filterWrap .advanced-search').first().click();
  // 步骤 14 [iframe]: 点击 [iframe] "状态调整"
  // ⚠ 复用上方 iframe: dailyAttendance
  await frame_9.getByText('状态调整').first().click();
  // 步骤 15 [iframe]: 选择 [iframe] "出勤" [antd-select]
  // ⚠ 复用上方 iframe: dailyAttendance
  // 打开下拉面板
  await frame_9.locator('.ant-form-item').filter({ hasText: '早上考勤状态' }).locator('.ant-select-selector').first().click();
  await page.waitForTimeout(200);
  await frame_9.locator('.ant-select-dropdown:visible').waitFor({ state: 'visible', timeout: 10000 });
  await frame_9.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: '出勤' }).first().click();
  // 步骤 16 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: dailyAttendance
  // ⏳ 等待 Drawer/Modal 动画完成
  await page.waitForTimeout(500);
  await frame_9.locator('#form_item_remarkInfo').first().click();
  // 步骤 17 [iframe]: 输入 [iframe] "暂无"
  // ⚠ 复用上方 iframe: dailyAttendance
  await frame_9.locator('#form_item_remarkInfo').first().fill('暂无');
  // 步骤 18 [iframe]: 点击 [iframe] "保存"
  // ⚠ 复用上方 iframe: dailyAttendance
  await frame_9.getByText('保存').first().click();
  // 步骤 19 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: dailyAttendance
  await frame_9.locator('.filterWrap .advanced-search').last().click();
  // 步骤 20 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: dailyAttendance
  // await frame_9.locator('.ant-select-selector').first().click();
  // 步骤 21 [iframe]: 滚动 [iframe] Δ(0,267)
  // ⚠ 复用上方 iframe: dailyAttendance
  // 滚动操作 Δ(0, 267)
  // await frame_9.locator('.ant-drawer-body:visible, .ant-modal-body:visible, body').first().evaluate(el => el.scrollBy(0, 267));
  // 步骤 22 [iframe]: 选择 [iframe] "信息安全处" [antd-tree-select]
  // ⚠ 复用上方 iframe: dailyAttendance
  // 打开下拉面板
  await frame_9.locator('div.basice_layout_main.isMain > div.basice_layout_header:nth-of-type(1) > div.ant-row.bottom_row:nth-of-type(1) > div.ant-col.ant-col-16:nth-of-type(1) > div.ant-space.ant-space-horizontal > div.ant-space-item:nth-of-type(4) > div.ant-select.ant-tree-select > div.ant-select-selector').first().click();
  await page.waitForTimeout(200);
  await frame_9.locator('.ant-tree-select-dropdown:visible').waitFor({ state: 'visible', timeout: 10000 });
  await frame_9.locator('.ant-tree-select-dropdown:visible .ant-select-tree-node-content-wrapper').filter({ hasText: '信息安全处' }).first().click();
  // 步骤 23 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: dailyAttendance
  await frame_9.locator('.filterWrap .advanced-search').first().click();
  // 步骤 24 [iframe]: 勾选 [iframe]
  // ⚠ 复用上方 iframe: dailyAttendance
  await frame_9.getByLabel('Press Space to toggle all row selection (unchecked)').first().click();
  // 步骤 25 [iframe]: 输入 [iframe] "on"
  // ⚠ 复用上方 iframe: dailyAttendance
  // await frame_9.getByLabel('Press Space to toggle all row selection (checked)').fill('on');
  // 步骤 26 [iframe]: 点击 [iframe] "批量调整"
  // ⚠ 复用上方 iframe: dailyAttendance
  await frame_9.getByText('批量调整').first().click();
  // 步骤 27 [iframe]: 选择 [iframe] "出勤" [antd-select]
  // ⚠ 复用上方 iframe: dailyAttendance
  // 打开下拉面板
  await frame_9.locator('.ant-form-item').filter({ hasText: '早上考勤状态' }).locator('.ant-select-selector').first().click();
  await page.waitForTimeout(200);
  await frame_9.locator('.ant-select-dropdown:visible').waitFor({ state: 'visible', timeout: 10000 });
  await frame_9.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: '出勤' }).first().click();
  // 步骤 28 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: dailyAttendance
  // ⏳ 等待 Drawer/Modal 动画完成
  await page.waitForTimeout(500);
  await frame_9.locator('#form_item_remarkInfo').first().click();
  // 步骤 29 [iframe]: 输入 [iframe] "暂无"
  // ⚠ 复用上方 iframe: dailyAttendance
  await frame_9.locator('#form_item_remarkInfo').first().fill('暂无');
  // 步骤 30 [iframe]: 点击 [iframe] "保存"
  // ⚠ 复用上方 iframe: dailyAttendance
  await frame_9.getByText('保存').first().click();
  // 流程结束
});
