# XXD Prompt Library

一个面向中文创作者的 AI 生图提示词风格库，收录并整理了 `xxd-panel` 系列风格提示词（含原图与转绘样张对照、风格分类浏览、运行适配器拼装与复制，以及微信公众号验证码登录功能）。

- 线上地址：[https://xxd-prompt.unclejiwa.com](https://xxd-prompt.unclejiwa.com)

## 本地开发

```bash
nvm use 22.22.2
pnpm install
pnpm dev
```

常用命令：

```bash
pnpm build             # 生产构建（SSR）
pnpm generate          # 静态站生成（SSG）
pnpm lint              # ESLint 检查
pnpm typecheck         # TypeScript 类型检查
pnpm categories:check  # 检查全站风格分类完整性
pnpm thumbnails:check  # 检查首页缩略图完整性
```

## 致谢与协议

- 提示词内容整理自 [nevertoday/xxd-panel](https://github.com/nevertoday) 系列开源仓库，遵循各原仓库声明的开源协议（如 PolyForm Noncommercial License 1.0.0）。
- 站点前端架构基于开源模板 [shadcn-docs-nuxt](https://github.com/ZTL-UwU/shadcn-docs-nuxt)（MIT License）改造。
- 本项目代码遵循 [MIT License](./LICENSE)。
