// AI回放修复 (第3轮, 2026/6/30 14:54:36)
import { test, expect } from '@playwright/test';

test.use({
  viewport: {
    height: 1080,
    width: 1920
  }
});

test('test', async ({ page }) => {
  await page.goto('http://172.16.101.234:50000/login');

  // 登录步骤
  await page.getByRole('textbox', { name: '用户编号/身份证号/手机号码/电子邮箱' }).click();
  await page.getByRole('textbox', { name: '用户编号/身份证号/手机号码/电子邮箱' }).fill('TestMof');
  await page.getByRole('textbox', { name: '密码' }).click();
  await page.getByRole('textbox', { name: '密码' }).fill('1');
  await page.getByRole('button', { name: '登 录' }).click();

  // 进入预算执行模块（移除无效的 description 参数）
  await page.getByRole('listitem', { name: '预算执行', exact: true }).click();
  // 等待页面加载完成，确保后续元素可交互
  await page.waitForLoadState('networkidle');

  // 点击预算指标核算
  await page.getByText('预算指标核算', { exact: true }).click();

  // 系统配置（使用正则匹配忽略特殊字符）
  await page.getByRole('link', { name: /系统配置/ }).click();
  await page.waitForLoadState('networkidle');

  // 模版账套管理
  await page.getByRole('link', { name: '模版账套管理' }).click();

  // 账套管理
  await page.getByRole('link', { name: '账套管理', exact: true }).click();

  // 区划关联账套管理
  await page.getByRole('link', { name: '区划关联账套管理' }).click();

  // 会计科目管理
  await page.getByRole('link', { name: '会计科目管理' }).click();

  // 业务场景管理
  await page.getByRole('link', { name: '业务场景管理' }).click();

  // 业务管理（江西）（同样使用正则）
  await page.getByRole('link', { name: /业务管理（江西）/ }).click();
  await page.waitForLoadState('networkidle');

  // 凭证查询
  await page.getByRole('link', { name: '凭证查询' }).click();

  // 报表查询
  await page.getByRole('link', { name: '报表查询' }).click();
});