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
  await page.locator('#login_password1').click();
  await page.locator('#login_password1').click();
  await page.locator('#login_password1').fill('zkjn123456');
  await page.getByRole('button', { name: '登 录' }).click();
  await page.locator('li:nth-child(12) > .lev1Title > .navText').click();
  page.once('dialog', dialog => {
    console.log(`Dialog message: ${dialog.message()}`);
    dialog.dismiss().catch(() => {});
  });
  const page1Promise = page.waitForEvent('popup');
  await page.locator('[id="000_/collabora_-5699641293930740969"] > .navText').click();
  const page1 = await page1Promise;
  await page1.locator('iframe[name="zwIframe"]').contentFrame().locator('.icon.CAP.cap-icon-riqishijian').first().click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().getByText('确定').click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().locator('i').nth(2).click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().locator('#selectOption_1').click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().locator('#field0021_inner').click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().getByText(' 酒店 ').click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().locator('#field0007_btn > .icon').click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().getByText('确定').click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().locator('#field0023 > .cap4-select__text > .cap4-select__box > .cap4-select__icon > .icon.CAP.cap-icon-shu-zhankai').click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().locator('#selectOption_1').click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().locator('#field0044_id > .cap4-text > .cap4-text__right > .cap4-text__relation > .icon').click();
  await page1.locator('iframe[name="layui-layer-iframe1"]').contentFrame().locator('.v-easy-table-vertical-border').first().click();
  await page1.locator('iframe[name="layui-layer-iframe1"]').contentFrame().getByRole('textbox', { name: '搜索关键字' }).click();
  await page1.locator('iframe[name="layui-layer-iframe1"]').contentFrame().getByRole('textbox', { name: '搜索关键字' }).fill('哈尔滨');
  await page1.locator('iframe[name="layui-layer-iframe1"]').contentFrame().getByRole('textbox', { name: '搜索关键字' }).press('Enter');
  await page1.locator('iframe[name="layui-layer-iframe1"]').contentFrame().locator('.v-easy-table-vertical-border').first().click();
  await page1.getByText('确定').click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().locator('#field0009_id > .cap4-text > .cap4-text__right > .cap4-text__cnt > input').click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().locator('.cap4-text__cnt > .is-active').fill('哈尔滨财政项目支持');
  await page1.locator('iframe[name="zwIframe"]').contentFrame().locator('.cap4-text__cnt > .is-active').click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().locator('.cap4-text__cnt > .is-active').dblclick();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().locator('.cap4-text__cnt > .is-active').click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().locator('.cap4-text__cnt > .is-active').fill('哈尔滨财政');
  await page1.locator('iframe[name="zwIframe"]').contentFrame().locator('textarea').first().click();
  await page1.locator('iframe[name="zwIframe"]').contentFrame().locator('textarea').first().fill('哈尔滨财政支持');
  await page1.locator('#saveDraft_a').click();
});