---
name: archify
description: 当需要将代码库结构、系统架构、工作流、调用时序、数据流水线或状态生命周期转化为清晰、可验证、可交互的独立 HTML 架构图时激活本技能。采用 Typed JSON IR → 校验 → 确定性编译的流水线，避免手写 SVG 或 Mermaid 排版错乱。
---

# Archify — 可验证交互式架构图编译技能

本技能受开源项目 [`tt-a1i/archify`](https://github.com/tt-a1i/archify) 启发，采用 **「代码/需求调研 → Typed JSON IR → 结构校验 → 确定性 HTML/SVG 编译」** 流水线，生成零外部依赖的单文件交互式架构图。

## 何时使用

- 用户要求绘制系统架构图、模块依赖图、部署拓扑、请求调用链、数据流水线或状态机图；
- 需要基于真实代码库生成带有文件引用（`source`）的可信架构可视化，而非凭空臆造。

## 执行步骤

### 第 1 步：调研真实系统
先阅读目标代码库的关键入口、模块划分与数据流，确保每个节点和连线都有真实代码依据。

### 第 2 步：编写 Typed JSON IR
选择合适的 `type`（`architecture` | `workflow` | `sequence` | `dataflow` | `lifecycle`），将架构写成 JSON 文件（例如 `diagram.ir.json`）：

```json
{
  "title": "AgentEnv 系统架构",
  "subtitle": "整合者 + 自包含能力模块",
  "type": "architecture",
  "groups": [
    { "id": "client", "label": "Client 桌面与 CLI", "tone": "blue" },
    { "id": "modules", "label": "能力模块 (modules/)", "tone": "purple" },
    { "id": "server", "label": "Server 服务端", "tone": "emerald" }
  ],
  "nodes": [
    {
      "id": "electron",
      "label": "Electron App",
      "sublabel": "React + Antd + IPC",
      "group": "client",
      "layer": 0,
      "source": "src/main/index.ts"
    },
    {
      "id": "workbench",
      "label": "workbench",
      "sublabel": "工作区 / Skills",
      "group": "modules",
      "layer": 1,
      "source": "modules/workbench/src/index.ts"
    },
    {
      "id": "airelay",
      "label": "airelay server",
      "sublabel": "HTTP /v1/* + Socket.io + PG",
      "group": "server",
      "layer": 2,
      "source": "modules/airelay/src/server/app.ts"
    }
  ],
  "edges": [
    { "from": "electron", "to": "workbench", "label": "IPC / file:包" },
    { "from": "electron", "to": "airelay", "label": "Socket.io / HTTP" }
  ]
}
```

#### IR 约束
- `nodes[].id` 必须唯一；
- `nodes[].layer` 为非负整数（`0, 1, 2...`），表示自左向右（或自顶向下）的逻辑层级；
- `edges[].from` 与 `edges[].to` 必须指向已声明的 `nodes[].id`；
- `nodes[].group` 若填写，必须指向已声明的 `groups[].id`；
- 推荐为每个节点填写 `source`（源文件路径与行号），便于点击溯源。

### 第 3 步：校验并编译为独立 HTML
运行本技能自带的零依赖编译器：

```bash
node <skill-dir>/scripts/render.mjs diagram.ir.json architecture.html
```

编译器会先校验 JSON IR（发现重复 ID、悬空引用、非法字段时直接报错退出），校验通过后输出单文件交互式 HTML，内置：
- **暗色 / 亮色主题切换**
- **平移与缩放**（滚轮缩放 + 拖拽画布 + 一键重置）
- **节点实时搜索**（快捷键 `/`）
- **上下游链路高亮**（悬停或点击节点高亮关联边与上下游节点，并显示 `source` 代码溯源）
- **一键导出 SVG / PNG**

### 第 4 步：交付
向用户提供生成的 `.html` 文件路径，并简述图中核心层级与关键链路。
