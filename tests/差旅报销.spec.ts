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
  await page.locator('#lev2_1058034174281010539 > .lev3 > .lev3Ul > li > .lev3Title > .navText').first().click();
  const page1 = await page1Promise;
  await page1.locator('iframe[name="zwIframe"]').contentFrame().locator('#account_field0102__').click();
  await page1.locator('iframe[name="layui-layer-iframe1"]').contentFrame().getByText('北京中科江南信息技术股份有限公司').click();
  await page1.getByText('确定').click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().locator('.icon.CAP.cap-icon-mingxibiaoxuanzeqi').first().click();
  await page1.locator('iframe[name="layui-layer-iframe2"]').contentFrame().getByText('朱支群').click();
  await page1.getByText('确定').click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().locator('.icon.CAP.cap-icon-riqishijian').first().click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().getByText('‹').click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().getByRole('cell', { name: '23', exact: true }).click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().locator('#timeHours').selectOption('10');
  await page1.locator('iframe[name="zwIframe"]').contentFrame().getByText('确定').click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().locator('#field0119_8459825713790208278_btn > .icon').click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().getByText('‹').click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().getByRole('cell', { name: '26', exact: true }).click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().getByText('确定').click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().locator('#field0116_8459825713790208278_id > .cap4-text > .cap4-text__right > .cap4-text__relation > .icon').click();
  await page1.locator('iframe[name="layui-layer-iframe3"]').contentFrame().getByRole('textbox', { name: '搜索关键字' }).nth(1).click();
  await page1.locator('iframe[name="layui-layer-iframe3"]').contentFrame().getByRole('textbox', { name: '搜索关键字' }).nth(1).click();
  await page1.locator('iframe[name="layui-layer-iframe3"]').contentFrame().getByRole('textbox', { name: '搜索关键字' }).nth(1).fill('北京');
  await page1.locator('iframe[name="layui-layer-iframe3"]').contentFrame().getByRole('textbox', { name: '搜索关键字' }).nth(1).press('Enter');
  await page1.locator('iframe[name="layui-layer-iframe3"]').contentFrame().getByText('北京市').first().click();
  await page1.getByText('确定').click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().locator('#field0118_8459825713790208278_id > .cap4-text > .cap4-text__right > .cap4-text__relation > .icon').click();
  await page1.locator('iframe[name="layui-layer-iframe4"]').contentFrame().getByRole('textbox', { name: '搜索关键字' }).nth(1).click();
  await page1.locator('iframe[name="layui-layer-iframe4"]').contentFrame().getByRole('textbox', { name: '搜索关键字' }).nth(1).fill('哈尔滨');
  await page1.locator('iframe[name="layui-layer-iframe4"]').contentFrame().getByRole('textbox', { name: '搜索关键字' }).nth(1).press('Enter');
  await page1.locator('iframe[name="layui-layer-iframe4"]').contentFrame().getByText('黑龙江省').click();
  await page1.getByText('确定').click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().locator('.cap4-number__relation > .icon').first().click();
  await page1.locator('iframe[name="layui-layer-iframe5"]').contentFrame().getByText('60.00', { exact: true }).click();
  await page1.getByText('确定').click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().locator('.cap4-select__box').click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().locator('#selectOption_0').click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().locator('#field0126_8459825713790208278_id > .cap4-number > .cap4-number__right > .cap4-number__relation > .icon').click();
  await page1.locator('iframe[name="layui-layer-iframe6"]').contentFrame().locator('tr:nth-child(16) > td > .v-easy-table-vertical-border > .v-easy-table-checkbox-wrapper > .v-easy-table-checkbox > .v-easy-table-checkbox-input').check();
  await page1.getByText('确定').click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().locator('.cap4-number__cnt.field-content.cap4-number__editcnt.is-active > div:nth-child(2) > .is-activeInput').click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().locator('.cap4-overlength-textarea').click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().locator('.cap4-overlength-textarea').fill('606.74');
  await page1.locator('iframe[name="zwIframe"]').contentFrame().getByRole('img').click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().getByRole('img').click();
  await page1.locator('iframe[name="layui-layer-iframe7"]').contentFrame().getByRole('button', { name: '票据上传' }).click();
  await page1.locator('iframe[name="layui-layer-iframe8"]').contentFrame().getByText('支持增值税普通/电子/专用发票、定额发票、火车票、飞机票、出租车票、车船票、过路费、银行电子回单、通用机打发票、财政电子票据、电子海关专用缴款书 （jpg、').click();
  await page1.locator('iframe[name="layui-layer-iframe8"]').contentFrame().getByText(' 票据（纸票、电票、混票上传）上传  支持增值税普通/电子/专用发票、定额发票、火车票、飞机票、出租车票、车船票、过路费、银行电子回单、通用机打发票、财政电子').setInputFiles(['dzfp_26232000000676709671_北京中科江南信息技术股份有限公司_20260701141047.pdf', 'dzfp_26232000000677359366_北京中科江南信息技术股份有限公司_20260701141045.pdf', 'dzfp_26232000000677506741_北京中科江南信息技术股份有限公司_20260701141050.pdf']);
  await page1.getByText('下一步').click();
  await page1.getByText('存入票夹').click();
  await page1.locator('[id="73701570_main_footer"]').getByText('确认').click();
  await page1.locator('iframe[name="layui-layer-iframe7"]').contentFrame().locator('td > .layui-table-cell > .layui-unselect > .layui-icon').first().click();
  await page1.locator('iframe[name="layui-layer-iframe7"]').contentFrame().locator('.layui-table-hover > .layui-table-col-special > .layui-table-cell > .layui-unselect > .layui-icon').click();
  await page1.locator('iframe[name="layui-layer-iframe7"]').contentFrame().locator('.layui-table-hover > .layui-table-col-special > .layui-table-cell > .layui-unselect > .layui-icon').click();
  await page1.getByText('确认').click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().locator('.cap4-number__cnt.field-content.cap4-number__editcnt.is-active > div:nth-child(2) > .is-activeInput').click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().locator('.cap4-number__cnt.field-content.cap4-number__editcnt.is-active > div:nth-child(2) > .is-activeInput').click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().locator('.cap4-overlength-textarea').fill('643.14');
  await page1.locator('iframe[name="layui-layer-iframe10"]').contentFrame().getByRole('button', { name: 'Choose File' }).click();
  await page1.locator('iframe[name="layui-layer-iframe10"]').contentFrame().getByRole('button', { name: 'Choose File' }).setInputFiles(['结账单20260701.pdf', '结账单202607011.pdf', '结账单2026070111.pdf']);
  await page1.locator('iframe[name="layui-layer-iframe10"]').contentFrame().getByText('确定').click();
  await page1.locator('#saveDraft_a').click();
});