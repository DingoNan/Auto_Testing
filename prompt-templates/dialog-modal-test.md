# 弹窗/模态框测试模板

## 测试场景描述
{{description}}

## 目标页面
URL: {{url}}

## 操作步骤

### 1. 打开弹窗
1. 触发弹窗操作：{{triggerAction|点击「新增」按钮}}
2. 等待弹窗出现
3. 验证弹窗标题为「{{expectedTitle}}」
4. 验证弹窗内容区域正确加载

### 2. 弹窗内操作
{{#if modalForm}}
1. {{#each modalForm}}
   - {{this}}
   {{/each}}
{{/if}}
{{#if modalConfirm}}
1. 验证弹窗包含确认和取消按钮
2. 点击「确定」验证确认操作
3. 再次触发弹窗，点击「取消」验证关闭
{{/if}}

### 3. 弹窗关闭方式验证
- 点击右上角 X 关闭按钮 → 验证弹窗关闭
- 点击弹窗外部/遮罩层 → 验证是否关闭（{{#if closeOnClickModal}}允许点击遮罩关闭{{else}}不允许点击遮罩关闭{{/if}}）
- 按 ESC 键 → 验证是否关闭

### 4. Drawer 抽屉（可选）
{{#if isDrawer}}
1. 验证 Drawer 从{{drawerDirection|右侧}}滑入
2. 验证 Drawer 标题和内容加载
3. 关闭 Drawer
4. 验证页面滚动位置未改变（Drawer 不锁页面滚动）
{{/if}}

## 预期结果
- {{expectedResult}}
{{#if assertions}}
{{#each assertions}}
- {{this}}
{{/each}}
{{/if}}

## 特殊注意事项
- CAIC 系统常见的弹窗类型：Modal（模态框）、Drawer（抽屉）、Popover（气泡卡片）、Tooltip（提示）
- 弹窗打开后需要等待动画完成（过渡动画通常 200-500ms）
- 弹窗内的元素定位器需以弹窗为作用域（如果是在 iframe 外触发的弹窗，直接在 page 上定位）
- 连续弹窗（第一层关闭后弹出第二层）需要注意定位器作用域变化
- 确认框（ElMessageBox.confirm）与普通 Modal 不同，定位器可能为 `.el-message-box`

## 参考代码模式
```typescript
// 等待弹窗出现
const dialog = page.getByRole('dialog');
await dialog.waitFor({ state: 'visible' });

// 弹窗内操作
await dialog.getByRole('button', { name: '确定' }).click();

// 等待弹窗消失
await dialog.waitFor({ state: 'hidden' });
```
