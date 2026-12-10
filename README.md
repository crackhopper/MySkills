# MySkills

AgentEnv 桌面端与 AI Coding Agent（Claude Code / Cursor / Antigravity / Codex）共用的 Skill 仓库。

## 目录结构与 Skill 格式规范

所有 Skill 统一存放在 `skills/<skill-name>/` 下：

```text
MySkills/
├── README.md
└── skills/
    ├── agentenv/
    │   ├── SKILL.md           # 必需：YAML frontmatter (name, description) + 指令正文
    │   └── manifest.json      # 推荐：结构化清单（name / version / description / tags）
    └── archify/
        ├── SKILL.md
        ├── manifest.json
        └── scripts/
            └── render.mjs     # JSON IR → 交互式独立 HTML 架构图编译器
```

### `SKILL.md` 规范
必须包含 YAML frontmatter：

```markdown
---
name: my-skill
description: 简明描述该 skill 的适用场景与核心能力。
---
```

### `manifest.json` 规范
```json
{
  "name": "my-skill",
  "version": "1.0.0",
  "description": "简明描述",
  "author": "crackhopper",
  "tags": ["tag1", "tag2"]
}
```
- `name`：仅允许小写字母、数字、`-`、`_`，且须与目录名一致。
- `version`：遵循 SemVer（如 `1.0.0`）。
- 兼容降级：若外部导入的 Skill 仅有 `SKILL.md` 而无 `manifest.json`，AgentEnv 会自动从 frontmatter 解析元数据并在上传时补齐 `manifest.json`。

## Git 分支与提交规范

- **`main`**：稳定主分支，AgentEnv App 默认从此分支拉取并安装 Skill。
- **`skill/<name>`**：提审分支。多人协作或开启分支保护时，AgentEnv App 选择「切出 `skill/<name>` 提 PR」上传，审核后合并至 `main`。
- Commit 格式：`feat(skill): publish <name>@<version>`。

## 在 AgentEnv 中使用

1. 打开 **AgentEnv → Skills** 页，默认来源仓库已指向 `git@github.com:crackhopper/MySkills.git`（分支 `main`）。
2. 点击 **同步列表** 浏览全部可用 Skill，点击 **下载安装** 即可落盘至本地 `<dataDir>/skills/<name>/<version>/`。
3. 点击 **校验并上传** 可将本地 Skill 目录直接推送到 `main` 或 `skill/<name>` 分支。
