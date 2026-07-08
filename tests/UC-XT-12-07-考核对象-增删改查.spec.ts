import { test, expect } from '@playwright/test';

test('UC-XT-12-07-考核对象-增删改查', async ({ page }) => {
  // 视口与录制时一致 (1920x879)
  await page.setViewportSize({ width: 1440, height: 920 });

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
  // 步骤 7: 点击 "考核配置"
  await page.getByText('考核配置').first().click();
  // 步骤 8 [iframe]: 点击 [iframe] "添加"
  // ⚠ 此操作在 iframe 内 (kpiConfig)
  const frame_8 = page.frameLocator('iframe[src*="kpiConfig"]');
  await frame_8.getByText('添加').first().click();
  // 步骤 9 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_8.getByPlaceholder('请输入编码').first().click();
  // 步骤 10 [iframe]: 输入 [iframe] "006"
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_8.getByPlaceholder('请输入编码').first().fill('006');
  // 步骤 11 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_8.getByPlaceholder('请输入名称').first().click();
  // 步骤 12 [iframe]: 输入 [iframe] "c"
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_8.getByPlaceholder('请输入名称').first().fill('c');
  // 步骤 13 [iframe]: 输入 [iframe] "测试kao'q"
  // ⚠ 复用上方 iframe: kpiConfig
  // await frame_8.getByPlaceholder('请输入名称').first().fill('测试kao\'q');
  // 步骤 14 [iframe]: 输入 [iframe] "测试kao'ping'zhu'ti"
  // ⚠ 复用上方 iframe: kpiConfig
  // await frame_8.getByPlaceholder('请输入名称').first().fill('测试kao\'ping\'zhu\'ti');
  // 步骤 15 [iframe]: 输入 [iframe] "测试考评主题"
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_8.getByPlaceholder('请输入名称').first().fill('测试考评主题');
  // 步骤 16 [iframe]: 选择 [iframe] "处级副职" [antd-select]
  // ⚠ 复用上方 iframe: kpiConfig
  // 打开下拉面板
  await frame_8.locator('div.surely-table-center:nth-of-type(2) > div.surely-table-center-container > div.surely-table-row.surely-table-row-level-0:nth-of-type(6) > div.surely-table-cell:nth-of-type(5) > div.surely-table-cell-inner > div.surely-table-cell-content.surely-table-cell-text-ellipsis > div.ant-select.ant-select-sm > div.ant-select-selector').first().click();
  await page.waitForTimeout(200);
  await frame_8.locator('.ant-select-dropdown:visible').waitFor({ state: 'visible', timeout: 10000 });
  await frame_8.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: '处级副职' }).first().click();
  // 步骤 17 [iframe]: 选择 [iframe] "处级副职 / 高工" [antd-select]
  // ⚠ 复用上方 iframe: kpiConfig
  // 打开下拉面板
  await frame_8.locator('div.surely-table-center:nth-of-type(2) > div.surely-table-center-container > div.surely-table-row.surely-table-row-level-0:nth-of-type(6) > div.surely-table-cell:nth-of-type(6) > div.surely-table-cell-inner > div.surely-table-cell-content.surely-table-cell-text-ellipsis > div.ant-select.ant-select-sm > div.ant-select-selector').first().click();
  await page.waitForTimeout(200);
  await frame_8.locator('.ant-select-dropdown:visible').waitFor({ state: 'visible', timeout: 10000 });
  await frame_8.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: '处级副职 / 高工' }).first().click();
  // 步骤 18 [iframe]: 点击 [iframe] "保存"
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_8.getByText('保存').first().click();
  // 步骤 19 [iframe]: 点击 [iframe] "添加"
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_8.getByText('添加').last().click();
  // 步骤 20 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_8.getByPlaceholder('请输入编码').first().click();
  // 步骤 21 [iframe]: 输入 [iframe] "00"
  // ⚠ 复用上方 iframe: kpiConfig
  // await frame_8.getByPlaceholder('请输入编码').first().fill('00');
  // 步骤 22 [iframe]: 输入 [iframe] "004"
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_8.getByPlaceholder('请输入编码').first().fill('004');
  // 步骤 23 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_8.getByPlaceholder('请输入名称').first().click();
  // 步骤 24 [iframe]: 输入 [iframe] "测试考核对象"
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_8.getByPlaceholder('请输入名称').first().fill('测试考核对象');
  // 步骤 25 [iframe]: 选择 [iframe] "无" [antd-select]
  // ⚠ 复用上方 iframe: kpiConfig
  // 打开下拉面板
  await frame_8.locator('div.surely-table-center:nth-of-type(2) > div.surely-table-center-container > div.surely-table-row.surely-table-row-level-0:nth-of-type(3) > div.surely-table-cell:nth-of-type(5) > div.surely-table-cell-inner > div.surely-table-cell-content.surely-table-cell-text-ellipsis > div.ant-select.ant-select-sm > div.ant-select-selector').first().click();
  await page.waitForTimeout(200);
  await frame_8.locator('.ant-select-dropdown:visible').waitFor({ state: 'visible', timeout: 10000 });
  await frame_8.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: '无' }).first().click();
  // 步骤 26 [iframe]: 选择 [iframe] "一般干部" [antd-select]
  // ⚠ 复用上方 iframe: kpiConfig
  // 打开下拉面板
  await frame_8.locator('div.surely-table-center:nth-of-type(2) > div.surely-table-center-container > div.surely-table-row.surely-table-row-level-0:nth-of-type(3) > div.surely-table-cell:nth-of-type(6) > div.surely-table-cell-inner > div.surely-table-cell-content.surely-table-cell-text-ellipsis > div.ant-select.ant-select-sm > div.ant-select-selector').first().click();
  await page.waitForTimeout(200);
  await frame_8.locator('.ant-select-dropdown:visible').waitFor({ state: 'visible', timeout: 10000 });
  await frame_8.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: '一般干部' }).first().click();
  // 步骤 27 [iframe]: 点击 [iframe] "保存"
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_8.getByText('保存').first().click();
  // 步骤 28 [iframe]: 勾选 [iframe]
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_8.locator('.surely-table-radio-input').last().click();
  // 步骤 29 [iframe]: 输入 [iframe] "on"
  // ⚠ 复用上方 iframe: kpiConfig
  // await frame_8.getByLabel('Press Space to toggle row selection (checked)').fill('on');
  // 步骤 30 [iframe]: 勾选 [iframe]
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_8.locator('.surely-table-checkbox-input').nth(-2).click();
  // 步骤 31 [iframe]: 输入 [iframe] "on"
  // ⚠ 复用上方 iframe: kpiConfig
  // await frame_8.getByLabel('Press Space to toggle row selection (checked)').fill('on');
  // 步骤 32 [iframe]: 点击 [iframe] "加入右侧 >"
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_8.getByText('加入右侧 >').first().click();
  // 步骤 33 [iframe]: 点击 [iframe] "保存"
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_8.getByText('保存').first().click();
  // 步骤 34 [iframe]: 勾选 [iframe]
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_8.locator('.surely-table-checkbox-input').last().click();
  // 步骤 35 [iframe]: 输入 [iframe] "on"
  // ⚠ 复用上方 iframe: kpiConfig
  // await frame_8.getByLabel('Press Space to toggle row selection (checked)').fill('on');
  // 步骤 36 [iframe]: 点击 [iframe] "移除"
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_8.getByText('移除').last().click();
  // 步骤 37 [iframe]: 点击 [iframe] "确定"
  // ⚠ 复用上方 iframe: kpiConfig
  // ⏳ 等待 Drawer/Modal 动画完成
  await page.waitForTimeout(500);
  // ⚠ Modal 确认弹窗内点击（由前一步触发）
  await frame_8.locator('.ant-modal:visible').waitFor({ state: 'visible', timeout: 5000 });
  await frame_8.locator('.ant-modal:visible').getByText('确定').last().click();
  // 步骤 38 [iframe]: 点击 [iframe] "移除"
  // ⚠ 复用上方 iframe: kpiConfig
  await page.waitForTimeout(500);
  const element_1 = await frame_8.getByText('移除').all();
  await element_1[element_1.length - 4].click();
  // 步骤 39 [iframe]: 点击 [iframe] "确定"
  // ⚠ 复用上方 iframe: kpiConfig
  // ⏳ 等待 Drawer/Modal 动画完成
  await page.waitForTimeout(500);
  // ⚠ Modal 确认弹窗内点击（由前一步触发）
  await frame_8.locator('.ant-modal:visible').waitFor({ state: 'visible', timeout: 5000 });
  await frame_8.locator('.ant-modal:visible').getByText('确定').nth(1).click();
  // 步骤 40 [iframe]: 点击 [iframe] "移除"
  // ⚠ 复用上方 iframe: kpiConfig
  const element_2 = await frame_8.getByText('移除').all();
  await element_2[5].click();
  // 步骤 41 [iframe]: 点击 [iframe] "确定"
  // ⚠ 复用上方 iframe: kpiConfig
  // ⏳ 等待 Drawer/Modal 动画完成
  await page.waitForTimeout(500);
  // ⚠ Modal 确认弹窗内点击（由前一步触发）
  await frame_8.locator('.ant-modal:visible').waitFor({ state: 'visible', timeout: 5000 });
  await frame_8.locator('.ant-modal:visible').getByText('确定').nth(1).click();
  // 流程结束
});
