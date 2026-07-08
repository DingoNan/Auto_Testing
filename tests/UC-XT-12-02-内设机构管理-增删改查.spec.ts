import { test, expect } from '@playwright/test';

test('UC-XT-12-02-内设机构管理-增删改查', async ({ page }) => {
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
  // 步骤 2: 输入 "a'd"
  // await page.getByPlaceholder('账号').first().fill('a\'d');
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
  // 步骤 8: 悬停 "内设机构管理"
  await page.getByText('内设机构管理').hover();
  // 步骤 9: 点击 "内设机构管理"
  await page.getByText('内设机构管理').first().click();
  // 步骤 10 [iframe]: 点击 [iframe] "新增"
  // ⚠ 此操作在 iframe 内 (institutionManage)
  const frame_10 = page.frameLocator('iframe[src*="institutionManage"]');
  await frame_10.getByText('新增').first().click();
  // 步骤 11 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: institutionManage
  // ⏳ 等待 Drawer/Modal 动画完成
  await page.waitForTimeout(500);
  await frame_10.locator('#form_item_code').first().click();
  // 步骤 12 [iframe]: 输入 [iframe] "test"
  // ⚠ 复用上方 iframe: institutionManage
  await frame_10.locator('#form_item_code').first().fill('test');
  // 步骤 13 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: institutionManage
  await frame_10.locator('#form_item_name').first().click();
  // 步骤 14 [iframe]: 输入 [iframe] "test"
  // ⚠ 复用上方 iframe: institutionManage
  await frame_10.locator('#form_item_name').first().fill('test');
  // 步骤 15 [iframe]: 滚动 [iframe] Δ(0,500)
  // ⚠ 复用上方 iframe: institutionManage
  // 滚动操作 Δ(0, 500)
  await frame_10.locator('.ant-drawer-body:visible, .ant-modal-body:visible, body').first().evaluate(el => el.scrollBy(0, 500));
  // 步骤 16 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: institutionManage
  await frame_10.getByPlaceholder('请输入主要职责').first().click();
  // 步骤 17 [iframe]: 输入 [iframe] "t"
  // ⚠ 复用上方 iframe: institutionManage
  await frame_10.getByPlaceholder('请输入主要职责').first().fill('t');
  // 步骤 18 [iframe]: 输入 [iframe] "test"
  // ⚠ 复用上方 iframe: institutionManage
  await frame_10.getByPlaceholder('请输入主要职责').first().fill('test');
  // 步骤 19 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: institutionManage
  await frame_10.getByPlaceholder('请输入排序').first().click();
  // 步骤 20 [iframe]: 输入 [iframe] "2"
  // ⚠ 复用上方 iframe: institutionManage
  await frame_10.getByPlaceholder('请输入排序').first().fill('2');
  // 步骤 21 [iframe]: 点击 [iframe] "确定"
  // ⚠ 复用上方 iframe: institutionManage
  await frame_10.getByText('确定').first().click();
  // 步骤 22 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: institutionManage
  await frame_10.getByPlaceholder('请输入编码、机构名称或领导姓名').first().click();
  // 步骤 23 [iframe]: 输入 [iframe] "test"
  // ⚠ 复用上方 iframe: institutionManage
  await frame_10.getByPlaceholder('请输入编码、机构名称或领导姓名').first().fill('test');
  // 步骤 24 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: institutionManage
  await frame_10.locator('.filterWrap .advanced-search').first().click();
  // 步骤 25 [iframe]: 点击 [iframe] "编辑"
  // ⚠ 复用上方 iframe: institutionManage
  await frame_10.getByText('编辑').first().click();
  // 步骤 26 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: institutionManage
  // ⏳ 等待 Drawer/Modal 动画完成
  await page.waitForTimeout(500);
  await frame_10.locator('#form_item_code').first().click();
  // 步骤 27 [iframe]: 输入 [iframe] "test-"
  // ⚠ 复用上方 iframe: institutionManage
  await frame_10.locator('#form_item_code').first().fill('test-');
  // 步骤 28 [iframe]: 输入 [iframe] "test-update"
  // ⚠ 复用上方 iframe: institutionManage
  await frame_10.locator('#form_item_code').first().fill('test-update');
  // 步骤 29 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: institutionManage
  await frame_10.locator('#form_item_name').first().click();
  // 步骤 30 [iframe]: 输入 [iframe] "test-"
  // ⚠ 复用上方 iframe: institutionManage
  await frame_10.locator('#form_item_name').first().fill('test-');
  // 步骤 31 [iframe]: 输入 [iframe] "test-update"
  // ⚠ 复用上方 iframe: institutionManage
  await frame_10.locator('#form_item_name').first().fill('test-update');
  // 步骤 32 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: institutionManage
  await frame_10.getByPlaceholder('请输入主要职责').first().click();
  // 步骤 33 [iframe]: 输入 [iframe] "test-update"
  // ⚠ 复用上方 iframe: institutionManage
  await frame_10.getByPlaceholder('请输入主要职责').first().fill('test-update');
  // 步骤 34 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: institutionManage
  await frame_10.locator('div.ant-drawer-content > div.ant-drawer-wrapper-body > div.ant-drawer-body > div.ant-spin-nested-loading > div.ant-spin-container > div.drawer-content-wrapper > div.basice_layout > section.ant-layout.basice_layout_content').first().click();
  // 步骤 35 [iframe]: 输入 [iframe] "4"
  // ⚠ 复用上方 iframe: institutionManage
  await frame_10.getByPlaceholder('请输入排序').first().fill('4');
  // 步骤 36 [iframe]: 点击 [iframe] "确定"
  // ⚠ 复用上方 iframe: institutionManage
  await frame_10.getByText('确定').first().click();
  // 步骤 37 [iframe]: 点击 [iframe] "模糊查询："
  // ⚠ 复用上方 iframe: institutionManage
  await frame_10.getByText('模糊查询：').first().click();
  // 步骤 38 [iframe]: 输入 [iframe] "test"
  // ⚠ 复用上方 iframe: institutionManage
  await frame_10.getByPlaceholder('请输入编码、机构名称或领导姓名').first().fill('test');
  // 步骤 39 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: institutionManage
  await frame_10.locator('.filterWrap .advanced-search').first().click();
  // 步骤 40 [iframe]: 点击 [iframe] "删除"
  // ⚠ 复用上方 iframe: institutionManage
  await frame_10.locator('.click-span').last().click();
  // 流程结束
});
