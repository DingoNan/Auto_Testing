/**
 * LoginPage — 登录页 Page Object 类
 *
 * 封装 CAIC 系统登录页的所有元素定位和业务操作
 * 遵循 POM 模式，定位符优先级：getByRole > getByText > getByPlaceholder
 */
const { expect } = require('@playwright/test');

class LoginPage {
  constructor(page) {
    this.page = page;
  }

  // ============ 定位器属性 ============

  get usernameTextbox() {
    return this.page.getByRole('textbox', { name: '账号' });
  }

  get passwordTextbox() {
    return this.page.getByRole('textbox', { name: '密码' });
  }

  get loginButton() {
    return this.page.getByRole('button', { name: '账号密码登录' });
  }

  get aboutUsLink() {
    return this.page.getByText('关于我们');
  }

  get workbenchTitle() {
    return this.page.getByText('工作台（管理）');
  }

  get userAvatar() {
    return this.page.getByText('系统管理员');
  }

  // ============ 页面导航 ============

  async load() {
    await this.page.goto('http://172.16.21.242:8080/caic/#/caic-web/login');
    await expect(this.page).toHaveTitle('综合事务管理平台');
  }

  async waitForWorkbench(timeout = 15000) {
    await this.page.waitForURL('**/workbench', { timeout });
  }

  // ============ 业务操作方法 ============

  async enterUsername(username) {
    await this.usernameTextbox.fill(username);
  }

  async enterPassword(password) {
    await this.passwordTextbox.fill(password);
  }

  async clickLogin() {
    await this.loginButton.click();
  }

  async loginWithEnter(username, password) {
    await this.enterUsername(username);
    await this.enterPassword(password);
    await this.passwordTextbox.press('Enter');
  }

  async login(username, password) {
    await this.enterUsername(username);
    await this.enterPassword(password);
    await this.clickLogin();
  }

  async logout() {
    await this.userAvatar.first().click();
    await this.page.waitForTimeout(300);
    await this.page.locator('.ant-dropdown:visible').getByText('退出登录').first().click();
    await this.page.waitForURL('**/login', { timeout: 10000 });
  }

  async navigateToAboutUs() {
    await this.aboutUsLink.click();
  }

  // ============ 状态验证 ============

  async isLoggedIn() {
    try {
      await this.page.waitForURL('**/workbench', { timeout: 5000 });
      return true;
    } catch {
      return false;
    }
  }
}

module.exports = LoginPage;
