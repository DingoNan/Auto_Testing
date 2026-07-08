import { test, expect } from '@playwright/test';

test.use({
  viewport: {
    height: 1080,
    width: 1920
  }
});

test('test', async ({ page }) => {
  await page.goto('http://172.16.21.106:40001/');
  await page.waitForURL('http://172.16.21.106:40001/');
  await page.getByRole('textbox', { name: '用户编号/身份证号/手机号码/电子邮箱' }).click();
  await page.getByRole('textbox', { name: '用户编号/身份证号/手机号码/电子邮箱' }).press('CapsLock');
  await page.getByRole('textbox', { name: '用户编号/身份证号/手机号码/电子邮箱' }).fill('T');
  await page.getByRole('textbox', { name: '用户编号/身份证号/手机号码/电子邮箱' }).press('CapsLock');
  await page.getByRole('textbox', { name: '用户编号/身份证号/手机号码/电子邮箱' }).fill('Test');
  await page.getByRole('textbox', { name: '用户编号/身份证号/手机号码/电子邮箱' }).press('CapsLock');
  await page.getByRole('textbox', { name: '用户编号/身份证号/手机号码/电子邮箱' }).fill('TestM');
  await page.getByRole('textbox', { name: '用户编号/身份证号/手机号码/电子邮箱' }).press('CapsLock');
  await page.getByRole('textbox', { name: '用户编号/身份证号/手机号码/电子邮箱' }).fill('TestMoft');
  await page.getByRole('textbox', { name: '用户编号/身份证号/手机号码/电子邮箱' }).press('Tab');
  await page.getByRole('textbox', { name: '密码' }).fill('1');
  await page.getByRole('button', { name: '登 录' }).click();
  await page.getByRole('textbox', { name: '用户编号/身份证号/手机号码/电子邮箱' }).click();
  await page.getByRole('textbox', { name: '用户编号/身份证号/手机号码/电子邮箱' }).press('CapsLock');
  await page.getByRole('textbox', { name: '用户编号/身份证号/手机号码/电子邮箱' }).fill('T');
  await page.getByRole('textbox', { name: '用户编号/身份证号/手机号码/电子邮箱' }).press('CapsLock');
  await page.getByRole('textbox', { name: '用户编号/身份证号/手机号码/电子邮箱' }).fill('Test');
  await page.getByRole('textbox', { name: '用户编号/身份证号/手机号码/电子邮箱' }).press('CapsLock');
  await page.getByRole('textbox', { name: '用户编号/身份证号/手机号码/电子邮箱' }).fill('TestM');
  await page.getByRole('textbox', { name: '用户编号/身份证号/手机号码/电子邮箱' }).press('CapsLock');
  await page.getByRole('textbox', { name: '用户编号/身份证号/手机号码/电子邮箱' }).fill('TestMof');
  await page.getByRole('textbox', { name: '用户编号/身份证号/手机号码/电子邮箱' }).press('Tab');
  await page.getByRole('textbox', { name: '密码' }).fill('1');
  await page.getByRole('button', { name: '登 录' }).click();
  await page.getByRole('listitem', { name: '预算执行', description: '预算执行', exact: true }).click();
  await page.getByText('预算指标核算', { exact: true }).click();
  await page.getByRole('link', { name: '系统配置 ' }).click();
  await page.getByRole('link', { name: '业务场景管理' }).click();
  await page.locator('#frame').contentFrame().getByRole('button', { name: '新增' }).click();
  await page.locator('#frame').contentFrame().locator('[id="_easyui_textbox_input20"]').click();
  await page.locator('#frame').contentFrame().getByRole('link').filter({ hasText: /^$/ }).nth(1).click();
  await page.locator('#frame').contentFrame().locator('#setId_easyui_combobox_i2_1').click();
  await page.locator('#frame').contentFrame().locator('[id="_easyui_textbox_input18"]').click();
  await page.locator('#frame').contentFrame().locator('[id="_easyui_textbox_input18"]').press('CapsLock');
  await page.locator('#frame').contentFrame().locator('[id="_easyui_textbox_input18"]').fill('A');
  await page.locator('#frame').contentFrame().locator('[id="_easyui_textbox_input18"]').press('CapsLock');
  await page.locator('#frame').contentFrame().locator('[id="_easyui_textbox_input18"]').fill('AutotESST');
  await page.locator('#frame').contentFrame().locator('[id="_easyui_textbox_input18"]').press('ArrowLeft');
  await page.locator('#frame').contentFrame().locator('[id="_easyui_textbox_input18"]').fill('AutotEST');
  await page.locator('#frame').contentFrame().locator('[id="_easyui_textbox_input19"]').click();
  await page.locator('#frame').contentFrame().locator('[id="_easyui_textbox_input19"]').fill('000001');
  await page.locator('#frame').contentFrame().locator('[id="_easyui_textbox_input10"]').click();
  await page.locator('#frame').contentFrame().locator('[id="_easyui_textbox_input10"]').fill('');
  await page.locator('#frame').contentFrame().locator('[id="_easyui_textbox_input10"]').press('CapsLock');
  await page.locator('#frame').contentFrame().locator('[id="_easyui_textbox_input10"]').fill('自动化测试');
  await page.locator('#frame').contentFrame().locator('[id="_easyui_textbox_input27"]').click();
  await page.locator('#frame').contentFrame().locator('[id="_easyui_tree_16"]').getByText('安排国库集中支付结余').click();
  await page.locator('#frame').contentFrame().getByRole('link').filter({ hasText: /^$/ }).nth(4).click();
  await page.locator('#frame').contentFrame().locator('[id="_easyui_combobox_i5_0"]').click();
  await page.locator('#frame').contentFrame().getByRole('link').filter({ hasText: /^$/ }).nth(5).click();
  await page.locator('#frame').contentFrame().locator('[id="_easyui_combobox_i3_1"]').click();
  await page.locator('#frame').contentFrame().locator('div:nth-child(2) > div:nth-child(2) > div > div > .textbox > .textbox-addon > .textbox-icon').first().click();
  await page.locator('#frame').contentFrame().getByRole('list').filter({ hasText: '1001 政府支出预算100101 本级支出预算' }).click();
  await page.locator('#frame').contentFrame().locator('.textbox.combo.textbox-focused > .textbox-addon > .textbox-icon').click();
  await page.locator('#frame').contentFrame().locator('div:nth-child(2) > div:nth-child(2) > div > div:nth-child(2) > .textbox > .textbox-addon > .textbox-icon').click();
  await page.locator('#frame').contentFrame().locator('[id="_easyui_combobox_i6_1"]').click();
  await page.locator('#frame').contentFrame().locator('div:nth-child(2) > div:nth-child(2) > div > div:nth-child(3) > .textbox > .textbox-addon > .textbox-icon').click();
  await page.locator('#frame').contentFrame().locator('[id="_easyui_combobox_i4_0"]').click();
  await page.locator('#frame').contentFrame().getByRole('button', { name: '确定' }).click();
  await page.locator('#frame').contentFrame().getByText('请求失败').click();
  await page.locator('#frame').contentFrame().getByRole('link', { name: '确定' }).click();
});