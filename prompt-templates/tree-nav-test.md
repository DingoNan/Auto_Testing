# 树形菜单导航测试模板

## 测试场景描述
{{description}}

## 目标页面
URL: {{url}}

## 操作步骤
1. 定位左侧/顶部菜单栏（通常是树形结构）
2. 展开父菜单节点「{{parentMenu}}」{{#if parentMenu2}} → 展开子节点「{{parentMenu2}}」{{/if}}
3. 点击目标菜单项「{{targetMenu}}」
4. 等待右侧内容区域加载完成
{{#if expectBreadcrumb}}
5. 验证面包屑导航显示：{{expectBreadcrumb}}
{{/if}}
{{#if expectTitle}}
6. 验证页面标题为：{{expectTitle}}
{{/if}}

{{#if subOperations}}
## 子操作验证
{{#each subOperations}}
- {{this}}
{{/each}}
{{/if}}

## 预期结果
- {{expectedResult}}
{{#if assertions}}
{{#each assertions}}
- {{this}}
{{/each}}
{{/if}}

## 特殊注意事项
- CAIC 系统菜单通常以 iframe 加载内容页，点击菜单后需要处理 iframe 切换（参见 iframe 测试模板）
- 树形菜单可能有多级嵌套（超过 3 层），测试时注意逐层展开
- 菜单项高亮状态可能通过 CSS class 控制（如 `.menu-active`），可作为断言依据
- 部分菜单可能根据角色权限隐藏，无权限时不应出现

## 测试数据要求
- 菜单名称需精确匹配页面实际显示文本
- 多级菜单路径需完整（如：系统管理 → 用户管理 → 角色管理）
