import { test, expect } from '@playwright/test';

test('UC-XT-12-06-休假配置-增删改查', async ({ page }) => {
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
  // 步骤 7: 悬停 "请休假配置"
  await page.getByText('请休假配置').hover();
  // 步骤 8: 点击 "请休假配置"
  await page.getByText('请休假配置').first().click();
  // 步骤 9 [页签切换] [iframe]: 点击 [iframe] [页签] "休假配置"
  // ⚠ 此操作在 iframe 内 (leaveVacationConfig)
  const frame_9 = page.frameLocator('iframe[src*="leaveVacationConfig"]');
  await frame_9.getByText('休假配置').first().click();
  // 步骤 10 [iframe]: 点击 [iframe] "添加"
  // ⚠ 复用上方 iframe: leaveVacationConfig
  await frame_9.getByText('添加').first().click();
  // 步骤 11 [iframe]: 选择 [iframe] "年休假" [antd-select]
  // ⚠ 复用上方 iframe: leaveVacationConfig
  // 打开下拉面板
  await frame_9.locator('.ant-form-item').filter({ hasText: '休假类型' }).locator('.ant-select-selector').first().click();
  await page.waitForTimeout(200);
  await frame_9.locator('.ant-select-dropdown:visible').waitFor({ state: 'visible', timeout: 10000 });
  await frame_9.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: '年休假' }).first().click();
  // 步骤 12 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: leaveVacationConfig
  // ⏳ 等待 Drawer/Modal 动画完成
  await page.waitForTimeout(500);
  await frame_9.getByPlaceholder('请输入编码').first().click();
  // 步骤 13 [iframe]: 输入 [iframe] "c"
  // ⚠ 复用上方 iframe: leaveVacationConfig
  await frame_9.getByPlaceholder('请输入编码').first().fill('1');
  // 步骤 14 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: leaveVacationConfig
  await frame_9.getByPlaceholder('请输入假期名称').first().click();
  // 步骤 15 [iframe]: 输入 [iframe] "c"
  // ⚠ 复用上方 iframe: leaveVacationConfig
  // await frame_9.getByPlaceholder('请输入假期名称').first().fill('1');
  // 步骤 16 [iframe]: 输入 [iframe] "测试"
  // ⚠ 复用上方 iframe: leaveVacationConfig
  await frame_9.getByPlaceholder('请输入假期名称').first().fill('测试');
  // 步骤 17 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: leaveVacationConfig
  await frame_9.getByPlaceholder('请输入类型说明').first().click();
  // 步骤 18 [iframe]: 输入 [iframe] "测试"
  // ⚠ 复用上方 iframe: leaveVacationConfig
  await frame_9.getByPlaceholder('请输入类型说明').first().fill('测试');
  // 步骤 19 [iframe]: 选择 [iframe] "是" [antd-select]
  // ⚠ 复用上方 iframe: leaveVacationConfig
  // 打开下拉面板
  await frame_9.locator('.ant-form-item').filter({ hasText: '是否一次性休完' }).locator('.ant-select-selector').first().click();
  await page.waitForTimeout(200);
  await frame_9.locator('.ant-select-dropdown:visible').waitFor({ state: 'visible', timeout: 10000 });
  await frame_9.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: '是' }).first().click();
  // 步骤 20 [iframe]: 选择 [iframe] "是" [antd-select]
  // ⚠ 复用上方 iframe: leaveVacationConfig
  // 打开下拉面板
  await frame_9.locator('.ant-form-item').filter({ hasText: '是否包含公休' }).locator('.ant-select-selector').first().click();
  await page.waitForTimeout(200);
  await frame_9.locator('.ant-select-dropdown:visible').waitFor({ state: 'visible', timeout: 10000 });
  await frame_9.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: '是' }).first().click();
  // 步骤 21 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: leaveVacationConfig
  await frame_9.locator('.ant-input-number-input').first().click();
  // 步骤 23 [iframe]: 输入 [iframe] "5"
  // ⚠ 复用上方 iframe: leaveVacationConfig
  await frame_9.locator('.ant-input-number-input').first().fill('5');
  // 步骤 22 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: leaveVacationConfig
  await frame_9.locator('.ant-input-number-input').last().click();
  // 步骤 24 [iframe]: 输入 [iframe] "5"
  // ⚠ 复用上方 iframe: leaveVacationConfig
  await frame_9.locator('.ant-input-number-input').last().fill('5');
  // 步骤 25 [iframe]: 滚动 [iframe] Δ(0,250)
  // ⚠ 复用上方 iframe: leaveVacationConfig
  // 滚动操作 Δ(0, 250)
  await frame_9.locator('.ant-drawer-body:visible, .ant-modal-body:visible, body').first().evaluate(el => el.scrollBy(0, 250));
  // 步骤 26 [iframe]: 点击 [iframe] "保存"
  // ⚠ 复用上方 iframe: leaveVacationConfig
  await frame_9.getByText('保存').first().click();
  // 步骤 27 [iframe]: 点击 [iframe] "编辑"
  // ⚠ 复用上方 iframe: leaveVacationConfig
  await frame_9.locator('span.click-span:has-text("编辑")').nth(1).click();
  // 步骤 28 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: leaveVacationConfig
  // ⏳ 等待 Drawer/Modal 动画完成
  await page.waitForTimeout(500);
  // await frame_9.getByText(/休假类型取消保存休假类型休假类型年休假ANNUALMARRI/).first().click();
  // 步骤 29 [iframe]: 输入 [iframe] "1"
  // ⚠ 复用上方 iframe: leaveVacationConfig
  await frame_9.getByPlaceholder('请输入编码').first().fill('1');
  // 步骤 30 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: leaveVacationConfig
  // await frame_9.getByText(/休假类型取消保存休假类型休假类型年休假ANNUALMARRI/).first().click();
  // 步骤 31 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: leaveVacationConfig
  await frame_9.getByPlaceholder('请输入假期名称').first().click();
  // 步骤 32 [iframe]: 输入 [iframe] "测试修改"
  // ⚠ 复用上方 iframe: leaveVacationConfig
  await frame_9.getByPlaceholder('请输入假期名称').first().fill('测试修改');
  // 步骤 33 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: leaveVacationConfig
  await frame_9.getByPlaceholder('请输入类型说明').first().click();
  // 步骤 34 [iframe]: 输入 [iframe] "测试修改"
  // ⚠ 复用上方 iframe: leaveVacationConfig
  await frame_9.getByPlaceholder('请输入类型说明').first().fill('测试修改');
  // 步骤 35 [iframe]: 点击 [iframe] "是否一次性休完"
  // ⚠ 复用上方 iframe: leaveVacationConfig
  await frame_9.getByText('是否一次性休完').first().click();
  // 步骤 36 [iframe]: 选择 [iframe] "否" [antd-select]
  // ⚠ 复用上方 iframe: leaveVacationConfig
  // 打开下拉面板
  await frame_9.locator('.ant-form-item').filter({ hasText: '是否一次性休完' }).locator('.ant-select-selector').first().click();
  await page.waitForTimeout(200);
  await frame_9.locator('.ant-select-dropdown:visible').waitFor({ state: 'visible', timeout: 10000 });
  await frame_9.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: '否' }).first().click();
  // 步骤 37 [iframe]: 选择 [iframe] "否" [antd-select]
  // ⚠ 复用上方 iframe: leaveVacationConfig
  // 打开下拉面板
  await frame_9.locator('.ant-form-item').filter({ hasText: '是否包含公休' }).locator('.ant-select-selector').first().click();
  await page.waitForTimeout(200);
  await frame_9.locator('.ant-select-dropdown:visible').waitFor({ state: 'visible', timeout: 10000 });
  await frame_9.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: '否' }).first().click();
  // 步骤 38 [iframe]: 滚动 [iframe] Δ(0,375)
  // ⚠ 复用上方 iframe: leaveVacationConfig
  // 滚动操作 Δ(0, 375)
  await frame_9.locator('.ant-drawer-body:visible, .ant-modal-body:visible, body').first().evaluate(el => el.scrollBy(0, 375));
  // 步骤 39 [iframe]: 点击 [iframe] "工龄年以内，休天添加"
  // ⚠ 复用上方 iframe: leaveVacationConfig
  await frame_9.locator('.ant-input-number-input').first().click();
  // 步骤 40 [iframe]: 输入 [iframe] "10"
  // ⚠ 复用上方 iframe: leaveVacationConfig
  await frame_9.locator('.ant-input-number-input').first().fill('10');
  // 步骤 41 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: leaveVacationConfig
  await frame_9.locator('.ant-input-number-input').last().click();
  // 步骤 42 [iframe]: 输入 [iframe] "10"
  // ⚠ 复用上方 iframe: leaveVacationConfig
  await frame_9.locator('.ant-input-number-input').last().fill('10');
  // 步骤 43 [iframe]: 点击 [iframe] "保存"
  // ⚠ 复用上方 iframe: leaveVacationConfig
  await frame_9.getByText('保存').first().click();
  // 步骤 44 [iframe]: 点击 [iframe] "删除"
  // ⚠ 复用上方 iframe: leaveVacationConfig
  await frame_9.locator('span.click-span:has-text("删除")').nth(1).click();
  // 流程结束
});
