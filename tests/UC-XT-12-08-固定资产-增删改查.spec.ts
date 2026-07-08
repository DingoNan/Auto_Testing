import { test, expect } from '@playwright/test';

test('固定资产-增删改查', async ({ page }) => {
  // [优化] 智能重试：对关键操作自动重试
  async function smartRetry(action, options = {}) {
    const { maxRetries = 2, delay = 500, description = '操作' } = options;
    let lastError;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        if (attempt > 0) {
          console.log(`  🔄 重试 ${description} (第 ${attempt} 次)...`);
          await page.waitForTimeout(delay);
        }
        await action();
        return;
      } catch (e) {
        lastError = e;
        if (attempt < maxRetries && (
          e.message.includes('Timeout') ||
          e.message.includes('waiting for') ||
          e.message.includes('not visible') ||
          e.message.includes('detached')
        )) {
          continue;
        }
        throw e;
      }
    }
    throw lastError;
  }

  // [优化] 安全点击：拦截时自动降级为 force:true
  async function safeClick(locator, options = {}) {
    try {
      await locator.click(options);
    } catch (e) {
      const msg = e.message || '';
      if (msg.includes('intercepts pointer events') || msg.includes('subtree intercepts')) {
        console.log('  🔄 元素被遮挡，使用 force:true 重试点击...');
        await locator.click({ ...options, force: true });
        return;
      }
      if (msg.includes('not visible') || msg.includes('detached') || msg.includes('is not visible')) {
        console.log('  🔄 元素不可见，等待后 force:true 重试...');
        await page.waitForTimeout(800);
        try { await locator.click({ ...options, force: true }); return; } catch (_) {}
      }
      throw e;
    }
  }

  // 视口与录制时一致 (1920x922)
  await page.setViewportSize({ width: 1440, height: 900 });

  await page.goto('http://172.16.21.242:8080/caic/#/caic-web/login');
  await page.waitForLoadState('networkidle');

  // 步骤 1: 点击
  await safeClick(page.getByPlaceholder('账号').first());
  // 步骤 2: 输入 "admin"
  await page.getByPlaceholder('账号').first().fill('admin');
  // 步骤 3: 点击
  await safeClick(page.getByPlaceholder('密码').first());
  // 步骤 4: 输入 "{{PASSWORD}}"
  await page.getByPlaceholder('密码').first().fill('1');
  // 步骤 5: 点击 "账号密码登录"
  await safeClick(page.getByText('账号密码登录').first());
  await smartRetry(async () => { await page.waitForURL('**/caic/#/caic-web', { timeout: 10000 }); }, { description: '等待导航' });
  // 步骤 6: 点击 "配置管理"
  await safeClick(page.getByText('配置管理').first());
  // 步骤 7: 滚动 Δ(0,250)
  await page.mouse.wheel(0, 250);
  // 步骤 8: 点击 "固定资产配置"
  await safeClick(page.getByText('固定资产配置').first());
  // 步骤 9 [iframe]: 点击 [iframe] "新增"
  const frame_9 = page.frameLocator('iframe[src*="assetConfiguration"]');
  await safeClick(frame_9.getByText('新增').first());
  // 步骤 10 [iframe]: 点击 [iframe]
  await page.waitForTimeout(500);
  await safeClick(frame_9.locator('#form_item_assetType').first());
  // 步骤 11 [iframe]: 输入 [iframe] "test"
  await frame_9.locator('#form_item_assetType').first().fill('test');
  // 步骤 12 [iframe]: 点击 [iframe] "确定"
  await safeClick(frame_9.getByText('确定').first());
  // 步骤 13 [iframe]: 点击 [iframe]
  await safeClick(frame_9.locator('div.basice_layout_main.isMain > div.basice_layout_header:nth-of-type(1) > div.ant-row.bottom_row:nth-of-type(1) > div.ant-col.ant-col-14:nth-of-type(2) > div.filterWrap > div.ant-space.ant-space-horizontal > div.ant-space-item:nth-of-type(2) > input.ant-input').first());
  // 步骤 14 [iframe]: 输入 [iframe] "test"
  await frame_9.locator('div.basice_layout_main.isMain > div.basice_layout_header:nth-of-type(1) > div.ant-row.bottom_row:nth-of-type(1) > div.ant-col.ant-col-14:nth-of-type(2) > div.filterWrap > div.ant-space.ant-space-horizontal > div.ant-space-item:nth-of-type(2) > input.ant-input').first().fill('test');
  // 步骤 15 [iframe]: 点击 [iframe]
  await safeClick(frame_9.locator('.filterWrap .advanced-search').first());
  // 步骤 16 [iframe]: 点击 [iframe] "编辑"
  await safeClick(frame_9.getByText('编辑').first());
  // 步骤 17 [iframe]: 点击 [iframe]
  await page.waitForTimeout(500);
  await safeClick(frame_9.locator('#form_item_assetType').first());
  // 步骤 18 [iframe]: 输入 [iframe] "test-1"
  await frame_9.locator('#form_item_assetType').first().fill('test-1');
  // 步骤 19 [iframe]: 点击 [iframe] "确定"
  await safeClick(frame_9.getByText('确定').first());
  // 步骤 20 [iframe]: 点击 [iframe]
  await safeClick(frame_9.locator('.filterWrap .advanced-search').first());
  // 步骤 21 [iframe]: 点击 [iframe] "删除"
  await safeClick(frame_9.getByText('删除').first());
  // 步骤 22 [iframe]: 点击 [iframe] "OK"
  await page.waitForTimeout(500);
  await smartRetry(async () => { await frame_9.locator('.ant-modal:visible').waitFor({ state: 'visible', timeout: 5000 }); }, { description: '等待 .ant-modal 下拉面板' });
  await safeClick(frame_9.locator('.ant-modal:visible').getByText('OK').first());
  // 等待 Modal 消失（删除操作完成）
  await frame_9.locator('.ant-modal:visible').waitFor({ state: 'hidden', timeout: 10000 });
  // 流程结束
});
