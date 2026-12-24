# Aether Demo

Aether Demo is a bilingual personal website template with an interactive 3D studio and a lightweight chapter-by-chapter reader. The sample studio, projects, books, and travel entries are fictional.

Aether Demo 是一个中英双语个人网站模板。可以在 3D 工作室探索桌面、书架和生活栏目，也可以切换到 Lite 版逐章阅读。随附的人物、项目、书目和旅行内容均为虚构示例。

**Live demo · 在线演示:** <https://montaneh.github.io/personalpage-template/>

## 快速开始 · Quick start

需要 Node.js 22.16 或更新版本。Requires Node.js 22.16 or later.

```sh
npm run dev
```

打开终端显示的地址。默认首页为 <http://127.0.0.1:4173/>，内容编辑器位于 <http://127.0.0.1:4173/editor.html>。

Open the URL printed in the terminal. Choose the studio entrance to explore the room, or use Lite for a chapter-by-chapter reader.

## 自定义 · Customize

| 路径 · Path | 内容 · What to edit |
| --- | --- |
| `examples/demo-profile/site-config.js` | 站点名称、双语文案、资源路径和 Life 数据 / Site names, bilingual copy, media paths, and Life topics |
| `examples/demo-profile/content.json` | 示例页面、项目、书目和设置 / Sample pages, projects, books, and site settings |
| `examples/demo-profile/assets/` | 示例肖像和插画 / Sample portraits and illustrations |
| `site/` | 站点引擎、样式和 3D 场景 / Site engine, styles, and 3D scene |

品牌字段接受单个值或 `[English, 中文]` 两项。编辑器首次启动时用示例内容初始化本地 SQLite，之后的编辑保存在本地数据库。设置 `SITE_DATA_DIR` 为新的数据目录可重新初始化。可通过 `SITE_EDITOR_USER` 和 `SITE_EDITOR_PASSWORD` 配置编辑器登录。

Brand labels accept either a string or an `[English, 中文]` pair. The development editor seeds a local SQLite database on first use and stores subsequent edits there. Use a fresh `SITE_DATA_DIR` to reseed it. Use `SITE_EDITOR_USER` and `SITE_EDITOR_PASSWORD` for editor credentials.

## 构建与检查 · Build and verify

```sh
npm run check
node --test tests/*.test.mjs
npm run build
```

静态访客版输出到 `dist/`，读取仓库里的示例 JSON。要修改静态版内容，请更新 `content.json` 后重新构建。编辑器使用本地开发服务。

The static visitor site is written to `dist/` from the sample JSON. Update `content.json` and rebuild to change the static edition. The editor runs through the local development server.

## 第三方素材 · Third-party assets

Three.js 和字体的授权信息随相关文件提供。仓库目前没有单独的项目级许可证。

Three.js and the bundled fonts retain their license notices. The repository currently has no separate project-wide license.
