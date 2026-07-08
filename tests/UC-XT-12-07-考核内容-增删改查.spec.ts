import { test, expect } from '@playwright/test';

test('UC-XT-12-07-考核内容-增删改查', async ({ page }) => {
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
  
  // v1.1.1: 等待页面元素就绪（含折叠面板自动展开）
  try {
    await page.getByPlaceholder('密码').first().waitFor({ state: 'visible', timeout: 3000 });
  } catch (_) {
    // 元素可能在折叠面板中，留待 safeClick 自动处理
    await page.waitForTimeout(500);
  }
  // 步骤 5: 输入 "1"
  await page.getByPlaceholder('密码').first().fill('1');
  
  // 步骤 4: 点击 "账号密码登录"
  await page.getByText('账号密码登录').first().click();
  await page.waitForURL('**/caic/#/caic-web', { timeout: 10000 });
  await page.goto('http://172.16.21.242:8080/caic/#/caic-web');
  await page.waitForLoadState('networkidle');

  // 步骤 6: 点击 "配置管理"
  await page.getByText('配置管理').first().click();
  // 步骤 7: 滚动 Δ(0,375)
  // 滚动操作 Δ(0, 375)
  await page.mouse.wheel(0, 375);
  // 步骤 8: 点击 "考核配置"
  await page.getByText('考核配置').first().click();
  // 步骤 9 [iframe]: 点击 [iframe] "2考核内容考核内容配置"
  // ⚠ 此操作在 iframe 内 (kpiConfig)
  const frame_9 = page.frameLocator('iframe[src*="kpiConfig"]');
  await frame_9.getByText('2考核内容考核内容配置').first().click();
  // 步骤 10 [iframe]: 点击 [iframe] "添加"
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_9.getByText('添加').first().click();
  // 步骤 11 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: kpiConfig
  // ⏳ 等待 Drawer/Modal 动画完成
  await page.waitForTimeout(500);
  await frame_9.getByPlaceholder('请输入考评名称').first().click();
  // 步骤 12 [iframe]: 输入 [iframe] "c"
  // ⚠ 复用上方 iframe: kpiConfig
  // await frame_9.getByPlaceholder('请输入考评名称').first().fill('c');
  // 步骤 13 [iframe]: 输入 [iframe] "处室负责人考核"
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_9.getByPlaceholder('请输入考评名称').first().fill('处室负责人考核');
  // 步骤 14 [iframe]: 点击 [iframe] "* 考评名称： * 考核对象： #考评项目考评内容最低分值最高分值备注行操作1 删除 新增一行
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_9.getByText('* 考评名称： * 考核对象： #考评项目考评内容最低分值最高分值备注行操作1 删除 新增一行').first().click();
  // 步骤 15 [iframe]: 选择 [iframe] "一般干部" [antd-select]
  // ⚠ 复用上方 iframe: kpiConfig
  // 打开下拉面板
  await frame_9.locator('div.ant-drawer-content > div.ant-drawer-wrapper-body > div.ant-drawer-body:nth-of-type(2) > div.step2EditContent > div.step2EditFormRow:nth-of-type(1) > div.step2EditField:nth-of-type(2) > div.ant-select.step2EditInput > div.ant-select-selector').first().click();
  await page.waitForTimeout(200);
  await frame_9.locator('.ant-select-dropdown:visible').waitFor({ state: 'visible', timeout: 10000 });
  await frame_9.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: '处室负责人' }).first().click();
  // 步骤 16 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_9.locator('div.step2EditContent > div.step2EditTableWrap:nth-of-type(2) > table.step2EditTable > tbody > tr > td:nth-of-type(2) > span.ant-input-affix-wrapper.step2CellInput > input.ant-input').first().click();
  // 步骤 17 [iframe]: 输入 [iframe] "gong'tai"
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_9.locator('div.step2EditContent > div.step2EditTableWrap:nth-of-type(2) > table.step2EditTable > tbody > tr > td:nth-of-type(2) > span.ant-input-affix-wrapper.step2CellInput > input.ant-input').first().fill('gong\'tai');
  // 步骤 18 [iframe]: 输入 [iframe] "工作作风"
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_9.locator('div.step2EditContent > div.step2EditTableWrap:nth-of-type(2) > table.step2EditTable > tbody > tr > td:nth-of-type(2) > span.ant-input-affix-wrapper.ant-input-affix-wrapper-input-with-clear-btn > input.ant-input').first().fill('工作作风');
  // 步骤 19 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_9.getByPlaceholder("请输入").nth(2).click();
  // 步骤 20 [iframe]: 输入 [iframe] "工作态度"
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_9.getByPlaceholder("请输入").nth(2).fill('工作态度');
  // 步骤 21 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_9.getByPlaceholder("请输入").nth(3).click();
  // 步骤 22 [iframe]: 输入 [iframe] "30"
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_9.getByPlaceholder("请输入").nth(3).fill('30');
  // 步骤 23 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_9.getByPlaceholder("请输入").nth(4).click();
  // 步骤 24 [iframe]: 输入 [iframe] "50"
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_9.getByPlaceholder("请输入").nth(4).fill('50');
  // 步骤 25 [iframe]: 点击 [iframe] "新增一行"
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_9.getByText('新增一行').first().click();
  // 步骤 26 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_9.getByPlaceholder("请输入").nth(6).click();
  // 步骤 27 [iframe]: 输入 [iframe] "工作量"
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_9.getByPlaceholder("请输入").nth(6).fill('工作量');
  // 步骤 28 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_9.getByPlaceholder("请输入").nth(7).click();
  // 步骤 29 [iframe]: 输入 [iframe] "gong'zuo"
  // ⚠ 复用上方 iframe: kpiConfig
  // await frame_9.locator('div.step2EditContent > div.step2EditTableWrap:nth-of-type(2) > table.step2EditTable > tbody > tr:nth-of-type(2) > td:nth-of-type(3) > span.ant-input-affix-wrapper.step2CellInput > input.ant-input').first().fill('gong\'zuo');
  // 步骤 30 [iframe]: 输入 [iframe] "工作饱和度"
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_9.getByPlaceholder("请输入").nth(7).fill('工作饱和度');
  // 步骤 31 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_9.getByPlaceholder("请输入").nth(8).click();
  // 步骤 32 [iframe]: 输入 [iframe] "30"
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_9.getByPlaceholder("请输入").nth(8).fill('30');
  // 步骤 33 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_9.getByPlaceholder("请输入").nth(9).click();
  // 步骤 34 [iframe]: 输入 [iframe] "50"
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_9.getByPlaceholder("请输入").nth(9).fill('50');
  // 步骤 35 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_9.getByPlaceholder("请输入").nth(10).click();
  // 步骤 36 [iframe]: 输入 [iframe] "暂无"
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_9.getByPlaceholder("请输入").nth(10).fill('暂无');
  // 步骤 37 [iframe]: 点击 [iframe] "保 存"
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_9.getByText('保 存').first().click();
  // 步骤 38 [iframe]: 点击 [iframe] "编辑"
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_9.getByText('编辑').nth(4).click();
  // 步骤 39 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: kpiConfig
  // ⏳ 等待 Drawer/Modal 动画完成
  await page.waitForTimeout(500);
  await frame_9.locator('div.step2EditContent > div.step2EditTableWrap:nth-of-type(2) > table.step2EditTable > tbody > tr:nth-of-type(1) > td:nth-of-type(2) > span.ant-input-affix-wrapper.ant-input-affix-wrapper-input-with-clear-btn > input.ant-input').first().click();
  // 步骤 40 [iframe]: 输入 [iframe] "工作作风-"
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_9.locator('div.step2EditContent > div.step2EditTableWrap:nth-of-type(2) > table.step2EditTable > tbody > tr:nth-of-type(1) > td:nth-of-type(2) > span.ant-input-affix-wrapper.ant-input-affix-wrapper-input-with-clear-btn > input.ant-input').first().fill('工作作风-');
  // 步骤 41 [iframe]: 输入 [iframe] "工作作风-修改"
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_9.locator('div.step2EditContent > div.step2EditTableWrap:nth-of-type(2) > table.step2EditTable > tbody > tr:nth-of-type(1) > td:nth-of-type(2) > span.ant-input-affix-wrapper.ant-input-affix-wrapper-input-with-clear-btn > input.ant-input').first().fill('工作作风-修改');
  // 步骤 42 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_9.locator('div.step2EditContent > div.step2EditTableWrap:nth-of-type(2) > table.step2EditTable > tbody > tr:nth-of-type(2) > td:nth-of-type(2) > span.ant-input-affix-wrapper.ant-input-affix-wrapper-input-with-clear-btn > input.ant-input').first().click();
  // 步骤 43 [iframe]: 输入 [iframe] "工作量-修改"
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_9.locator('div.step2EditContent > div.step2EditTableWrap:nth-of-type(2) > table.step2EditTable > tbody > tr:nth-of-type(2) > td:nth-of-type(2) > span.ant-input-affix-wrapper.ant-input-affix-wrapper-input-with-clear-btn > input.ant-input').first().fill('工作量-修改');
  // 步骤 44 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_9.locator('div.step2EditContent > div.step2EditTableWrap:nth-of-type(2) > table.step2EditTable > tbody > tr:nth-of-type(1) > td:nth-of-type(3) > span.ant-input-affix-wrapper.ant-input-affix-wrapper-input-with-clear-btn > input.ant-input').first().click();
  // 步骤 45 [iframe]: 输入 [iframe] "工作态度-修改"
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_9.locator('div.step2EditContent > div.step2EditTableWrap:nth-of-type(2) > table.step2EditTable > tbody > tr:nth-of-type(1) > td:nth-of-type(3) > span.ant-input-affix-wrapper.ant-input-affix-wrapper-input-with-clear-btn > input.ant-input').first().fill('工作态度-修改');
  // 步骤 46 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_9.locator('div.ant-drawer-body:nth-of-type(2) > div.step2EditContent > div.step2EditTableWrap:nth-of-type(2) > table.step2EditTable > tbody > tr:nth-of-type(2) > td:nth-of-type(3) > span.ant-input-affix-wrapper.ant-input-affix-wrapper-input-with-clear-btn').first().click();
  // 步骤 47 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_9.locator('div.step2EditContent > div.step2EditTableWrap:nth-of-type(2) > table.step2EditTable > tbody > tr:nth-of-type(2) > td:nth-of-type(3) > span.ant-input-affix-wrapper.ant-input-affix-wrapper-input-with-clear-btn > input.ant-input').first().click();
  // 步骤 48 [iframe]: 输入 [iframe] "工作饱和度-修改"
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_9.locator('div.step2EditContent > div.step2EditTableWrap:nth-of-type(2) > table.step2EditTable > tbody > tr:nth-of-type(2) > td:nth-of-type(3) > span.ant-input-affix-wrapper.ant-input-affix-wrapper-input-with-clear-btn > input.ant-input').first().fill('工作饱和度-修改');
  // 步骤 49 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_9.getByPlaceholder('请输入考评名称').first().click();
  // 步骤 50 [iframe]: 输入 [iframe] "处室负责人考核-修改"
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_9.getByPlaceholder('请输入考评名称').first().fill('处室负责人考核-修改');
  // 步骤 51 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_9.getByPlaceholder("请输入").nth(5).click();
  // 步骤 52 [iframe]: 输入 [iframe] "暂无-修改"
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_9.getByPlaceholder("请输入").nth(5).fill('暂无-修改');
  // 步骤 53 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_9.getByPlaceholder("请输入").nth(10).click();
  // 步骤 54 [iframe]: 输入 [iframe] "暂无-修改"
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_9.getByPlaceholder("请输入").nth(10).fill('暂无-修改');
  // 步骤 55 [iframe]: 点击 [iframe] "保 存"
  // ⚠ 复用上方 iframe: kpiConfig
  await frame_9.getByText('保 存').first().click();
  // 步骤 56 [iframe]: 点击 [iframe] "删除"
  // ⚠ 复用上方 iframe: kpiConfig
  await page.waitForTimeout(500);
  await frame_9.getByText('删除').nth(5).click();
  // 步骤 57 [iframe]: 点击 [iframe] "确认"
  // ⚠ 复用上方 iframe: kpiConfig
  // ⏳ 等待 Drawer/Modal 动画完成
  await page.waitForTimeout(500);
  // ⚠ Modal 确认弹窗内点击（由前一步触发）
  await frame_9.locator('.ant-modal:visible').waitFor({ state: 'visible', timeout: 5000 });
  await frame_9.locator('.ant-modal:visible').getByText('确认').last().click();
  // 流程结束
});
