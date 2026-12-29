# QVault · QQ 文件归档管家

> 一款基于 **Tauri v2 + Rust + React 19 + SQLite FTS5** 打造的桌面端 **QQNT (QQ 9.9+) / 经典 PC QQ / TIM** 聊天文件归档、正文全文检索、NTFS 硬链接无损去重与安全瘦身工具。

## 核心亮点

- **全版本 QQ 自动探测**：自动读取 Windows `UserDataInfo.ini`（支持 UTF-8 / GB18030）、系统注册表与常见磁盘路径，同时识别 **QQNT 9.9+**（`nt_qq\nt_data\FileRecv` + `nt_qq\nt_data\Video` + 兼容 `FileRecv`）、**经典 PC QQ**（`Tencent Files\<QQ号>\FileRecv` 及 `MobileFile` 手机传文件）、**TIM 办公版** 及 macOS QQ，无需手动配置。
- **纯 Rust 正文全文检索（SQLite FTS5 trigram）**：内置 PDF / DOCX / XLSX / PPTX / TXT / MD / CSV / JSON / XML 文本提取，中文任意子串秒级定位并高亮命中摘要，支持 `Ctrl + K` 全局命令面板极速检索。
- **超期自动归档 + 5 种目录模板 + 一键回滚**：
  - 支持按 `类型/年月`、`年月/类型`、`QQ账号/类型/年月`、`来源分组/年月`、`仅按年月` 自动整理到独立归档库（建议 D 盘）。
  - 跨盘迁移采用先复制 + SHA-256 校验再删源文件的原子安全策略，写入 `qvault_manifest.json` 审计清单，每一批归档支持 **一键无损回滚**，并自动保护 `FileRecv`、`MobileFile`、`Video` 等顶层系统目录不被误删。
- **NTFS 硬链接无损去重**：SHA-256 精确查重，同盘符下通过 NTFS 硬链接让 QQ 群重复转发的文件共享物理数据块，**既释放空间又保证 QQ 聊天窗口内点击仍可打开**；同时支持「安全隔离区（可随时还原）」与「系统回收站」两种去重模式。
- **QQ / QQNT 安全缓存瘦身**：仅清理 `nt_temp`、`nt_data\Cache`、`nt_data\Log`、`AppWebCache`、`Temp` 等可重建缓存，硬编码禁止触碰 `nt_db`、`nt_msg`、`Msg3.0` 与 `FileRecv`。
- **实时目录监听 + 定时归档 + 系统托盘常驻**：基于原生 OS 文件系统事件 (`notify`)，QQ / 手机传文件一落地即自动入库索引，支持开机静默启动到托盘。
- **QQNT 9.9+ 原生桌面视觉风格**：68px 窄型侧边图标栏、圆角胶囊搜索栏、QQ 蓝 `#0099FF` 开关与高亮态，原生适配浅色 / 深色双主题。

## 安全与架构原则

- **零侵入聊天数据库**：纯文件系统级索引与归档，不注入 QQ 进程、不破解或修改 QQNT 加密数据库 `nt_msg.db`。
- **可扩展来源解析层**：后端抽象 `SourceResolver` trait，已预留 `source_contact` / `source_chat_name` / `source_chat_type` 字段，支持未来平滑接入可选的聊天来源插件。

## 本地开发与构建

### 环境要求
- Node.js 20+ & pnpm
- Rust 1.80+（Windows 需安装 MSVC Build Tools 与 WebView2）

### 启动开发
```bash
pnpm install
pnpm tauri dev
```

### 运行测试与代码检查
```bash
pnpm build
cd src-tauri
cargo test
cargo clippy --all-targets -- -D warnings
```

### 构建生产安装包
```bash
pnpm tauri build
```

## 开源协议

本项目基于 [MIT License](./LICENSE) 开源。
