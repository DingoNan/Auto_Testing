# 报表导出测试模板

## 测试场景描述
{{description}}

## 目标页面
URL: {{url}}

## 操作步骤

### 1. 设置查询条件
1. 在查询面板中设置报表筛选条件：
{{#if reportFilters}}
{{#each reportFilters}}
   - {{label}}: `{{value}}`
{{/each}}
{{/if}}
2. 点击「查询」/「生成报表」
3. 等待报表数据加载和渲染完成

### 2. 导出操作
1. 点击「导出」/「导出 Excel」/「导出 PDF」按钮
{{#if hasExportType}}
   - 导出类型：{{exportType|Excel}}
{{/if}}
2. {{#if hasProgressBar}}等待导出进度{{/if}}
3. 使用下载模式获取文件：
   ```typescript
   const [download] = await Promise.all([
     page.waitForEvent('download'),
     page.getByRole('button', { name: '导出' }).click(),
   ]);
   ```
4. 验证下载文件存在且扩展名正确

### 3. 打印预览（可选）
{{#if hasPrintPreview}}
1. 点击「打印预览」按钮
2. 验证打开打印预览页面
3. 验证打印预览内容与报表内容一致
{{/if}}

### 4. 报表数据核对（可选）
{{#if needVerifyData}}
1. 导出文件保存到本地
2. 读取 Excel 文件内容（使用 xlsx 库或 CSV 解析）
3. 核对导出的数据是否与页面显示一致
4. 核对列数量、行数量、合计行是否正确
{{/if}}

## 预期结果
- {{expectedResult}}
{{#if assertions}}
{{#each assertions}}
- {{this}}
{{/each}}
{{/if}}

## 特殊注意事项
- CAIC 报表导出通常是异步任务（后台生成 → 下载），可能需要轮询导出状态
- 大数据量报表导出可能耗时较长，需设置合理超时时间（60s+）
- 导出文件名通常包含动态时间戳（如：支出明细表_20260101.xlsx）
- 某些报表导出需要先设置「导出所有列」或「导出当前页」选项
- 导出格式选择弹窗可能使用下拉菜单或 Radio 组

## 测试数据要求
- 确保有足够测试数据生成报表（至少能生成 1 页以上的数据）
- 准备跨月份/跨年度数据以验证时间范围查询
