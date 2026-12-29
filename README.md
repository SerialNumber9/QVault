<div align="center">

# 🛡️ QVault · QQ 文件归档管家

**专为 QQNT (QQ 9.9+) / 经典 PC QQ / TIM 打造的本地桌面端聊天文件自动归档、正文全文检索、硬链接无损去重与空间体检工具**

[![License: MIT](https://img.shields.io/badge/License-MIT-0099FF.svg)](LICENSE)
[![Version](https://img.shields.io/badge/Version-v2.0.0-0099FF.svg)](https://github.com/SerialNumber9/QVault/releases)
[![Tauri v2](https://img.shields.io/badge/Tauri-v2-24C8DB?logo=tauri&logoColor=white)](https://tauri.app)
[![Rust](https://img.shields.io/badge/Rust-2021-DEA584?logo=rust&logoColor=white)](https://www.rust-lang.org)
[![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev)
[![SQLite FTS5](https://img.shields.io/badge/SQLite-FTS5%20Full--Text-003B57?logo=sqlite&logoColor=white)](https://www.sqlite.org/fts5.html)
[![CI](https://github.com/SerialNumber9/QVault/actions/workflows/ci.yml/badge.svg)](https://github.com/SerialNumber9/QVault/actions/workflows/ci.yml)

**100% 本地离线运行 · 零隐私上传 · 零封号风险 · 仅 13 MB 单文件原生桌面应用**

> 姊妹项目：需要管理微信 4.x / 3.x 与企业微信文件？欢迎查看 [WeVault](https://github.com/SerialNumber9/WeVault)

</div>

---

## 为什么做 QVault？

QQ 桌面端长期把不同群聊、好友和手机互传（`MobileFile`）的文件一股脑堆进 `Tencent Files\<QQ号>\FileRecv` 和 `nt_qq\nt_data\FileRecv`，同一份课件、安装包或合同转发多次就会产生大量副本，日积月累占用几十 GB C 盘空间，且很难靠记忆找回历史文档。

**QVault** 将**自动归档、正文全文检索、硬链接无损去重、智能打标、实时监听、安全缓存瘦身**整合在一个采用 **原生 Windows QQNT 9.9+ 视觉风格** 的轻量桌面应用中：

| 核心痛点 | QVault 解决方案 |
| :--- | :--- |
| **QQNT / 经典 QQ / TIM 目录分散** | 自动解析 `UserDataInfo.ini`（UTF-8 & GB18030）、Windows 注册表及各磁盘目录，同时纳管 `nt_qq\nt_data\FileRecv`、`nt_qq\nt_data\Video`、`FileRecv` 与 `MobileFile` |
| **旧文件长期撑爆 C 盘** | 按设定超期天数（7/15/30/60/90 天或自定义）安全移出 QQ 目录，支持 **5 种目录模板** 与 **跨盘 SHA-256 校验安全移动**，随时**按批次一键回滚** |
| **记得文档内容但忘了文件名** | 内置纯 Rust 解析器 + **SQLite FTS5 `trigram` 全文索引**，原生提取 **PDF / Word / Excel / PPT / TXT (UTF-8 & GB18030)** 正文，中文任意子串秒搜并高亮命中片段 |
| **群转发同一文件占 N 倍空间** | 支持 **NTFS/APFS 硬链接无损去重**（释放 100% 重复空间且 QQ 聊天内仍可正常打开），内置**每组必留 1 份**强制安全锁 + 可还原安全隔离区 |
| **不想每次手动整理** | 原生 OS 文件系统**实时监听**新文件增量入库 + **后台定时自动归档** + **Windows 系统托盘常驻 & 开机静默自启** |
| **QQNT 临时缓存冗余难辨安全边界** | 独立**安全缓存瘦身**与 **Top 大文件猎手**，严格白名单机制，**绝不触碰 `nt_db` 聊天记录与 `FileRecv` 接收文件** |

---

## 界面预览

### 空间体检与总览面板（QQNT 浅色 / 深色主题）

<table>
  <tr>
    <td><img src="docs/screenshots/dashboard-light.png" alt="QVault Dashboard Light Mode" /></td>
    <td><img src="docs/screenshots/dashboard-dark.png" alt="QVault Dashboard Dark Mode" /></td>
  </tr>
  <tr>
    <td align="center"><b>浅色模式</b> · QQNT 窄栏导航、空间健康环、月度趋势、大文件猎手与安全缓存瘦身</td>
    <td align="center"><b>深色模式</b> · 原生 QQNT 暗色主题与自适应滚动条</td>
  </tr>
</table>

### 多维检索（FTS5 正文全文命中）与 `Ctrl+K` 全局命令面板

<table>
  <tr>
    <td><img src="docs/screenshots/explorer-fts5.png" alt="QVault FTS5 Full-Text Search" /></td>
    <td><img src="docs/screenshots/command-palette.png" alt="QVault Command Palette" /></td>
  </tr>
  <tr>
    <td align="center"><b>多维检索</b> · 文件名 / 正文全文 / 渠道（含 MobileFile） / 来源 / 标签组合筛选</td>
    <td align="center"><b>全局命令面板 (Ctrl+K)</b> · 任意页面秒搜文件正文或直达快捷操作</td>
  </tr>
</table>

---

## 核心功能一览

1. **全客户端自动识别**：支持 Windows **QQNT 9.9+**、**经典 PC QQ**、**TIM 办公版** 及 macOS QQ 目录，支持直接指定 `FileRecv` / `MobileFile` 叶子目录与双 `FileRecv` 共存结构。
2. **安全超期归档引擎**：
   - 严格操作白名单：`FileRecv` / `FileRecv\MobileFile` / `nt_qq\nt_data\FileRecv` 及可选 `nt_qq\nt_data\Video`，支持按 **QQ 账号** 与 **来源渠道** 精确筛选归档。
   - 支持 5 种自定义归档模板：`类型/年月`、`年月/类型`、`QQ账号/类型/年月`、`来源分组/年月`、`仅按年月`。
   - 归档后自动维护 `qvault_manifest.json` 可移植清单；支持 Dry-Run 预览、一键勾选非重复项、自动清理空子目录（保护 `FileRecv`/`MobileFile`/`Video` 顶层目录）、**批次文件级明细审计**及 **按批次一键回滚**。
3. **纯 Rust 正文全文检索（SQLite FTS5）**：
   - 支持 `.pdf`、`.docx`、`.xlsx`、`.pptx`、`.txt`、`.md`、`.csv`、`.json`、`.xml` 等格式，自动兼容 UTF-8 / UTF-16 / GB18030 编码，单事务批量入库提速 10x+。
   - 支持时间快捷胶囊（近 7 天 / 近 30 天 / 30 天前超期 / 今年）、**仅看重复文件**筛选、搜索词高亮、总览页点击分类/渠道一键下钻。
   - 右侧滑出式**文件详情与预览抽屉**，支持图片内联预览、文档正文预览、一键复制路径、单文件即时归档、重复副本提醒及 CSV 导出。
4. **两阶段极速哈希 + 三模式去重**：
   - 小文件单次读取直出 SHA-256，大文件先做首/中/尾快速指纹再对碰撞组精确计算。
   - 支持 **同盘智能主本选择的 NTFS/APFS 硬链接无损去重**（自动识别已硬链接文件与跨盘副本提醒）、**安全隔离区**（可随时一键还原）与 **系统回收站**。
5. **QQ / QQNT 安全缓存瘦身 & 智能规则**：
   - 严格白名单清理 `nt_temp`、`nt_data\Cache`、`nt_data\Log`、`CrashDump`、`Upgrade`、`AppWebCache` 等可重建缓存，规范化路径硬拦截 `nt_db` / `FileRecv` / `MobileFile`。
   - 内置学习课件、财务发票、项目合同、压缩包与安装包等自动打标规则；后端 Rust 抽象 `SourceResolver` Trait（[source_resolver.rs](src-tauri/src/source_resolver.rs)）并预留 `source_contact`、`source_chat_name`、`source_chat_type` 字段。
6. **自动化与桌面集成**：
   - 基于 `notify` 的原生文件系统**单文件秒级实时监听**（小批量变更直接单文件增量索引，无需全量重扫）。
   - 后台定时归档（每 6 小时 / 每天定时 / 每周定时）、Windows 系统托盘常驻、开机静默自启（`--minimized`）、全局快捷键（`Ctrl+K` / `F5` / `Esc`）。

---

## 技术架构

```mermaid
flowchart LR
    UI["React 19 + TypeScript + Vite<br/>QQNT UI · Command Palette · Inspector · Charts"] <-->|"Tauri v2 Async IPC & Events"| CORE["Rust Core Engine"]
    CORE --> DET["Detector<br/>QQNT 9.9+ / Legacy QQ / TIM / macOS"]
    CORE --> WATCH["Live Watcher (notify)<br/>& Tokio Auto-Archive Scheduler"]
    CORE --> SCAN["Two-Stage Hasher (Rayon)<br/>& Pure-Rust Doc Extractor"]
    CORE --> ARCH["Safe Archiver & Rollback<br/>Templates · Manifest · Empty-Dir Clean"]
    CORE --> DEDUP["3-Mode Dedup Engine<br/>Hard Link · Quarantine · Trash"]
    CORE --> DB["Embedded SQLite + FTS5 (trigram)<br/>Files · Batches · Rules · Settings"]
```

---

## 快速开始（开发者构建）

### 环境要求
- **Node.js** 20+ 与 **pnpm** 10+
- **Rust** 1.80+（Windows 需安装 Visual Studio Build Tools & WebView2）

### 本地开发与测试

```bash
# 1. 克隆仓库
git clone https://github.com/SerialNumber9/QVault.git
cd QVault

# 2. 安装前端依赖
pnpm install

# 3. 启动 Tauri 桌面端开发模式（热更新）
pnpm tauri dev

# 4. 运行全部 Rust 后端集成测试与严格 Clippy 检查
cd src-tauri
cargo test -- --nocapture
cargo clippy --all-targets -- -D warnings
```

### 构建生产版桌面应用

```bash
# 构建单文件 Release 可执行程序 (src-tauri/target/release/qvault.exe)
pnpm tauri build --no-bundle

# 构建完整 Windows 安装包 (NSIS / MSI)
pnpm tauri build
```

---

## 安全与隐私承诺

- **100% 本地运行**：QVault 不包含任何遥测、联网上报或云端上传代码，所有索引与正文数据均存储在你本机的应用数据目录。
- **不破坏 QQ 核心数据**：不注入 QQ 进程、不读取/不修改/不删除 QQNT 加密聊天数据库（`nt_db` / `nt_msg.db` / `Msg3.0.db`），零封号风险。
- **可逆操作设计**：归档支持按批次一键回滚；去重默认推荐无损硬链接或可还原隔离区，所有删除操作均走系统回收站而非静默永久粉碎。

---

## License

本项目基于 [MIT License](LICENSE) 开源。欢迎提交 Issue 或 Pull Request！
