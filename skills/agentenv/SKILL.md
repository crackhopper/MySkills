---
name: agentenv
description: 当需要操作 AgentEnv 桌面端或 CLI 能力（工作空间与 junction 目录管理、AI Relay 密钥与模型中继、Netstack WireGuard/xray/mihomo 代理隧道、Workbench Skill 安装与发布）时激活本技能。
---

# AgentEnv 操作技能

AgentEnv 是面向 AI Agent 的本地工作环境管理平台，由 4 个自包含模块组成，所有核心能力均通过 CLI 与桌面端统一接口暴露。

## 1. 工作空间与安全红线（Workbench）

- 每个 AgentEnv 工作空间位于 `<workspaceRoot>/<name>/`（Windows 默认 `D:\AgentWorkspaces`），内部通过 **NTFS junction 链接**聚合多个项目目录，并自动生成：
  - `AGENTS.md`：工作空间用途与成员目录清单；
  - `context/README.md`：同源空间概览。
- **操作原则**：
  - 优先阅读工作空间根目录的 `AGENTS.md` 快速定位各子项目路径与职责；
  - 对 junction 链接的读写直接作用于源目录；
  - **严禁直接 `rm -rf` 整个工作空间目录**，应使用 AgentEnv 提供的安全删除（仅清理 junction 链接与生成物，绝不触碰源目录）。

## 2. Skill 管理（`workbench` CLI）

```bash
# 查看本地已安装 Skill
workbench skill list --json

# 搜索 / 下载安装 / 更新 / 卸载
workbench skill search <keyword> --json
workbench skill install <name>[@version] --json
workbench skill update [name] --json
workbench skill remove <name>[@version] --json

# 打包并发布本地 Skill 目录（需含 SKILL.md 与 manifest.json）
workbench skill publish <dir> [--private] --json
```

在桌面端 **Skills** 页中，默认直接对接 Git 仓库 `git@github.com:crackhopper/MySkills.git`（分支 `main`），支持一键同步下载以及「直推 `main` / 切出 `skill/<name>` 提 PR」上传。

## 3. AI Relay 中继与模型调用（`airelay` CLI & Data Plane）

```bash
# 登录与身份检查（凭据落 %LOCALAPPDATA%\airelay）
airelay login --url <serverUrl>
airelay whoami --json

# API Key 管理
airelay key list --json
airelay key create --name <label> --json
airelay key revoke <id> --json

# 管理员：上游 Relay / 限额 / 用量统计
airelay relay list --json
airelay quota list --json
airelay usage summary --group-by model --json
```

数据面端点（Bearer API Key 免登录）：
- `GET /v1/models`、`GET /v1/model-manifests`
- `POST /v1/chat/completions`（支持 SSE 流式透传）
- `POST /v1/responses`（Responses ⇄ Chat 自动翻译）

## 4. 组网与本地代理（`netstack` CLI & Daemon）

支持三种接入模式：`xray-wireguard`、`wireguard-direct`、`mihomo`（本地 `mixed-port` HTTP/SOCKS5 代理 + 多协议出站 + `dialer-proxy` 链式分流）。

```bash
# 查看隧道与本地代理出口状态（daemon 不在时自动拉起）
netstack status --json

# 一键导入 JSON 配置并接入
netstack up <config.json> --json

# 分阶段纯测量探测（transport → relay，不改变隧道状态）
netstack probe --json

# 显式连断与兜底清理（硬规则：永不自动重建，重试须显式触发）
netstack connect --json
netstack disconnect --json
netstack cleanup --json
```

当 `status --json` 返回 `proxy.mixedPort` 时，可通过 `http://127.0.0.1:<mixedPort>` 或 `socks5://127.0.0.1:<mixedPort>` 访问本地 mihomo 代理出口。
