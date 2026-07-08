# EasyUI框架适配器

<cite>
**本文档引用的文件**
- [easyui-locator.js](file://src/recorder/easyui-locator.js)
- [recorder-adapters.js](file://src/recorder/recorder-adapters.js)
- [smart-recorder-inject.js](file://src/recorder/smart-recorder-inject.js)
- [index.js](file://src/recorder/index.js)
- [locator-picker.js](file://src/utils/locator-picker.js)
- [UC-XT-12-02-内设机构管理-增删改查.spec.ts](file://tests/UC-XT-12-02-内设机构管理-增删改查.spec.ts)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能考虑](#性能考虑)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)
10. [附录](#附录)

## 简介
本文件面向EasyUI框架适配器，系统性阐述EasyUILocator的实现原理与使用方法，覆盖：
- 复杂组件定位策略（textbox、tree、datagrid、tabs、dialog、combobox、layout）
- 动态元素与iframe场景的处理
- EasyUI特有的DOM结构特征与识别方法
- 组件分类识别规则与最佳实践
- 实际适配案例与常见问题解决方案

## 项目结构
EasyUI适配器位于录制子系统中，与SmartRecorder、框架检测、路由增强等模块协同工作，形成“检测-诊断-生成-优化”的闭环。

```mermaid
graph TB
subgraph "录制子系统"
A["index.js<br/>录制入口与框架检测"]
B["smart-recorder-inject.js<br/>浏览器端注入脚本"]
C["easyui-locator.js<br/>EasyUI定位器与iframe处理"]
D["recorder-adapters.js<br/>框架适配与诊断"]
end
subgraph "工具与测试"
E["locator-picker.js<br/>定位器智能选取"]
F["tests/*.spec.ts<br/>示例测试用例"]
end
A --> D
A --> C
A --> B
B --> C
D --> C
E --> A
F --> A
```

图表来源
- [index.js:174-307](file://src/recorder/index.js#L174-L307)
- [smart-recorder-inject.js:12-20](file://src/recorder/smart-recorder-inject.js#L12-L20)
- [easyui-locator.js:42-89](file://src/recorder/easyui-locator.js#L42-L89)
- [recorder-adapters.js:216-228](file://src/recorder/recorder-adapters.js#L216-L228)

章节来源
- [index.js:174-307](file://src/recorder/index.js#L174-L307)
- [easyui-locator.js:1-416](file://src/recorder/easyui-locator.js#L1-L416)
- [recorder-adapters.js:1-520](file://src/recorder/recorder-adapters.js#L1-L520)

## 核心组件
- EasyUI页面检测与诊断：基于URL模式与DOM特征识别EasyUI页面及iframe中的EasyUI内容。
- EasyUI组件定位策略：为textbox、tree、datagrid、tabs、dialog、combobox、layout等组件提供稳定的定位方案。
- 智能注入脚本：在浏览器端拦截用户操作，生成符合EasyUI特性的定位器代码。
- 录制入口与框架检测：在录制过程中自动识别框架类型，启用相应适配策略。

章节来源
- [easyui-locator.js:23-45](file://src/recorder/easyui-locator.js#L23-L45)
- [easyui-locator.js:99-300](file://src/recorder/easyui-locator.js#L99-L300)
- [smart-recorder-inject.js:12-20](file://src/recorder/smart-recorder-inject.js#L12-L20)
- [index.js:206-278](file://src/recorder/index.js#L206-L278)

## 架构总览
EasyUI适配器的核心流程如下：
- 页面加载后，录制器进行框架检测，识别是否为EasyUI页面或存在EasyUI iframe。
- 若检测到EasyUI，调用EasyUI定位器模块生成组件定位策略，并在浏览器端注入脚本以生成更优定位器。
- 录制结束后，对生成脚本进行后处理，增强稳定性与可维护性。

```mermaid
sequenceDiagram
participant U as "用户"
participant R as "录制器(index.js)"
participant P as "页面(Page)"
participant E as "EasyUI定位器(easyui-locator.js)"
participant S as "注入脚本(smart-recorder-inject.js)"
U->>R : 开始录制
R->>P : 加载目标页面
R->>E : 检测URL与iframe中的EasyUI
E-->>R : 返回检测结果
R->>S : 注入浏览器端脚本
S-->>R : 回传操作与定位器
R-->>U : 生成并优化测试脚本
```

图表来源
- [index.js:206-278](file://src/recorder/index.js#L206-L278)
- [easyui-locator.js:42-89](file://src/recorder/easyui-locator.js#L42-L89)
- [smart-recorder-inject.js:12-20](file://src/recorder/smart-recorder-inject.js#L12-L20)

## 详细组件分析

### EasyUI页面检测与诊断
- URL模式检测：通过预定义的正则表达式匹配JSP/EasyUI相关URL，快速识别页面类型。
- iframe检测：在frameLocator上下文中评估是否存在EasyUI类名或关键DOM节点，判断iframe是否承载EasyUI页面。
- 组件诊断：在EasyUI页面中枚举常见组件（datagrid、tree、tabs、dialog、layout、combobox、textbox），为后续定位策略提供依据。

```mermaid
flowchart TD
Start(["开始"]) --> CheckURL["检查URL是否匹配EasyUI模式"]
CheckURL --> IsEasyUI{"是EasyUI页面？"}
IsEasyUI --> |否| ScanFrames["扫描页面中的iframe"]
IsEasyUI --> |是| DetectComponents["检测EasyUI组件"]
ScanFrames --> HasEasyUI{"发现EasyUI iframe？"}
HasEasyUI --> |是| DetectComponents
HasEasyUI --> |否| End(["结束"])
DetectComponents --> End
```

图表来源
- [easyui-locator.js:23-45](file://src/recorder/easyui-locator.js#L23-L45)
- [easyui-locator.js:52-89](file://src/recorder/easyui-locator.js#L52-L89)
- [easyui-locator.js:311-347](file://src/recorder/easyui-locator.js#L311-L347)

章节来源
- [easyui-locator.js:23-45](file://src/recorder/easyui-locator.js#L23-L45)
- [easyui-locator.js:52-89](file://src/recorder/easyui-locator.js#L52-L89)
- [easyui-locator.js:311-347](file://src/recorder/easyui-locator.js#L311-L347)

### EasyUI组件定位策略
- textbox：优先使用name属性或combo-name；若不可用，回退到最近的label行定位；最终回退到首个.textbox-text。
- tree：基于tree-title文本定位到li:has-text(...) > div.tree-node。
- datagrid：基于首列field单元格文本过滤行，结合getByRole('row')提升稳定性。
- tabs：基于标签页标题文本定位到getByRole('tab')。
- dialog：基于面板标题与按钮文本组合定位，优先使用标题+按钮name。
- combobox：基于combo-arrow与前序label定位，或回退到combo-arrow。
- layout：基于region属性定位布局区域div。

```mermaid
classDiagram
class EasyUI_STRATEGIES {
+detect(el)
+generate(el)
}
class textbox {
+detect(el)
+generate(el)
}
class tree {
+detect(el)
+generate(el)
}
class datagrid {
+detect(el)
+generate(el)
}
class tabs {
+detect(el)
+generate(el)
}
class dialog {
+detect(el)
+generate(el)
}
class combobox {
+detect(el)
+generate(el)
}
class layout {
+detect(el)
+generate(el)
}
EasyUI_STRATEGIES <|-- textbox
EasyUI_STRATEGIES <|-- tree
EasyUI_STRATEGIES <|-- datagrid
EasyUI_STRATEGIES <|-- tabs
EasyUI_STRATEGIES <|-- dialog
EasyUI_STRATEGIES <|-- combobox
EasyUI_STRATEGIES <|-- layout
```

图表来源
- [easyui-locator.js:99-300](file://src/recorder/easyui-locator.js#L99-L300)

章节来源
- [easyui-locator.js:99-300](file://src/recorder/easyui-locator.js#L99-L300)

### 浏览器端注入脚本与定位器生成
- 框架检测：在浏览器端检测是否存在.panel[class*="easyui-"]、.easyui-datagrid等特征，决定采用EasyUI策略。
- 选择器生成：针对combo-arrow、textbox-text、tree-title、combobox-item、datagrid-row等元素生成对应定位器代码，策略包含代码片段与策略名。
- 特殊处理：对combo-arrow点击后等待下拉面板显示，确保后续选项点击的稳定性。

```mermaid
sequenceDiagram
participant B as "浏览器端"
participant S as "注入脚本"
participant L as "定位器策略"
B->>S : 用户点击元素
S->>S : detectUIFramework()
S->>L : tryEasyUI(el)
L-->>S : 返回 {code, strategy}
S-->>B : __recordAction(type, payload)
```

图表来源
- [smart-recorder-inject.js:12-20](file://src/recorder/smart-recorder-inject.js#L12-L20)
- [smart-recorder-inject.js:61-136](file://src/recorder/smart-recorder-inject.js#L61-L136)

章节来源
- [smart-recorder-inject.js:12-20](file://src/recorder/smart-recorder-inject.js#L12-L20)
- [smart-recorder-inject.js:61-136](file://src/recorder/smart-recorder-inject.js#L61-L136)
- [smart-recorder-inject.js:427-441](file://src/recorder/smart-recorder-inject.js#L427-L441)

### 录制入口与框架检测集成
- 录制开始后，自动检测登录页与EasyUI iframe，输出诊断信息。
- 若检测到EasyUI，启用EasyUI定位器策略；同时可结合框架检测模块输出gap-antd等其他框架的诊断信息。
- 录制结束后，对脚本进行后处理，增强稳定性与可维护性。

```mermaid
flowchart TD
Start(["录制开始"]) --> LoadPage["加载页面"]
LoadPage --> DetectLogin["检测登录页"]
DetectLogin --> DetectEasyUI["检测EasyUI iframe"]
DetectEasyUI --> OutputDiag["输出诊断信息"]
OutputDiag --> Record["开始录制"]
Record --> Stop["停止录制"]
Stop --> PostProcess["脚本后处理"]
PostProcess --> End(["完成"])
```

图表来源
- [index.js:206-278](file://src/recorder/index.js#L206-L278)
- [index.js:296-307](file://src/recorder/index.js#L296-L307)

章节来源
- [index.js:206-278](file://src/recorder/index.js#L206-L278)
- [index.js:296-307](file://src/recorder/index.js#L296-L307)

## 依赖关系分析
- 依赖链路
  - index.js依赖recorder-adapters.js与easyui-locator.js进行框架检测与EasyUI诊断。
  - smart-recorder-inject.js在浏览器端与Node侧通信，生成定位器并回传至录制器。
  - locator-picker.js提供定位器验证与元素库管理，辅助定位器质量保障。

```mermaid
graph LR
IDX["index.js"] --> ADP["recorder-adapters.js"]
IDX --> EUI["easyui-locator.js"]
EUI --> SRI["smart-recorder-inject.js"]
IDX --> LPK["locator-picker.js"]
```

图表来源
- [index.js:174-307](file://src/recorder/index.js#L174-L307)
- [easyui-locator.js:400-415](file://src/recorder/easyui-locator.js#L400-L415)
- [recorder-adapters.js:491-520](file://src/recorder/recorder-adapters.js#L491-L520)

章节来源
- [index.js:174-307](file://src/recorder/index.js#L174-L307)
- [easyui-locator.js:400-415](file://src/recorder/easyui-locator.js#L400-L415)
- [recorder-adapters.js:491-520](file://src/recorder/recorder-adapters.js#L491-L520)

## 性能考虑
- DOM查询与评估：URL检测与iframe检测均通过正则与querySelector组合，避免昂贵的全页面扫描。
- 定位器生成：优先使用稳定属性（name、title、role、hasText）与局部DOM上下文，减少全局搜索成本。
- 录制后处理：通过waitForURL、去噪与AI优化，减少脚本冗余，提升回放稳定性与速度。

## 故障排查指南
- EasyUI页面未被识别
  - 检查URL是否匹配预定义模式，必要时扩展EASYUI_URL_PATTERNS。
  - 确认iframe中是否存在.easyui-datagrid、.panel[class*="easyui-"]等关键DOM节点。
- textbox定位不稳定
  - 优先使用name或combo-name；若无name，回退到label行定位；最后使用首个.textbox-text并配合.first()。
- tree定位失败
  - 确保tree-title文本唯一且稳定；若无tree-title，可定位到父级div.tree-node。
- datagrid行定位不准确
  - 使用首列field单元格文本过滤行；若首列为空，考虑使用其他稳定列或结合getByRole('row')。
- dialog按钮定位困难
  - 优先使用面板标题+按钮name组合；若按钮文本过长，可缩短或使用更明确的name。
- combobox下拉选项点击
  - 先点击combo-arrow触发下拉，等待下拉面板显示后再点击选项；注入脚本已内置延时与面板检测逻辑。
- iframe中元素定位
  - 使用frameLocator包裹定位器；若iframe内容动态加载，增加等待与重试逻辑。

章节来源
- [easyui-locator.js:99-300](file://src/recorder/easyui-locator.js#L99-L300)
- [smart-recorder-inject.js:427-441](file://src/recorder/smart-recorder-inject.js#L427-L441)
- [index.js:206-278](file://src/recorder/index.js#L206-L278)

## 结论
EasyUI适配器通过“URL模式+DOM特征”的双重检测机制，结合组件级定位策略与浏览器端注入脚本，实现了对JSP/EasyUI遗留页面的稳定定位与录制。配合录制器的后处理与定位器验证工具，能够显著提升脚本质量与可维护性。

## 附录

### EasyUI组件DOM特征与识别要点
- panel类名：.panel[class*="easyui-"]用于识别panel容器。
- datagrid：table.easyui-datagrid > tr.datagrid-row，首列td[field]用于行定位。
- tree：ul.easyui-tree > li > div.tree-node > span.tree-title。
- tabs：div.easyui-tabs > div.tabs-header > div.tabs-wrap > ul > li[class*="tabs"]。
- dialog/window：div.easyui-dialog / div.easyui-window，按钮通常位于footer区域。
- combobox：.combo-arrow + .combo-panel，下拉面板显示后才可点击选项。
- layout：div.easyui-layout > div[region]，通过region属性定位布局区域。

章节来源
- [easyui-locator.js:135-159](file://src/recorder/easyui-locator.js#L135-L159)
- [easyui-locator.js:163-189](file://src/recorder/easyui-locator.js#L163-L189)
- [easyui-locator.js:191-214](file://src/recorder/easyui-locator.js#L191-L214)
- [easyui-locator.js:217-247](file://src/recorder/easyui-locator.js#L217-L247)
- [easyui-locator.js:249-276](file://src/recorder/easyui-locator.js#L249-L276)
- [easyui-locator.js:278-299](file://src/recorder/easyui-locator.js#L278-L299)

### 实际适配案例
- 测试用例中展示了iframe场景下的操作：通过frameLocator定位iframe内的元素，随后在iframe上下文中进行点击、输入与滚动等操作。
- 该用例体现了EasyUI iframe录制的关键点：定位iframe、等待动画完成、在iframe内使用稳定定位器。

章节来源
- [UC-XT-12-02-内设机构管理-增删改查.spec.ts:46-97](file://tests/UC-XT-12-02-内设机构管理-增删改查.spec.ts#L46-L97)