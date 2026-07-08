import { test, expect } from '@playwright/test';

test.use({
  viewport: {
    height: 1080,
    width: 1920
  }
});

test('test', async ({ page }) => {
  await page.goto('https://oa.ctjsoft.com/seeyon/index.jsp');
  await page.waitForURL('https://oa.ctjsoft.com/seeyon/index.jsp');
  await page.locator('#login_username').click();
  await page.locator('#login_username').fill('zhuzhiqun');
  await page.locator('#login_username').press('Tab');
  await page.locator('#login_password1').fill('zkjn123456');
  await page.getByRole('button', { name: '登 录' }).click();
  await page.locator('li:nth-child(11) > .lev1Title > .navText').click();
  await page.locator('#lev2_1058034174281010539 > #null > .navText').click();
  page.once('dialog', dialog => {
    console.log(`Dialog message: ${dialog.message()}`);
    dialog.dismiss().catch(() => {});
  });
  const page1Promise = page.waitForEvent('popup');
  await page.locator('#lev2_1058034174281010539 > .lev3 > .lev3Ul > li:nth-child(2) > .lev3Title > .navText').click();
  const page1 = await page1Promise;
  await page1.locator('iframe[name="zwIframe"]').contentFrame().locator('#account_field0065__').click();
  await page1.locator('iframe[name="layui-layer-iframe1"]').contentFrame().getByText('北京中科江南信息技术股份有限公司').click();
  await page1.getByText('确定').click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().locator('#field0147_inner').click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().locator('#selectOption_0').click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().locator('div:nth-child(2) > .cap4-radio__icon > .icon').first().click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().locator('.cap4-radio.is-none.is-must > .cap4-radio__right > .cap4-radio__cnt > div:nth-child(2) > .cap4-radio__icon > .icon').click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().getByRole('img').click();
  await page1.locator('iframe[name="layui-layer-iframe2"]').contentFrame().getByRole('button', { name: '票据上传' }).click();
  await page1.locator('iframe[name="layui-layer-iframe3"]').contentFrame().getByText('支持增值税普通/电子/专用发票、定额发票、火车票、飞机票、出租车票、车船票、过路费、银行电子回单、通用机打发票、财政电子票据、电子海关专用缴款书 （jpg、').click();
  await page1.locator('iframe[name="layui-layer-iframe3"]').contentFrame().getByText(' 票据（纸票、电票、混票上传）上传  支持增值税普通/电子/专用发票、定额发票、火车票、飞机票、出租车票、车船票、过路费、银行电子回单、通用机打发票、财政电子').setInputFiles(['6212979235.ofd', '6212979237.ofd', '6245339926.ofd']);
  await page1.getByText('下一步').click();
  await page1.getByText('存入票夹').click();
  await page1.locator('[id="27610999_main_footer"]').getByText('确认').click();
  await page1.locator('iframe[name="layui-layer-iframe2"]').contentFrame().locator('td > .layui-table-cell > .layui-unselect > .layui-icon').first().click();
  await page1.locator('iframe[name="layui-layer-iframe2"]').contentFrame().locator('.layui-table-hover > .layui-table-col-special > .layui-table-cell > .layui-unselect > .layui-icon').click();
  await page1.locator('iframe[name="layui-layer-iframe2"]').contentFrame().locator('.layui-table-hover > .layui-table-col-special > .layui-table-cell > .layui-unselect > .layui-icon').click();
  await page1.getByText('确认').click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().locator('.icon.CAP.cap-icon-mingxibiaoxuanzeqi').first().click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().getByText('部门科目').click();
  await page1.getByText('取消').click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().locator('.icon.CAP.cap-icon-mingxibiaoxuanzeqi').first().click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().getByText('个人科目', { exact: true }).click();
  await page1.locator('iframe[name="layui-layer-iframe6"]').contentFrame().getByRole('row', { name: '通讯费（GS） 2,000.00 774.92 0.00' }).getByLabel('').check();
  await page1.getByText('确定').click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().locator('#field0042_-7554434861766915927_id > .cap4-select > .cap4-select__right > .cap4-select__relation > .icon').click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().getByText('个人科目', { exact: true }).click();
  await page1.locator('iframe[name="layui-layer-iframe7"]').contentFrame().getByRole('row', { name: '通讯费（GS） 2,000.00 774.92 0.00' }).getByLabel('').check();
  await page1.getByText('确定').click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().locator('#field0042_-6929777729132671258_id > .cap4-select > .cap4-select__right > .cap4-select__relation > .icon').click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().getByText('部门科目').click();
  await page1.locator('.layui-layer-setwin').click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().locator('#field0042_-6929777729132671258_id > .cap4-select > .cap4-select__right > .cap4-select__relation > .icon').click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().getByText('个人科目', { exact: true }).click();
  await page1.locator('iframe[name="layui-layer-iframe9"]').contentFrame().getByRole('row', { name: '通讯费（GS） 2,000.00 774.92 0.00' }).getByLabel('').check();
  await page1.getByText('确定').click();
  await page1.locator('#saveDraft_a').click();
});