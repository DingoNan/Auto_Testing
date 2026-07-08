# UC-LOGIN-01 系统登录

## 基本信息

| 项目 | 值 |
|------|------|
| UC编号 | UC-LOGIN-01 |
| 模块 | 公共 — 系统登录 |
| 被测系统 | http://172.16.21.242:8080/caic/#/caic-web/login |
| 测试环境 | admin / 1 |
| 优先级 | **P0**（阻塞所有业务模块） |
| 前置条件 | 1. 系统已部署，登录页可正常访问 2. 测试账号 admin 已在系统中存在且状态正常 3. 浏览器版本支持 Chrome 最新稳定版 |
| 关联UC | 所有模块的前置依赖 |

---

## 正向测试

### TC-LOGIN-01-01: 正确账号密码登录（UI）

> 对应脚本: `tests/replay-admin-*.spec.ts` 步骤1-6

- 操作步骤:
  1. 浏览器打开 `http://172.16.21.242:8080/caic/#/caic-web/login`
  2. 等待页面 `networkidle`
  3. 点击「账号」输入框 → 输入 `admin`
  4. 点击「密码」输入框 → 输入 `1`
  5. 点击「登录」按钮
  6. 等待导航到 `**/caic/#/caic-web`
- 预期结果:
  - 登录成功，页面跳转到工作台
  - 显示「工作台（管理）」和「工作台（非管理）」两个入口卡片
  - URL 变为 `**/caic/#/caic-web/**`
  - 右上角显示「系统管理员」
- Playwright 验证点:
  ```typescript
  await page.waitForURL('**/caic/#/caic-web', { timeout: 10000 });
  await expect(page.getByText('工作台（管理）')).toBeVisible();
  await expect(page.getByText('系统管理员')).toBeVisible();
  ```
- 实际结果: [待填写]
- 状态: [待执行]

### TC-LOGIN-01-02: 正确账号密码登录（API）

- 操作步骤:
  1. `POST http://172.16.21.242:8080/caic-server/auth/login`
  2. Body: `{"username": "admin", "password": "1"}`
- 预期结果:
  - HTTP 200 OK
  - 响应体包含 `$.data.token`（JWT Token，后续请求需携带）
  - 响应体包含 `$.data.userInfo.userId` 和 `$.data.userInfo.username`
  - 响应体包含 `$.code === 200` 或 `$.success === true`
- Playwright 验证点:
  ```typescript
  const resp = await page.request.post('/caic-server/auth/login', {
    data: { username: 'admin', password: '1' }
  });
  expect(resp.status()).toBe(200);
  const body = await resp.json();
  expect(body.data.token).toBeTruthy();
  expect(body.data.userInfo.username).toBe('admin');
  ```
- 实际结果: [待填写]
- 状态: [待执行]

### TC-LOGIN-01-03: 登录后 Token 可用性验证

- 操作步骤:
  1. 先通过 API 登录获取 Token
  2. 携带 `Authorization: Bearer {token}` 头，调用 `GET /caic-server/user/info` 或任意受保护接口
- 预期结果:
  - HTTP 200，正常返回数据
  - 未携带 Token 时返回 401
- 实际结果: [待填写]
- 状态: [待执行]

### TC-LOGIN-01-04: 登录后退出登录（UI）

> 对应脚本: `tests/replay-admin-*.spec.ts` 步骤16-17（退出登录部分）

- 操作步骤:
  1. 已登录状态下，点击右上角「系统管理员」
  2. 等待 300ms 让下拉菜单展开
  3. 在下拉菜单中点击「退出登录」
  4. 等待导航回到登录页
- 预期结果:
  - 页面跳转回 `**/caic/#/caic-web/login`
  - 再次访问工作台页面时需重新登录
- Playwright 验证点:
  ```typescript
  await page.getByText('系统管理员').first().click();
  await page.waitForTimeout(300);
  await page.locator('.ant-dropdown:visible').getByText('退出登录').first().click();
  await page.waitForURL('**/caic/#/caic-web/login', { timeout: 10000 });
  ```
- 实际结果: [待填写]
- 状态: [待执行]

---

## 异常测试

### TC-LOGIN-02-01: 错误密码登录（UI）

- 操作步骤:
  1. 打开登录页
  2. 输入正确账号 `admin`，错误的密码 `wrong_password`
  3. 点击「登录按钮」
- 预期结果:
  - 停留在登录页（URL 不变）
  - 页面显示错误提示（如 "用户名或密码错误" / "账号或密码不正确"）
  - 输入框内容保留（不会清空）
- 实际结果: [待填写]
- 状态: [待执行]

### TC-LOGIN-02-02: 空账号登录（UI）

- 操作步骤:
  1. 打开登录页
  2. 账号留空，输入任意密码
  3. 点击「登录」
- 预期结果:
  - 页面提示账号必填（前端校验）
  - 或后端返回 "账号不能为空"
  - 不会跳转
- 实际结果: [待填写]
- 状态: [待执行]

### TC-LOGIN-02-03: 空密码登录（UI）

- 操作步骤:
  1. 打开登录页
  2. 输入正确账号 `admin`，密码留空
  3. 点击「登录」
- 预期结果:
  - 页面提示密码必填（前端校验）
  - 或后端返回 "密码不能为空"
  - 不会跳转
- 实际结果: [待填写]
- 状态: [待执行]

### TC-LOGIN-02-04: 账号密码均为空（UI）

- 操作步骤:
  1. 打开登录页
  2. 不输入任何内容
  3. 点击「登录」
- 预期结果:
  - 页面提示必填校验（前端或后端）
  - 不会跳转
- 实际结果: [待填写]
- 状态: [待执行]

### TC-LOGIN-02-05: 不存在的账号登录（UI）

- 操作步骤:
  1. 打开登录页
  2. 输入不存在的账号（如 `nonexistent_user`），输入任意密码
  3. 点击「登录」
- 预期结果:
  - 停留在登录页
  - 提示 "账号不存在" 或 "用户名或密码错误"
- 实际结果: [待填写]
- 状态: [待执行]

### TC-LOGIN-02-06: 错误密码登录（API）

- 操作步骤:
  1. `POST /caic-server/auth/login`
  2. Body: `{"username": "admin", "password": "wrong_password"}`
- 预期结果:
  - HTTP 401（或 200 但 `$.code !== 200`）
  - 响应体中无有效 Token
  - 返回错误消息明确提示身份验证失败
- 实际结果: [待填写]
- 状态: [待执行]

### TC-LOGIN-02-07: Token 过期/无效访问受保护接口（API）

- 操作步骤:
  1. 使用一个已过期或伪造的 Token
  2. 携带该 Token 访问任意受保护接口
- 预期结果:
  - HTTP 401 Unauthorized
  - 返回 "Token 无效" 或 "请重新登录"
- 实际结果: [待填写]
- 状态: [待执行]

---

## 边界值测试

### TC-LOGIN-03-01: 账号最大长度

- 操作步骤:
  1. 输入 50 字符的账号名（接近系统用户名长度上限）
  2. 输入正确密码
  3. 点击登录
- 预期结果:
  - 若账号存在 → 正常登录
  - 若账号不存在 → 返回"账号不存在"/"密码错误"
  - 不应因长度导致 500 或前端崩溃
- 实际结果: [待填写]
- 状态: [待执行]

### TC-LOGIN-03-02: 密码最小/最大长度

- 操作步骤:
  1. 输入密码 `1`（当前环境最小密码长度）
  2. 输入 100 字符的密码（测试上限）
  3. 分别点击登录
- 预期结果:
  - 1 位密码 → 正常登录（如账号匹配）
  - 100 位密码 → 返回密码错误，不崩溃
- 实际结果: [待填写]
- 状态: [待执行]

### TC-LOGIN-03-03: 特殊字符在账号/密码中

- 操作步骤:
  1. 账号输入含特殊字符：`<script>alert(1)</script>`
  2. 密码输入含 SQL 注入字符：`' OR '1'='1`
  3. 分别登录
- 预期结果:
  - 页面不执行脚本（XSS 防护）
  - 后端返回 "账号不存在" / "密码错误"，无 SQL 注入生效
  - 系统不崩溃
- 实际结果: [待填写]
- 状态: [待执行]

---

## 用户体验测试

### TC-LOGIN-04-01: Tab 键切换输入框

- 操作步骤:
  1. 打开登录页
  2. 按 Tab 键
- 预期结果:
  - 焦点从「账号」→「密码」→「登录」按钮依次切换
  - 符合无障碍访问规范
- 实际结果: [待填写]
- 状态: [待执行]

### TC-LOGIN-04-02: Enter 键快捷登录

- 操作步骤:
  1. 打开登录页
  2. 输入正确账号和密码
  3. 焦点在密码框时按 Enter
- 预期结果:
  - 触发登录操作（等同于点击按钮）
  - 登录成功后正常跳转
- 实际结果: [待填写]
- 状态: [待执行]

### TC-LOGIN-04-03: 登录按钮 loading 状态

- 操作步骤:
  1. 输入正确账号密码
  2. 点击「登录」
- 预期结果:
  - 按钮变为 loading 状态（显示 loading 动画/不可重复点击）
  - 请求完成后恢复
  - 快速双击不会发送两次登录请求
- 实际结果: [待填写]
- 状态: [待执行]

---

## 测试数据

| 账号 | 密码 | 角色 | 说明 |
|------|------|------|------|
| `admin` | `1` | 超级管理员 | 正常测试账号 |
| `wrong_user` | `1` | — | 不存在账号（异常测试） |
| `admin` | `wrong_pwd` | — | 错误密码（异常测试） |
| `""` (空) | `1` | — | 空账号（边界测试） |
| `admin` | `""` (空) | — | 空密码（边界测试） |

---

*模块: 公共 — 系统登录 | UC-LOGIN-01 | 优先级: P0 | 更新: 2026-06-11*
