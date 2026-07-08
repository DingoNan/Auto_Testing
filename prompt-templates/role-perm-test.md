# 角色权限测试模板

## 测试场景描述
{{description}}

## 目标页面
URL: {{url}}

## 操作步骤

### 1. 角色 A 权限验证
1. 使用角色 A（{{roleA|管理员}}）登录系统
2. 验证以下菜单/功能可访问：
{{#if roleAMenus}}
{{#each roleAMenus}}
   - ✅ 「{{this}}」可见且可操作
{{/each}}
{{/if}}
3. 验证以下菜单/功能不可见：
{{#if roleAHiddenMenus}}
{{#each roleAHiddenMenus}}
   - ❌ 「{{this}}」不应出现在菜单中
{{/each}}
{{/if}}

### 2. 角色 B 权限验证
1. 注销当前用户
2. 使用角色 B（{{roleB|操作员}}）登录系统
3. 验证以下菜单/功能可访问：
{{#if roleBMenus}}
{{#each roleBMenus}}
   - ✅ 「{{this}}」可见且可操作
{{/each}}
{{/if}}
4. 验证以下菜单/功能不可见：
{{#if roleBHiddenMenus}}
{{#each roleBHiddenMenus}}
   - ❌ 「{{this}}」不应出现在菜单中
{{/each}}
{{/if}}

### 3. 跨权限操作验证（安全测试）
{{#if testCrossPerm}}
- 角色 B 直接访问角色 A 特有页面的 URL，验证是否被重定向或返回 403
- 角色 B 通过 API 调用角色 A 的接口，验证是否返回 403
{{/if}}

### 4. 页面按钮级权限（可选）
{{#if testButtonPerm}}
- 验证不同角色下，同一页面的操作按钮（新增/编辑/删除/审核）显隐状态不同
- 无权限按钮应 disabled 或隐藏
{{/if}}

## 预期结果
- {{expectedResult}}
{{#if assertions}}
{{#each assertions}}
- {{this}}
{{/each}}
{{/if}}

## 特殊注意事项
- CAIC 系统权限模型为 RBAC（基于角色的访问控制），权限维度包括：菜单权限、操作权限、数据权限
- 数据权限验证（不同角色看到的同一列表数据范围不同）需要进一步用例细化
- 权限变更可能需要重新登录或刷新 Token 才能生效
- 切换角色测试时注意清除浏览器缓存/Storage，避免认证状态残留

## 测试数据要求
- 至少准备 2 个不同角色的测试账号
- 明确每个角色的菜单权限矩阵和按钮权限矩阵
