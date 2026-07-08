# 文件上传/下载测试模板

## 测试场景描述
{{description}}

## 目标页面
URL: {{url}}

## 操作步骤

### 1. 文件上传
1. 定位到上传组件（文件选择按钮/拖拽区域）
2. 准备测试文件：`{{testFilePath}}`（类型：{{fileType}}，大小：{{fileSize|1MB}}）
3. {{#if uploadMethod}}上传方式：{{uploadMethod}}{{/if}}
   - 使用 `page.locator('input[type="file"]').setInputFiles(path)` 上传
   {{#if hasDragDrop}}
   - 或拖拽上传：使用 page.dispatchEvent 或 fileChooser 事件
   {{/if}}
4. 等待上传进度完成
5. 验证上传成功提示
6. 验证文件列表中显示上传的文件

### 2. 文件下载
1. 定位到下载按钮/链接
2. 使用 `const [download] = await Promise.all([...])` 模式处理下载事件
3. 点击下载按钮
4. 等待下载完成
5. 验证文件已保存到指定目录
6. 验证文件名和文件扩展名正确

### 3. 文件删除（如有）
{{#if hasFileDelete}}
1. 点击文件列表中的删除按钮
2. 确认删除弹窗
3. 验证文件从列表中移除
{{/if}}

### 4. 批量导入（如有）
{{#if hasBatchImport}}
1. 点击「导入」/「批量导入」按钮
2. 选择模板文件下载（如有）
3. 准备符合模板格式的测试数据文件
4. 上传文件
5. 等待导入结果
6. 验证导入成功/失败记录
{{/if}}

## 预期结果
- {{expectedResult}}
{{#if assertions}}
{{#each assertions}}
- {{this}}
{{/each}}
{{/if}}

## 特殊注意事项
- Playwright 的 setInputFiles 只能操作 `<input type="file">` 元素
- 如果上传组件是自定义实现（非原生 file input），需要模拟点击触发系统文件选择器，处理 fileChooser 事件
- 下载文件需指定下载路径（browserContext 配置 downloadPath）
- CAIC 系统常见上传文件类型：Excel(.xlsx)、PDF、图片(.jpg/.png)、Word(.docx)
- 大文件上传可能有进度条，需等待上传完成（不一定是 100%，可能是上传中状态消失）

## 测试数据要求
- 不同格式的测试文件需提前准备
- 导入测试文件需符合系统模板格式
- 注意文件大小限制（通常限制 10MB/20MB 等）
