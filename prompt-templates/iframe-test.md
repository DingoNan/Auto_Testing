# iframe 内嵌页面测试模板

## 测试场景描述
{{description}}

## 目标页面
URL: {{url}}

## 操作步骤

### 1. 进入 iframe 上下文
1. 在父页面中定位到目标 iframe 元素
   - 使用 `page.frameLocator('iframe[name="..."]')` 或 `page.frameLocator('iframe#...')`
   - 或通过 `page.frame({ url: /partial-url/ })` 匹配 URL
{{#if iframeSelector}}
   - iframe 定位器: `{{iframeSelector}}`
{{/if}}

### 2. 在 iframe 内操作
1. 通过 frameLocator 定位 iframe 内元素
2. 执行所需操作（填写表单、点击按钮、验证信息等）
   {{#if iframeActions}}
   {{#each iframeActions}}
   - {{this}}
   {{/each}}
   {{/if}}

### 3. 离开 iframe 上下文
1. iframe 内的操作不会自动回到主页面
2. 需要操作主页面的元素时，使用 `page.locator(...)` 切回主文档
3. 如需嵌套 iframe（iframe 内的 iframe），继续使用 frameLocator 链式调用：`page.frameLocator('iframe-1').frameLocator('iframe-2')`

### 4. iframe 加载等待
- 使用 `page.waitForSelector('iframe[src*="..."]')` 等待 iframe 加载
- 或使用 `frameLocator.locator('body').waitFor()` 等待 iframe 内容渲染完成

## 预期结果
- {{expectedResult}}
{{#if assertions}}
{{#each assertions}}
- {{this}}
{{/each}}
{{/if}}

## 特殊注意事项
- CAIC 系统大量使用 iframe 嵌套页面（每个功能模块一个 iframe），这是最常见的测试场景
- 点击菜单 → iframe 加载需要时间，务必等待 iframe 完全加载后再操作
- iframe 的 src URL 通常包含动态参数（如菜单ID、时间戳），推荐用部分匹配：`page.frameLocator('iframe').first()`
- 如果页面有多个 iframe，找到正确的 iframe 是关键步骤（可通过 URL 路径、title 属性等区分）
- iframe 内弹出的对话框（Dialog/Modal）仍在 iframe 上下文中操作
- 操作完成后回到主页面时，注意 iframe 的隔离性——元素定位器不会跨文档

## 参考代码模式
```typescript
// 等待 iframe 加载并进入
const iframe = page.frameLocator('iframe').first();
await iframe.locator('body').waitFor({ state: 'visible' });

// 在 iframe 内操作
await iframe.getByRole('button', { name: '新增' }).click();
// ... 

// 回到主页面
await page.getByRole('button', { name: '返回' }).click();
```
