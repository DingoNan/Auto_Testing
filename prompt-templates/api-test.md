# API 接口测试模板

## 测试场景描述
{{description}}

## API 信息
- 方法: {{httpMethod|POST}}
- 路径: {{apiPath}}

## 操作步骤

### 1. 认证获取（如需要）
{{#if needAuth}}
1. 调用登录接口获取 Token
   ```typescript
   const loginRes = await page.request.post('{{authUrl}}', {
     data: { {{authData}} }
   });
   const token = (await loginRes.json()).{{tokenPath|token}};
   ```
2. 设置 Authorization Header
{{/if}}

### 2. 发起请求
```typescript
const response = await page.request.{{method|post}}('{{apiPath}}'{{#if hasHeaders}}, {
  {{#if headers}}
  headers: {
    {{#each headers}}
    '{{key}}': '{{value}}',
    {{/each}}
  },
  {{/if}}
  {{#if hasBody}}
  data: {
    {{#each bodyFields}}
    '{{key}}': '{{value}}',
    {{/each}}
  },
  {{/if}}
}{{/if}});
```

### 3. 响应验证
- 验证 HTTP 状态码为 {{expectStatus|200}}
- 验证响应结构包含字段：{{#each expectFields}}`{{this}}` {{/each}}
- 验证响应数据符合预期

### 4. 异常场景（可选）
{{#if testAbnormal}}
- 缺少必填参数 → 验证返回 400/422
- 无效 Token → 验证返回 401
- 无权限操作 → 验证返回 403
- 请求不存在的资源 → 验证返回 404
{{/if}}

## 预期结果
- {{expectedResult}}
{{#if assertions}}
{{#each assertions}}
- {{this}}
{{/each}}
{{/if}}

## 特殊注意事项
- CAIC 系统的 API 通常使用 JWT Token 认证，注意 Token 过期时间
- 部分接口需要额外的签名参数（timestamp、nonce、signature 等）
- 响应数据可能使用加密传输（如 base64 编码或 AES 加密），需要先解密再断言
- 分页接口注意 page/pageSize 参数和总记录数的响应字段

## 测试数据要求
- API 测试数据可硬编码在测试中，但敏感数据（密码、Token）需使用环境变量
- 涉及幂等性操作的测试注意清理测试数据
