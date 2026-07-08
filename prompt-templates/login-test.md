# 登录/登出测试模板

## 测试场景描述
{{description}}

{{#if authType}}
## 认证类型
{{authType}}
{{/if}}

## 操作步骤
1. 导航到登录页面：`{{loginUrl}}`
2. {{#if hasUsername}}在「用户名/账号」输入框输入 `{{username}}`{{/if}}
3. {{#if hasPassword}}在「密码」输入框输入 `{{password}}`{{/if}}
4. {{#if hasCaptcha}}在「验证码」输入框输入 `{{captcha}}`{{/if}}
5. 点击「登录」按钮
6. 等待页面跳转或 Dashboard 加载完成
{{#if expectRole}}
7. 验证登录后右上角显示为「{{expectRole}}」角色/用户
{{/if}}

{{#if logoutTest}}
## 登出操作（可选）
1. 点击右上角用户头像/用户名
2. 点击「退出登录」/「注销」
3. 确认退出弹窗（如果有）
4. 验证回到登录页面
{{/if}}

## 预期结果
- {{expectedResult}}
{{#if assertions}}
{{#each assertions}}
- {{this}}
{{/each}}
{{/if}}

## 特殊注意事项
- CAIC 系统登录可能存在多个标签页/系统切换（预算、支付、核算等），注意区分
- 如果页面有「记住我」勾选框，测试时可根据需要勾选或取消
- 登录成功后的跳转路径可能因角色不同而异（管理员跳转到工作台、操作员跳转到业务首页）
- 多次登录失败可能导致账号锁定，测试时注意控制失败次数

## 测试数据要求
{{#if testData}}
| 字段 | 值 |
|------|-----|
{{#each testData}}
| {{field}} | {{value}} |
{{/each}}
{{else}}
- 测试账号需在测试执行前准备就绪
- 密码类敏感数据建议使用环境变量注入（process.env）
{{/if}}
