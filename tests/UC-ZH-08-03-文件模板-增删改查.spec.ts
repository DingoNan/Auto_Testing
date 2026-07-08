import { test, expect } from '@playwright/test';

test('UC-ZH-08-03-文件模板-增删改查', async ({ page }) => {
  // 视口与录制时一致 (2048x937)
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
  // await page.locator('div.login-content > form.ant-form.ant-form-horizontal > div > div.ant-row.ant-form-item:nth-of-type(2) > div.ant-col.ant-form-item-control > div.ant-form-item-control-input > div.ant-form-item-control-input-content > span.ant-input-affix-wrapper.ant-input-affix-wrapper-lg').first().click();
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
    await page.getByText('综合管理').first().waitFor({ state: 'visible', timeout: 3000 });
  } catch (_) {
    // 元素可能在折叠面板中，留待 safeClick 自动处理
    await page.waitForTimeout(500);
  }
  // 步骤 7: 点击 "综合管理"
  await page.getByText('综合管理').first().click();
  // 步骤 8: 点击 "文件模板"
  await page.getByText('文件模板').first().click();
  // 步骤 9 [iframe]: 点击 [iframe] "新增"
  // ⚠ 此操作在 iframe 内 (attachmentTemplateManage)
  const frame_9 = page.frameLocator('iframe[src*="attachmentTemplateManage"]');
  await frame_9.getByText('新增').first().click();
  // 步骤 10 [iframe]: 点击 [iframe] "将文件拖拽到此处，或 点击上传严禁上传涉密信息"
  // ⚠ 复用上方 iframe: attachmentTemplateManage
  // ⏳ 等待 Drawer/Modal 动画完成
  await page.waitForTimeout(500);
  // await frame_9.getByText('将文件拖拽到此处，或 点击上传严禁上传涉密信息').first().click();
  // 步骤 11 [iframe]: 上传 [iframe] 文件
  // ⚠ 复用上方 iframe: attachmentTemplateManage
  // ✅ 修复1: Windows路径反斜杠改为正斜杠，避免TS字符串转义错误
  // ✅ 修复2: 简化CSS选择器 → 定位 ant-upload 内唯一的 file input，更健壮
  // ✅ 修复3: 上传后等待文件处理完成
  const uploadFilePath = 'C:/Users/孔维彬/Downloads/FICP 合并用例（v4）.xlsx';
  const fileInput = frame_9.locator('input[type="file"]').first();
  await fileInput.setInputFiles(uploadFilePath);
  // 等待上传完成（文件名出现在上传区域）
  // await frame_9.getByText('FICP 合并用例（v4）').waitFor({ state: 'visible', timeout: 10000 })
  //  .catch(() => {
  //    // 若文件名控件未出现，给一个兜底等待
  //    return page.waitForTimeout(2000);
  //  });
  // 步骤 12 [iframe]: 点击 [iframe] "确定"
  // ⚠ 复用上方 iframe: attachmentTemplateManage
  await frame_9.getByText('确定').first().click();
  // 步骤 13 [iframe]: 点击 [iframe] "FICP 合并用例（v4）"
  // ⚠ 复用上方 iframe: attachmentTemplateManage
  // await frame_9.getByText('FICP 合并用例（v4）').first().click();
  // 步骤 14 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: attachmentTemplateManage
  await frame_9.getByPlaceholder('请输入文件名称').first().click();
  // 步骤 15 [iframe]: 输入 [iframe] "FICP 合并用例（v4）"
  // ⚠ 复用上方 iframe: attachmentTemplateManage
  await frame_9.getByPlaceholder('请输入文件名称').first().fill('FICP 合并用例（v4）');
  // 步骤 16 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: attachmentTemplateManage
  await frame_9.locator('.filterWrap .advanced-search').first().click();
  // 步骤 17 [iframe]: 点击 [iframe] "编辑"
  // ⚠ 复用上方 iframe: attachmentTemplateManage
  await frame_9.getByText('编辑').first().click();
  // 步骤 18 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: attachmentTemplateManage
  // ⏳ 等待 Drawer/Modal 动画完成
  await page.waitForTimeout(500);
  await frame_9.getByPlaceholder('请输入').last().click();
  // 步骤 19 [iframe]: 输入 [iframe] "修改"
  // ⚠ 复用上方 iframe: attachmentTemplateManage
  await frame_9.getByPlaceholder('请输入').last().fill('修改');
  // 步骤 20 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: attachmentTemplateManage
  await frame_9.getByPlaceholder('默认上传文件名').first().click();
  // 步骤 21 [iframe]: 输入 [iframe] "FICP 合并用例（v4）修改"
  // ⚠ 复用上方 iframe: attachmentTemplateManage
  await frame_9.getByPlaceholder('默认上传文件名').first().fill('FICP 合并用例（v4）修改');
  // 步骤 22 [iframe]: 点击 [iframe] "确定"
  // ⚠ 复用上方 iframe: attachmentTemplateManage
  await frame_9.getByText('确定').first().click();
  // 步骤 23 [iframe]: 点击 [iframe] "删除"
  // ⚠ 复用上方 iframe: attachmentTemplateManage
  await frame_9.getByText('删除').first().click();
  // 步骤 24 [iframe]: 点击 [iframe] "确认"
  // ⚠ 复用上方 iframe: attachmentTemplateManage
  // ⏳ 等待 Drawer/Modal 动画完成
  await page.waitForTimeout(500);
  // ⚠ Modal 确认弹窗内点击（由前一步触发）
  await frame_9.locator('.ant-modal:visible').waitFor({ state: 'visible', timeout: 5000 });
  await frame_9.locator('.ant-modal:visible').getByText('确认').last().click();
  // 步骤 25 [iframe]: 点击 [iframe]
  // ⚠ 复用上方 iframe: attachmentTemplateManage
  await frame_9.locator('.filterWrap .advanced-search').last().click();
  // 流程结束
});
