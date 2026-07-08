import { test, expect } from '@playwright/test';

test('UC-ZH-08-01-会议管理-增删改查', async ({ page }) => {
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
  // 步骤 2: 输入 "admin"
  await page.getByPlaceholder('账号').first().fill('admin');
  // 步骤 3: 点击
  await page.getByPlaceholder('密码').first().click();
  // 步骤 5: 输入 "1"
  await page.getByPlaceholder('密码').first().fill('1');
  // 步骤 4: 点击 "账号密码登录"
  await page.getByText('账号密码登录').first().click();
  await page.waitForURL('**/caic/#/caic-web', { timeout: 10000 });
  await page.goto('http://172.16.21.242:8080/caic/#/caic-web');
  await page.waitForLoadState('networkidle');

  // v1.1.1: 等待页面元素就绪（含折叠面板自动展开）
  try {
    await page.getByText('综合管理').first().waitFor({ state: 'visible', timeout: 3000 });
  } catch (_) {
    // 元素可能在折叠面板中，留待 safeClick 自动处理
    await page.waitForTimeout(500);
  }
  // 步骤 6: 点击 "综合管理"
  await page.getByText('综合管理').first().click();
  // 步骤 7: 点击 "会议管理"
  await page.getByText('会议管理').first().click();
  // 步骤 8 [iframe]: 点击 [iframe] "预约会议"
  // ⚠ 此操作在 iframe 内 (meetingManage)
  const frame_8 = page.frameLocator('iframe[src*="meetingManage"]');
  await frame_8.getByText('预约会议').first().click();
  // 步骤 9 [iframe]: 选择 [iframe] "02" [antd-timepicker]
  // ⚠ 复用上方 iframe: meetingManage
  // 打开下拉面板
  await frame_8.locator('.ant-form-item').filter({ hasText: '预计开始时间' }).locator('.ant-picker').first().click();
  await page.waitForTimeout(200);
  await frame_8.locator('.ant-picker-dropdown:visible').waitFor({ state: 'visible', timeout: 10000 });
  await frame_8.locator('.ant-picker-dropdown:visible .ant-picker-time-panel-cell').filter({ hasText: '02' }).first().click();
  // 步骤 10 [iframe]: 点击 [iframe] "确 定"
  // ⚠ 复用上方 iframe: meetingManage
  // ⏳ 等待 Drawer/Modal 动画完成
  await page.waitForTimeout(500);
  await frame_8.getByText('确 定').first().click();
  // 步骤 11 [iframe]: 选择 [iframe] "07" [antd-timepicker]
  // ⚠ 复用上方 iframe: meetingManage
  // 打开下拉面板
  await frame_8.locator('.ant-form-item').filter({ hasText: '预计结束时间' }).locator('.ant-picker').first().click();
  await page.waitForTimeout(200);
  await frame_8.locator('.ant-picker-dropdown:visible').waitFor({ state: 'visible', timeout: 10000 });
  await frame_8.locator('.ant-picker-dropdown:visible .ant-picker-time-panel-cell').filter({ hasText: '07' }).first().click();
  // 步骤 12 [iframe]: 点击 [iframe] "确 定"
  // ⚠ 复用上方 iframe: meetingManage
  await frame_8.getByText('确 定').nth(1).click();
  // 步骤 13 [iframe]: 选择 [iframe] "不输入会议室" [antd-select]
  // ⚠ 复用上方 iframe: meetingManage
  // 打开下拉面板
  await frame_8.locator('.ant-form-item').filter({ hasText: '会议室' }).locator('.ant-select-selector').first().click();
  await page.waitForTimeout(200);
  await frame_8.locator('.ant-select-dropdown:visible').waitFor({ state: 'visible', timeout: 10000 });
  await frame_8.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: '不输入会议室' }).first().click();
  // 步骤 14 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: meetingManage
  await frame_8.getByPlaceholder('请输入会议类型').first().click();
  // 步骤 15 [iframe]: 输入 [iframe] "测试类型"
  // ⚠ 复用上方 iframe: meetingManage
  await frame_8.getByPlaceholder('请输入会议类型').first().fill('测试类型');
  // 步骤 16 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: meetingManage
  await frame_8.locator('#form_item_meetingName').first().click();
  // 步骤 17 [iframe]: 输入 [iframe] "测试会议名称"
  // ⚠ 复用上方 iframe: meetingManage
  await frame_8.locator('#form_item_meetingName').first().fill('测试会议名称');
  // 步骤 18 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: meetingManage
  await frame_8.getByPlaceholder('请输入会议主题').first().click();
  // 步骤 19 [iframe]: 输入 [iframe] "测试会议主题"
  // ⚠ 复用上方 iframe: meetingManage
  await frame_8.getByPlaceholder('请输入会议主题').first().fill('测试会议主题');
  // 步骤 20 [iframe]: 点击 [iframe] "人员选取"
  // ⚠ 复用上方 iframe: meetingManage
  await frame_8.getByText('人员选取').first().click();
  // 步骤 21 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: meetingManage
  await frame_8.getByPlaceholder('请输入姓名').first().click();
  // 步骤 22 [iframe]: 输入 [iframe] "c"
  // ⚠ 复用上方 iframe: meetingManage
  await frame_8.getByPlaceholder('请输入姓名').first().fill('c');
  // 步骤 23 [iframe]: 输入 [iframe] "测试人员1"
  // ⚠ 复用上方 iframe: meetingManage
  await frame_8.getByPlaceholder('请输入姓名').first().fill('测试人员1');
  // 步骤 24 [iframe]: 点击 [iframe] "搜索"
  // ⚠ 复用上方 iframe: meetingManage
  await frame_8.getByText('搜索').last().click();
  // 步骤 25 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: meetingManage
  await frame_8.getByPlaceholder('请输入工作证号').first().click();
  // 步骤 26 [iframe]: 输入 [iframe] "10014"
  // ⚠ 复用上方 iframe: meetingManage
  await frame_8.getByPlaceholder('请输入工作证号').first().fill('10014');
  // 步骤 27 [iframe]: 点击 [iframe] "搜索"
  // ⚠ 复用上方 iframe: meetingManage
  await frame_8.getByText('搜索').last().click();
  // 步骤 28 [iframe]: 勾选 [iframe]
  // ⚠ 复用上方 iframe: meetingManage
  await frame_8.getByLabel('Press Space to toggle row selection (unchecked)').last().click();
  // 步骤 29 [iframe]: 输入 [iframe] "on"
  // ⚠ 复用上方 iframe: meetingManage
  // await frame_8.getByLabel('Press Space to toggle row selection (checked)').fill('on');
  // 步骤 30 [iframe]: 点击 [iframe] "确认"
  // ⚠ 复用上方 iframe: meetingManage
  await frame_8.getByText('确认').last().click();
  // 步骤 31 [iframe]: 点击 [iframe] "人员选取"
  // ⚠ 复用上方 iframe: meetingManage
  await frame_8.getByText('人员选取').last().click();
  // 步骤 32 [iframe]: 勾选 [iframe]
  // ⚠ 复用上方 iframe: meetingManage
  await frame_8.getByLabel('Press Space to toggle row selection (unchecked)').nth(1).click();
  // 步骤 33 [iframe]: 输入 [iframe] "on"
  // ⚠ 复用上方 iframe: meetingManage
  // await frame_8.getByLabel('Press Space to toggle row selection (checked)').fill('on');
  await frame_8.getByLabel('Press Space to toggle row selection (unchecked)').nth(2).click()
  // 步骤 34 [iframe]: 勾选 [iframe]
  // ⚠ 复用上方 iframe: meetingManage
  // await frame_8.getByLabel('Press Space to toggle row selection (unchecked)').check();
  await frame_8.getByLabel('Press Space to toggle row selection (unchecked)').nth(3).click()
  // 步骤 35 [iframe]: 输入 [iframe] "on"
  // ⚠ 复用上方 iframe: meetingManage
  // await frame_8.getByLabel('Press Space to toggle row selection (checked)').fill('on');
  // 步骤 36 [iframe]: 勾选 [iframe]
  // ⚠ 复用上方 iframe: meetingManage
  // await frame_8.getByLabel('Press Space to toggle row selection (unchecked)').check();
  // 步骤 37 [iframe]: 输入 [iframe] "on"
  // ⚠ 复用上方 iframe: meetingManage
  // await frame_8.getByLabel('Press Space to toggle row selection (checked)').fill('on');
  // 步骤 38 [iframe]: 点击 [iframe] "确认"
  // ⚠ 复用上方 iframe: meetingManage
  await frame_8.getByText('确认').last().click();
  // 步骤 39 [iframe]: 点击 [iframe] "确定"
  // ⚠ 复用上方 iframe: meetingManage
  await frame_8.getByText('确定').first().click();
  // 步骤 40 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: meetingManage
  await frame_8.locator('div.basice_layout_main.isMain > div.basice_layout_header:nth-of-type(1) > div.ant-row.bottom_row:nth-of-type(1) > div.ant-col.ant-col-14:nth-of-type(2) > div.filterWrap > div.ant-space.ant-space-horizontal > div.ant-space-item:nth-of-type(2) > input.ant-input').first().click();
  // 步骤 41 [iframe]: 输入 [iframe] "测试会议名称"
  // ⚠ 复用上方 iframe: meetingManage
  await frame_8.locator('div.basice_layout_main.isMain > div.basice_layout_header:nth-of-type(1) > div.ant-row.bottom_row:nth-of-type(1) > div.ant-col.ant-col-14:nth-of-type(2) > div.filterWrap > div.ant-space.ant-space-horizontal > div.ant-space-item:nth-of-type(2) > input.ant-input').first().fill('测试会议名称');
  // 步骤 42 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: meetingManage
  await frame_8.locator('.filterWrap .advanced-search').first().click();
  // 步骤 43 [iframe]: 点击 [iframe] "编辑"
  // ⚠ 复用上方 iframe: meetingManage
  await frame_8.getByText('编辑').first().click();
  // 步骤 44 [iframe]: 点击 [iframe] "人员选取"
  // ⚠ 复用上方 iframe: meetingManage
  // ⏳ 等待 Drawer/Modal 动画完成
  await page.waitForTimeout(500);
  await frame_8.getByText('人员选取').nth(1).click();
  // 步骤 45 [iframe]: 勾选 [iframe]
  // ⚠ 复用上方 iframe: meetingManage
  // await frame_8.getByLabel('Press Space to toggle row selection (unchecked)').check();
  // 步骤 46 [iframe]: 输入 [iframe] "on"
  // ⚠ 复用上方 iframe: meetingManage
  // await frame_8.getByLabel('Press Space to toggle row selection (checked)').fill('on');
  // 步骤 47 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: meetingManage
  // await frame_8.getByPlaceholder('请输入工作证号').first().click();
  // 步骤 48 [iframe]: 输入 [iframe] "10014"
  // ⚠ 复用上方 iframe: meetingManage
  // await frame_8.getByPlaceholder('请输入工作证号').first().fill('10014');
  // 步骤 49 [iframe]: 点击 [iframe] "搜索"
  // ⚠ 复用上方 iframe: meetingManage
  // await frame_8.getByText('搜索').last().click();
  // 步骤 50 [iframe]: 点击 [iframe] "确认"
  // ⚠ 复用上方 iframe: meetingManage
  // await frame_8.getByText('确认').last().click();
  // 步骤 51 [iframe]: 点击 [iframe] "人员选取"
  // ⚠ 复用上方 iframe: meetingManage
  // await frame_8.getByText('人员选取').nth(4).click();
  // 步骤 52 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: meetingManage
  await frame_8.getByPlaceholder('请输入工作证号').first().click();
  // 步骤 53 [iframe]: 输入 [iframe] "1"
  // ⚠ 复用上方 iframe: meetingManage
  await frame_8.getByPlaceholder('请输入工作证号').first().fill('1');
  // 步骤 54 [iframe]: 输入 [iframe] "10014"
  // ⚠ 复用上方 iframe: meetingManage
  await frame_8.getByPlaceholder('请输入工作证号').first().fill('10014');
  // 步骤 55 [iframe]: 点击 [iframe] "搜索"
  // ⚠ 复用上方 iframe: meetingManage
  await frame_8.getByText('搜索').last().click();
  // 步骤 56 [iframe]: 勾选 [iframe]
  // ⚠ 复用上方 iframe: meetingManage
  await frame_8.getByLabel('Press Space to toggle row selection (unchecked)').last().click();
  // 步骤 57 [iframe]: 输入 [iframe] "on"
  // ⚠ 复用上方 iframe: meetingManage
  // await frame_8.getByLabel('Press Space to toggle row selection (checked)').fill('on');
  // 步骤 58 [iframe]: 点击 [iframe] "确认"
  // ⚠ 复用上方 iframe: meetingManage
  await frame_8.getByText('确认').last().click();
  // 步骤 59 [iframe]: 点击 [iframe] "人员选取"
  // ⚠ 复用上方 iframe: meetingManage
  await frame_8.getByText('人员选取').last().click();
  // 步骤 60 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: meetingManage
  // await frame_8.getByRole('cell').first().click();
  // 步骤 61 [iframe]: 勾选 [iframe]
  // ⚠ 复用上方 iframe: meetingManage
  await frame_8.getByLabel('Press Space to toggle row selection (unchecked)').nth(1).click();
  // 步骤 62 [iframe]: 勾选 [iframe]
  // ⚠ 复用上方 iframe: meetingManage
  // await frame_8.getByLabel('Press Space to toggle row selection (unchecked)').check();
  await frame_8.getByLabel('Press Space to toggle row selection (unchecked)').nth(2).click()
  // 步骤 63 [iframe]: 输入 [iframe] "on"
  // ⚠ 复用上方 iframe: meetingManage
  // await frame_8.getByLabel('Press Space to toggle row selection (checked)').fill('on');
  await frame_8.getByLabel('Press Space to toggle row selection (unchecked)').nth(3).click()
  // 步骤 64 [iframe]: 勾选 [iframe]
  // ⚠ 复用上方 iframe: meetingManage
  // await frame_8.getByLabel('Press Space to toggle row selection (unchecked)').check();
  await frame_8.getByLabel('Press Space to toggle row selection (unchecked)').nth(4).click()
  // 步骤 65 [iframe]: 输入 [iframe] "on"
  // ⚠ 复用上方 iframe: meetingManage
  // await frame_8.getByLabel('Press Space to toggle row selection (checked)').fill('on');
  // 步骤 66 [iframe]: 输入 [iframe] "on"
  // ⚠ 复用上方 iframe: meetingManage
  // await frame_8.getByLabel('Press Space to toggle row selection (checked)').fill('on');
  // 步骤 67 [iframe]: 点击 [iframe] "确认"
  // ⚠ 复用上方 iframe: meetingManage
  await frame_8.getByText('确认').last().click();
  // 步骤 68 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: meetingManage
  await frame_8.getByPlaceholder('请输入会议内容').first().click();
  // 步骤 69 [iframe]: 输入 [iframe] "暂无"
  // ⚠ 复用上方 iframe: meetingManage
  await frame_8.getByPlaceholder('请输入会议内容').first().fill('暂无');
  // 步骤 70 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: meetingManage
  await frame_8.getByPlaceholder('请输入会议决议').first().click();
  // 步骤 71 [iframe]: 输入 [iframe] "暂无"
  // ⚠ 复用上方 iframe: meetingManage
  await frame_8.getByPlaceholder('请输入会议决议').first().fill('暂无');
  // 步骤 72 [iframe]: 滚动 [iframe] Δ(0,267)
  // ⚠ 复用上方 iframe: meetingManage
  // 滚动操作 Δ(0, 267)
  await frame_8.locator('.ant-drawer-body:visible, .ant-modal-body:visible, body').first().evaluate(el => el.scrollBy(0, 267));
  // 步骤 73 [iframe]: 点击 [iframe] "确定"
  // ⚠ 复用上方 iframe: meetingManage
  await frame_8.getByText('确定').last().click();
  // 步骤 74 [iframe]: 点击 [iframe] "删除"
  // ⚠ 复用上方 iframe: meetingManage
  await frame_8.getByText('删除').first().click();
  // 步骤 75 [iframe]: 点击 [iframe] "确认"
  // ⚠ 复用上方 iframe: meetingManage
  // ⏳ 等待 Drawer/Modal 动画完成
  await page.waitForTimeout(500);
  // ⚠ Modal 确认弹窗内点击（由前一步触发）
  await frame_8.locator('.ant-modal:visible').waitFor({ state: 'visible', timeout: 5000 });
  await frame_8.locator('.ant-modal:visible').getByText('确认').last().click();
  // 流程结束
});
