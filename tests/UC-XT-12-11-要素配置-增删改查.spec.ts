import { test, expect } from '@playwright/test';

test('UC-XT-12-11-要素配置-增删改查', async ({ page }) => {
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
  // 步骤 7: 滚动 Δ(0,625)
  // 滚动操作 Δ(0, 625)
  await page.mouse.wheel(0, 625);
  // 步骤 8: 点击 "要素配置"
  await page.getByText('要素配置').first().click();
  // 步骤 9 [iframe]: 点击 [iframe] "新增"
  // ⚠ 此操作在 iframe 内 (elementConfig)
  const frame_9 = page.frameLocator('iframe[src*="elementConfig"]');
  await frame_9.getByText('新增').first().click();
  // 步骤 10 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: elementConfig
  // ⏳ 等待 Drawer/Modal 动画完成
  await page.waitForTimeout(500);
  await frame_9.locator('#form_item_eleName').first().click();
  // 步骤 11 [iframe]: 输入 [iframe] "c"
  // ⚠ 复用上方 iframe: elementConfig
  await frame_9.locator('#form_item_eleName').first().fill('c');
  // 步骤 12 [iframe]: 输入 [iframe] "测试名称"
  // ⚠ 复用上方 iframe: elementConfig
  await frame_9.locator('#form_item_eleName').first().fill('测试名称');
  // 步骤 13 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: elementConfig
  await frame_9.getByPlaceholder('请输入要素简称').first().click();
  // 步骤 14 [iframe]: 输入 [iframe] "a"
  // ⚠ 复用上方 iframe: elementConfig
  await frame_9.getByPlaceholder('请输入要素简称').first().fill('a');
  // 步骤 15 [iframe]: 选择 [iframe] "caic_ele_value_set" [antd-select]
  // ⚠ 复用上方 iframe: elementConfig
  // 打开下拉面板
  await frame_9.locator('.ant-form-item').filter({ hasText: '要素表名' }).locator('.ant-select-selector').first().click();
  await page.waitForTimeout(200);
  await frame_9.locator('.ant-select-dropdown:visible').waitFor({ state: 'visible', timeout: 10000 });
  await frame_9.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: 'caic_ele_value_set' }).first().click();
  // 步骤 16 [iframe]: 选择 [iframe] "否" [antd-select]
  // ⚠ 复用上方 iframe: elementConfig
  // 打开下拉面板
  await frame_9.locator('.ant-form-item').filter({ hasText: '是否启用' }).locator('.ant-select-selector').first().click();
  await page.waitForTimeout(200);
  await frame_9.locator('.ant-select-dropdown:visible').waitFor({ state: 'visible', timeout: 10000 });
  await frame_9.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: '否' }).first().click();
  // 步骤 17 [iframe]: 选择 [iframe] "测试要素" [antd-select]
  // ⚠ 复用上方 iframe: elementConfig
  // 打开下拉面板
  await frame_9.locator('.ant-form-item').filter({ hasText: '关联要素' }).locator('.ant-select-selector').first().click();
  await page.waitForTimeout(200);
  await frame_9.locator('.ant-select-dropdown:visible').waitFor({ state: 'visible', timeout: 10000 });
  await frame_9.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: '测试要素' }).first().click();
  // 步骤 18 [iframe]: 点击 [iframe] "保存"
  // ⚠ 复用上方 iframe: elementConfig
  await frame_9.getByText('保存').first().click();
  // 步骤 19 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: elementConfig
  await frame_9.locator('div.basice_layout_main.isMain > div.basice_layout_header:nth-of-type(1) > div.ant-row.bottom_row:nth-of-type(1) > div.ant-col.ant-col-18:nth-of-type(2) > div.filterWrap > div.ant-space.ant-space-horizontal > div.ant-space-item:nth-of-type(2) > input.ant-input').first().click();
  // 步骤 20 [iframe]: 输入 [iframe] "c"
  // ⚠ 复用上方 iframe: elementConfig
  await frame_9.locator('div.basice_layout_main.isMain > div.basice_layout_header:nth-of-type(1) > div.ant-row.bottom_row:nth-of-type(1) > div.ant-col.ant-col-18:nth-of-type(2) > div.filterWrap > div.ant-space.ant-space-horizontal > div.ant-space-item:nth-of-type(2) > input.ant-input').first().fill('c');
  // 步骤 21 [iframe]: 输入 [iframe] "测试名称"
  // ⚠ 复用上方 iframe: elementConfig
  await frame_9.locator('div.basice_layout_main.isMain > div.basice_layout_header:nth-of-type(1) > div.ant-row.bottom_row:nth-of-type(1) > div.ant-col.ant-col-18:nth-of-type(2) > div.filterWrap > div.ant-space.ant-space-horizontal > div.ant-space-item:nth-of-type(2) > input.ant-input').first().fill('测试名称');
  // 步骤 22 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: elementConfig
  await frame_9.locator('.filterWrap .advanced-search').first().click();
  // 步骤 23 [iframe]: 点击 [iframe] "编辑要素"
  // ⚠ 复用上方 iframe: elementConfig
  await frame_9.getByText('编辑要素').first().click();
  // 步骤 24 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: elementConfig
  // ⏳ 等待 Drawer/Modal 动画完成
  await page.waitForTimeout(500);
  await frame_9.locator('#form_item_eleName').first().click();
  // 步骤 25 [iframe]: 输入 [iframe] "测试名称修改"
  // ⚠ 复用上方 iframe: elementConfig
  await frame_9.locator('#form_item_eleName').first().fill('测试名称修改');
  // 步骤 26 [iframe]: 选择 [iframe] "是" [antd-select]
  // ⚠ 复用上方 iframe: elementConfig
  // 打开下拉面板
  await frame_9.locator('.ant-form-item').filter({ hasText: '是否启用' }).locator('.ant-select-selector').first().click();
  await page.waitForTimeout(200);
  await frame_9.locator('.ant-select-dropdown:visible').waitFor({ state: 'visible', timeout: 10000 });
  await frame_9.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: '是' }).first().click();
  // 步骤 27 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: elementConfig
  await frame_9.getByPlaceholder('请输入备注说明').first().click();
  // 步骤 28 [iframe]: 输入 [iframe] "修改"
  // ⚠ 复用上方 iframe: elementConfig
  await frame_9.getByPlaceholder('请输入备注说明').first().fill('修改');
  // 步骤 29 [iframe]: 点击 [iframe] "保存"
  // ⚠ 复用上方 iframe: elementConfig
  await frame_9.getByText('保存').first().click();
  // 步骤 30 [iframe]: 点击 [iframe] "值集维护"
  // ⚠ 复用上方 iframe: elementConfig
  await frame_9.getByText('值集维护').first().click();
  // 步骤 31 [iframe]: 点击 [iframe] "新增"
  // ⚠ 复用上方 iframe: elementConfig
  // ⏳ 等待 Drawer/Modal 动画完成
  await page.waitForTimeout(500);
  await frame_9.getByText('新增').last().click();
  // 步骤 32 [iframe]: 选择 [iframe] "是" [antd-select]
  // ⚠ 复用上方 iframe: elementConfig
  // 打开下拉面板
  await frame_9.locator('.ant-form-item').filter({ hasText: '是否底级' }).locator('.ant-select-selector').first().click();
  await page.waitForTimeout(200);
  await frame_9.locator('.ant-select-dropdown:visible').waitFor({ state: 'visible', timeout: 10000 });
  await frame_9.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: '是' }).first().click();
  // 步骤 33 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: elementConfig
  await frame_9.getByPlaceholder('请输入编码').first().click();
  // 步骤 34 [iframe]: 输入 [iframe] "1"
  // ⚠ 复用上方 iframe: elementConfig
  await frame_9.getByPlaceholder('请输入编码').first().fill('1');
  // 步骤 35 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: elementConfig
  await frame_9.locator('#form_item_name').first().click();
  // 步骤 36 [iframe]: 输入 [iframe] "ce'shi"
  // ⚠ 复用上方 iframe: elementConfig
  await frame_9.locator('#form_item_name').first().fill('ce\'shi');
  // 步骤 37 [iframe]: 输入 [iframe] "ce'shi'zhi'ji"
  // ⚠ 复用上方 iframe: elementConfig
  await frame_9.locator('#form_item_name').first().fill('ce\'shi\'zhi\'ji');
  // 步骤 38 [iframe]: 输入 [iframe] "测试zhi'ji"
  // ⚠ 复用上方 iframe: elementConfig
  await frame_9.locator('#form_item_name').first().fill('测试zhi\'ji');
  // 步骤 39 [iframe]: 输入 [iframe] "测试职级"
  // ⚠ 复用上方 iframe: elementConfig
  await frame_9.locator('#form_item_name').first().fill('测试职级');
  // 步骤 40 [iframe]: 点击 [iframe] "保存"
  // ⚠ 复用上方 iframe: elementConfig
  await frame_9.getByText('保存').last().click();
  // 步骤 41 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: elementConfig
  await frame_9.locator('div.basice_layout_main > div.basice_layout_header:nth-of-type(1) > div.ant-row.bottom_row:nth-of-type(1) > div.ant-col.ant-col-18:nth-of-type(2) > div.filterWrap > div.ant-space.ant-space-horizontal > div.ant-space-item:nth-of-type(2) > input.ant-input').last().click();
  // 步骤 42 [iframe]: 输入 [iframe] "ce'shi'zhi'ji"
  // ⚠ 复用上方 iframe: elementConfig
  await frame_9.locator('div.basice_layout_main > div.basice_layout_header:nth-of-type(1) > div.ant-row.bottom_row:nth-of-type(1) > div.ant-col.ant-col-18:nth-of-type(2) > div.filterWrap > div.ant-space.ant-space-horizontal > div.ant-space-item:nth-of-type(2) > input.ant-input').last().fill('ce\'shi\'zhi\'ji');
  // 步骤 43 [iframe]: 输入 [iframe] "测试职级"
  // ⚠ 复用上方 iframe: elementConfig
  await frame_9.locator('div.basice_layout_main > div.basice_layout_header:nth-of-type(1) > div.ant-row.bottom_row:nth-of-type(1) > div.ant-col.ant-col-18:nth-of-type(2) > div.filterWrap > div.ant-space.ant-space-horizontal > div.ant-space-item:nth-of-type(2) > input.ant-input').last().fill('测试职级');
  // 步骤 44 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: elementConfig
  await frame_9.locator('.filterWrap .advanced-search').nth(2).click();
  // 步骤 45 [iframe]: 点击 [iframe] "编辑"
  // ⚠ 复用上方 iframe: elementConfig
  await frame_9.getByText('编辑').last().click();
  // 步骤 46 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: elementConfig
  await frame_9.locator('#form_item_name').first().click();
  // 步骤 47 [iframe]: 输入 [iframe] "测试职级xiu'gai"
  // ⚠ 复用上方 iframe: elementConfig
  await frame_9.locator('#form_item_name').first().fill('测试职级xiu\'gai');
  // 步骤 48 [iframe]: 输入 [iframe] "测试职级修改"
  // ⚠ 复用上方 iframe: elementConfig
  await frame_9.locator('#form_item_name').first().fill('测试职级修改');
  // 步骤 49 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: elementConfig
  await frame_9.getByPlaceholder('请输入字段简称').first().click();
  // 步骤 50 [iframe]: 输入 [iframe] "测试职级xiu'gai"
  // ⚠ 复用上方 iframe: elementConfig
  await frame_9.getByPlaceholder('请输入字段简称').first().fill('测试职级xiu\'gai');
  // 步骤 51 [iframe]: 输入 [iframe] "测试职级修改"
  // ⚠ 复用上方 iframe: elementConfig
  await frame_9.getByPlaceholder('请输入字段简称').first().fill('测试职级修改');
  // 步骤 52 [iframe]: 点击 [iframe] "保存"
  // ⚠ 复用上方 iframe: elementConfig
  await frame_9.getByText('保存').last().click();
  // 步骤 53 [iframe]: 点击 [iframe] "删除"
  // ⚠ 复用上方 iframe: elementConfig
  await frame_9.getByText('删除').last().click();
  // 步骤 54 [iframe]: 点击 [iframe] "OK"
  // ⚠ 复用上方 iframe: elementConfig
  // ⚠ Modal 确认弹窗内点击（由前一步触发）
  await frame_9.locator('.ant-modal:visible').waitFor({ state: 'visible', timeout: 5000 });
  await frame_9.locator('.ant-modal:visible').getByText('OK').last().click();
  // 步骤 55 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: elementConfig
  await frame_9.locator('.drawer-btns img').first().click();
  // 步骤 56 [iframe]: 点击 [iframe] "删除"
  // ⚠ 复用上方 iframe: elementConfig
  await frame_9.getByText('删除').first().click();
  // 步骤 57 [iframe]: 点击 [iframe] "确认"
  // ⚠ 复用上方 iframe: elementConfig
  // ⏳ 等待 Drawer/Modal 动画完成
  await page.waitForTimeout(500);
  // ⚠ Modal 确认弹窗内点击（由前一步触发）
  await frame_9.locator('.ant-modal:visible').waitFor({ state: 'visible', timeout: 5000 });
  await frame_9.locator('.ant-modal:visible').getByText('确认').last().click();
  // 流程结束
});
