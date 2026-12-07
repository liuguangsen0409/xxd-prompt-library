---
name: collecting-xxd-panel
description: Use when 用户要求收录新的 xxd-panel 仓库（如 xxd-panel-002、xxd-panel-003）、抓取 xxd-panel 原仓库、新增 Prompt 文章，或问「下一篇提示词文章怎么加」时使用；也响应 collecting-xxd-prompt 的称呼，自动完成详情页 WebP 图床与首页本地缩略图收录
---

# 收录 xxd-panel 文章

## Overview

把 GitHub 上 `nevertoday/xxd-panel-XX` 系列仓库收录为本站 Prompt 文章。核心原则：**原始提示词逐字引用，是唯一审美权威**；站点规则（标点、组件、命名）以项目 CLAUDE.md「新增 Prompt 文章流程」为准，本 skill 是其操作程序。标准范例：`www/content/2.prompts/1.xxd-panel-001.md`。

## 操作步骤

### 1. 抓取原仓库

用 curl 抓 `https://raw.githubusercontent.com/nevertoday/<slug>/main/` 下的：

- `README.md` — 风格定位、特征（写「它是什么」「风格速览」的素材）
- `LICENSE` — 协议（系列内已知为 PolyForm Noncommercial License 1.0.0）
- `references/original-prompt/zh-CN.md` — 原始提示词权威源
- `assets/examples/` 目录列表（GitHub API `repos/nevertoday/<slug>/contents/assets/examples`）— 候选样张

若仓库不存在或目录结构不同，如实汇报并向用户确认，不要猜。

### 2. 定 title

title 直接用**原仓库 README 顶部标题「｜」之后的风格名**（如 001「复古稚趣志」、002「俏皮包豪斯」），不含 Panel 编号。README 缺失或没有这种格式时，再从内容提炼并给用户 2-3 个候选。

### 3. 样张压缩并推送到图床仓库 `xxd-prompt-images`

- 只选 **4 张 3:4 上下双联款**（惯例为 `sample-09.png` ~ `sample-12.png`，文件名不同时按图片内容判断），不收 16:9 组
- 下载原图并用 `sharp` 转为高清 WebP（`rotate().resize({ width: 1200, withoutEnlargement: true }).webp({ quality: 82 })`），保存到主仓库同级的图片仓库 `../xxd-prompt-images/<slug>/<name>.webp`（例如 `../xxd-prompt-images/xxd-panel-351/sample-09.webp`；每章独立一个目录）
- 在 `../xxd-prompt-images` 中 `git add <slug> && git commit -m "feat: add <slug> images" && git push origin main`
- 详情页直链格式为：`https://liuguangsen0409.github.io/xxd-prompt-images/<slug>/<name>.webp`
- 验证：GitHub Pages 部署完成后，每个直链 `curl -I` 返回 200

### 4. 创建文章

`www/content/2.prompts/<下一个序号>.<slug>.md`，结构完全镜像 `1.xxd-panel-001.md`：

frontmatter（title / description / icon / styleCategory）→ `::sample-grid`（`xxd-prompt-images` GitHub Pages WebP 直链 + `alt: <slug> 样张`）→ `## 它是什么` → `## 风格速览` → `## 提示词与运行适配器`（一句话引言 + `::prompt-builder` 组件包 ```text 代码块）→ `::prompt-source`。

关键点：

- 原始提示词逐字粘贴：首行若是归档标题（`# Original XXD Panel 002 style brief` 之类）去掉该行，首行直接是正文则全文引用；其余一字不动，包括结尾没有句号也不要补
- `::prompt-source` 传 `url` / `name` / `author` / `license` / `licenseUrl`
- 不写适配器内容、不加默认模式 callout（`::prompt-builder` 组件已覆盖）

### 5. 自动风格分类（每次收录必做）

- 阅读原始提示词，按 `docs/style-categories.md` 的主风格规则归类。每篇只能有一个主分类；具体媒材优先于通用留白、纸感和排版要求，混合风格以最主要的视觉语言为准。
- 执行 `pnpm categories <slug>`：规则会优先读取原始提示词，自动补齐缺失的 `styleCategory`，不会覆盖已有人工判断。
- 规则报告待判断时，由收录助手阅读全文，自行从既有 12 类选定最合适的一类并写入 frontmatter；这属于常规收录工作，不需要用户再次提醒或确认。复核自动结果，尤其注意正文里的否定要求和上游重复标题。
- 执行 `pnpm categories <slug> --check`，确认目录能显示该文章并归入正确分类。

### 6. 自动生成首页缩略图（每次收录必做）

文章写好后，从项目根执行：

```bash
pnpm thumbnails xxd-panel-225 # 换成正在收录的实际 slug
pnpm thumbnails xxd-panel-225 --check
```

- 脚本 `www/scripts/prepare-thumbnails.mjs` 自动读取文章选图，分别生成 480px 宽、quality 72 的 WebP，保留比例且不放大小图，直接保存到本地 `www/public/thumbnails/`，不再上传第三方图床。不合并三张图。
- 默认处理前三张首页图片及第四张备用图；存在 `gallery.images` 时按实际首页选图生成。详情页 `sample-grid.images` 保留 `xxd-prompt-images` 上的 1200px 高清 WebP。
- 公开映射写入 `www/data/style-thumbnails.json`（`src` 为 `/thumbnails/<hash>-webp-w480-q72-v1.webp`）。`www/public/thumbnails/` 新增的缩略图和 `www/data/style-thumbnails.json` 必须随文章一并提交。
- 已处理图片会跳过；全站完整性检查使用 `pnpm thumbnails:check`。
- 收录收尾前必须通过指定 slug 的离线完整性检查；不能只放详情页大图就声称收录完成。

### 7. 逐字校验

先看原文件首行：是形如 `# Original XXD Panel 002 style brief` 的归档标题就去掉再比，**首行直接是正文则全文比对**（新批次仓库多数没有归档标题）。`diff` 文章代码块内容与原文件：仅末尾空行/换行差异可归一后再比，**其余任何字符差异零容忍**。

### 8. 自查与验证

- 中文标点检查：`grep -n '[一-鿿][.:;,!?]' <文章>`（代码块、比例、URL 除外），正文与 description 改全角
- `pnpm dev` 访问新文章页：200、样张渲染、PromptBuilder 预览默认拼装正确、无 SSR 报错
- 首页验证：新风格的三张图请求同域 `/thumbnails/*.webp` 本地静态资源，不经过 `/api/image-proxy`；详情页和放大使用 `xxd-prompt-images` 的高清 WebP。
- `pnpm categories <slug> --check`、`pnpm thumbnails <slug> --check` 与 `pnpm lint`；全站迁移使用 `pnpm thumbnails:check` 查看剩余量

### 9. 收尾

- 首页画板（`/embed/styles`）从内容自动提取新文章；缩略图映射由脚本维护，不需要手工改索引或导航配置
- 按用户指示 commit（`feat: add <slug> article` 风格；`.claude/settings.local.json` 是 gitignore 的个人配置，不要 stage）

## Common Mistakes

| 陷阱 | 正确做法 |
|---|---|
| 把归档标题写进正文或额外说明 | 只去掉，不解释 |
| 「优化」原始提示词（补句号、改标点） | 逐字引用，diff 零差异 |
| 上游原文含整段重复（粘贴事故，如 024） | 保留第一份完整版本并删去重复，在 `::prompt-source` 的 slot 里注明；两个版本有措辞差异时保留信息更全的一份，必要时问用户 |
| 忘记推送 `xxd-prompt-images` | 先 commit & push 图片仓库，再提交文章，避免详情页 404 |
| 只放详情页图，遗漏首页小图 | 建文章后执行 `pnpm thumbnails <slug>` 并通过 `--check`，并提交 `www/public/thumbnails/` 新文件 |
| 把小图地址写进 sample-grid | 详情页保留原图；小图只进入公开缩略图映射 |

## Red Flags - 停下来问用户

- 仓库结构对不上（找不到 `references/original-prompt/zh-CN.md` 或样张目录）
- 样张不足 4 张 3:4 上下双联款
- 协议与 PolyForm Noncommercial 不同
