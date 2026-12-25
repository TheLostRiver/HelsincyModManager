此 draft 由 CI 自动生成，发布前必须完成人工验收。

- 验收清单：`docs/release/ALPHA_0_ACCEPTANCE.md`
- 变更说明：`CHANGELOG.md`

---

# Helsincy Mod Manager 0.1.4-alpha

第五个 Alpha 版本 · Fifth Alpha Release

---

## 中文说明

**版本**：`0.1.4-alpha`
**发布日期**：2026-12-25
**发布类型**：Alpha —— 主体功能已经可用、界面也已稳定；Alpha 阶段可能存在一些 Bug，欢迎反馈
**支持平台**：Windows x64（Tier 1）。Linux / Steam Deck 未经实机验证，不作为支持平台。

### 这是什么

Helsincy Mod Manager（HMM）是一款面向《怪物猎人：世界 冰原》（MHW:I）的 Windows 桌面
Mod 管理器：导入与管理 Mod、装备重定向，以及独立于 Mod 功能的多账号存档备份。

### 主要功能

- **精准锚定式新手引导**：直接高亮当前界面的真实按钮和功能区，随窗口尺寸与滚动位置更新定位。
- **Steam 游戏自动扫描**：自动查找 MHW:I 安装目录（也可手动指定），并检测前置文件、提示缺失项。
- **Mod 导入与管理**：支持 ZIP / RAR / 7z；单个、批量与拖拽导入，安装、卸载、删除均支持批量并给出逐项结果。
- **安装配置**：查看包内目录树，自行挑选要安装的文件，支持按目录批量选择、按名称或路径搜索。
- **武器、防具与猎虫重定向**：内置 1,159 个替换目标（武器 601 / 防具 529 / 猎虫 29），可先预览文件变更再应用。
- **分类、标签、筛选与排序**：按名称、作者或标签搜索，按分类与安装状态筛选，并记住排序选择。
- **Mod 卡片预览图**：从包内图片生成封面（PNG / JPG / JPEG / WebP），还可开启卡片悬浮信息查看详情。
- **从第三方 Mod 管理器迁移**：扫描狩技盒子来源目录、预览候选后批量导入，保留名称、作者与版本等信息；
  全程只读，原库不受影响。
- **更改 Mod 存储目录**：把 Mod 库迁到空间更充足的磁盘，迁移过程带校验。
- **存档目录自动扫描与多账号配置档**：自动发现本机各 Steam 账号的存档目录，一个账号一个配置档。
- **手动、自动与系统级后台备份**：支持手动备份与定时自动备份，HMM 完全关闭后仍可由 Windows 计划任务继续运行。
- **三语界面**：简体中文、日本語、English，可跟随系统语言。

功能细节见 [docs/PROJECT_FEATURES.md](https://github.com/TheLostRiver/HelsincyModManager/blob/v0.1.4-alpha/docs/PROJECT_FEATURES.md)。

### 本版本更新

#### DLL 插件结构校验异常时允许明确选择安装

- 修复 nativePC/plugins 下部分 DLL 因结构校验未通过而无法选择安装的问题。结构异常仅显示警告；
  这些 DLL 默认不勾选，需玩家明确勾选并确认后才安装。
- 改进 PE 文件结构检查，识别可能省略末尾对齐填充的 DLL。
- 结构警告不是安全或兼容性保证，请仅安装来自可信来源的插件。
- 文件冲突检查、路径安全、备份、卸载还原和回滚机制保持不变；上一版本前置文件缺失时
  允许安装 Mod 的行为继续保留。

#### 继续支持前置文件缺失时安装 Mod

过去，即使某个 Mod 不需要加载器，缺少前置文件也会挡住安装。现在，**即使没有安装任何前置文件，
也可以先安装 Mod**。加载器配置有误或签名未验证时同样只显示提醒。

- 普通安装、重装、批量安装和替换目标安装都适用。快捷安装直接在完成通知中提示，无需多点一次确认。
- 需要这些前置的 Mod 可能暂时无法生效。请在「前置环境」查看详情，按原作者的说明补齐后重新检查。
- 游戏运行中、目录不可写或存在阻断级文件冲突时，HMM 仍会阻止写入。安装清单、备份和回滚流程保持不变。

### 已知限制

- **无应用内自动更新**，后续版本需从 Releases 手动下载。
- 安装包**未经过代码签名**，Windows 会提示未知发布者。
- 仅 Windows x64 为支持平台。
- 后台备份需要电脑开机、用户已登录且系统计划任务正常；关机或未登录期间无法执行备份。
- 后台任务约每 15 分钟检查一次，**「下次执行时间」不等于准点执行**，游戏运行、休眠或任务占用都可能让它延后。
- Alpha 阶段可能存在一些尚未发现的 Bug；遇到问题欢迎通过 Issues 反馈。

### 使用前提醒

使用前建议自行备份游戏存档。

### 安装时被 Windows 拦截

安装包**未经过代码签名**，Windows 安全中心（SmartScreen）可能提示「Windows 已保护你的电脑」。
点击 **更多信息** → **仍要运行** 即可继续安装。

### 官方渠道声明

> [!WARNING]
>
> Helsincy Mod Manager 是**完全免费、开源**的桌面应用，**不会向用户收取任何费用**。
> 请只通过下列官方渠道获取本软件与更新：
>
> | 类别 | 官方 |
> | --- | --- |
> | 官网 | **[hmm.helsincy.com](https://hmm.helsincy.com)** |
> | 下载 | **[官网下载页](https://hmm.helsincy.com/download/)** · **[GitHub Releases](https://github.com/TheLostRiver/HelsincyModManager/releases)** |
> | 源码 | **[github.com/TheLostRiver/HelsincyModManager](https://github.com/TheLostRiver/HelsincyModManager)** |
> | 作者 | **[@TheLostRiver](https://github.com/TheLostRiver)** |
> | 问题反馈 | **[GitHub Issues](https://github.com/TheLostRiver/HelsincyModManager/issues)** |
>
> **本项目的下载渠道只有这两个：GitHub Releases 与官网下载页。**
> 任何向你收费、要求充值、索取登录凭据，或打着「加速下载」「绿色版」「破解版」旗号的第三方
> 站点与客户端，都不是官方发布。如果你是从其他来源拿到的，请停止使用，并按上方渠道重新下载。

### 校验

下载后，用下方附件 [SHA256SUMS-0.1.4-alpha.txt](https://github.com/TheLostRiver/HelsincyModManager/releases/download/v0.1.4-alpha/SHA256SUMS-0.1.4-alpha.txt) 核对 Windows x64 安装包的 SHA-256。

---

## English

**Version**: `0.1.4-alpha`
**Release date**: 2026-12-25
**Release type**: Alpha — core features are usable and the UI is stable; expect some bugs during the Alpha stage
**Supported platform**: Windows x64 (Tier 1). Linux / Steam Deck are unverified and not supported.

### What this is

Helsincy Mod Manager (HMM) is a Windows desktop mod manager for Monster Hunter: World
Iceborne (MHW:I): importing and managing mods, equipment retargeting, and multi-account save
backups that stay independent of mod management.

### Key features

- **Anchor-based onboarding tour**: highlights the real buttons and panels of the current screen and keeps
  its position in sync as the window resizes or scrolls.
- **Automatic Steam game scan**: finds your MHW:I install directory automatically (manual selection is also
  supported), and checks for missing prerequisite files.
- **Mod import and management**: ZIP / RAR / 7z; import one, many, or by drag-and-drop. Install, uninstall,
  and delete all support batch operation with per-item results.
- **Install configuration**: browse the archive's directory tree and pick which files to install, with bulk
  selection by folder and search by name or path.
- **Weapon, armor, and kinsect retargeting**: 1,159 built-in retarget targets (601 weapons / 529 armor /
  29 kinsects), with a file-change preview before applying.
- **Categories, tags, filtering, and sorting**: search by name, author, or tag; filter by category and install
  state; your sort choice is remembered.
- **Mod card previews**: covers generated from images inside the archive (PNG / JPG / JPEG / WebP), plus an
  optional hover panel with details.
- **Migration from third-party mod managers** (e.g. 狩技盒子): scan the source directory, preview candidates,
  and bulk-import while preserving names, authors, and versions. The source is read-only and left untouched.
- **Change the mod storage directory**: move your mod library to a larger drive, with verification during migration.
- **Save directory auto-discovery and multi-account profiles**: discovers the save directory of each Steam
  account on the machine; one profile per account.
- **Manual, scheduled, and system-level background backups**: manual and scheduled automatic backups, plus
  backups that keep running via a Windows scheduled task after HMM is fully closed.
- **Trilingual UI**: 简体中文, 日本語, English, with an option to follow the system language.

See [docs/PROJECT_FEATURES.md](https://github.com/TheLostRiver/HelsincyModManager/blob/v0.1.4-alpha/docs/PROJECT_FEATURES.md) for details.

### Updated in this release

#### Explicit opt-in for DLL plugins with structural warnings

- DLLs under nativePC/plugins that fail structural validation now show a warning instead of being
  unavailable for selection. Warned DLLs start unchecked and require explicit selection and confirmation.
- Improved PE structure checks to recognize DLLs that may omit trailing alignment padding.
- A structural warning is not a safety or compatibility guarantee. Install plugins only from trusted sources.
- File-conflict checks, path safety, backups, uninstall restoration, and rollback remain in place.
  The previous release's ability to install mods with missing prerequisites is retained.

#### Continue installing mods even when prerequisites are missing

Previously, missing prerequisites could block every mod, even those that did not need a loader.
**You can now install mods without any prerequisites installed.** Missing files, loader configuration
issues and unverified signatures appear as warnings.

- This applies to installs, reinstalls, batch operations and retargeting. Quick installs show a warning
  in the completion notice without an extra confirmation.
- Mods that depend on these files may not work until you add them. Check the prerequisites panel for
  details, follow the original author's instructions and run the check again.
- HMM still blocks writes when the game is running, the directory is not writable or files conflict.
  Install manifests, backups and rollback work as before.

### Known limitations

- **No in-app auto-update**; future versions must be downloaded manually from Releases.
- The installer is **not code-signed**; Windows will warn about an unknown publisher.
- Only Windows x64 is supported.
- Background backups require the PC to be on and the user logged in with scheduled tasks working. Nothing
  runs while the machine is off or nobody is logged in.
- The background task checks roughly every 15 minutes, so the **"next run" time is not a promise of an
  exact start** — a running game, sleep, or another task can delay it.
- You may run into undiscovered bugs during the Alpha stage. Please report them via Issues.

### Before you use

We recommend backing up your game saves before use.

### Blocked by Windows during install

The installer is **not code-signed**, so Windows SmartScreen may show "Windows protected your PC."
Click **More info** → **Run anyway** to continue.

### Official download channels

> [!WARNING]
>
> Helsincy Mod Manager is a **free, open-source** desktop application.
> **We never charge you anything.** Get the app and its updates only from the official
> channels below:
>
> | Category | Official |
> | --- | --- |
> | Website | **[hmm.helsincy.com](https://hmm.helsincy.com)** |
> | Download | **[Download page](https://hmm.helsincy.com/download/)** · **[GitHub Releases](https://github.com/TheLostRiver/HelsincyModManager/releases)** |
> | Source | **[github.com/TheLostRiver/HelsincyModManager](https://github.com/TheLostRiver/HelsincyModManager)** |
> | Author | **[@TheLostRiver](https://github.com/TheLostRiver)** |
> | Issues | **[GitHub Issues](https://github.com/TheLostRiver/HelsincyModManager/issues)** |
>
> **These are the only two download channels: GitHub Releases and the official website.**
> Any site or client that charges you, asks for top-ups or login credentials, or advertises a
> "faster download", "portable build", or "cracked version" is not an official release.
> If you got the app from anywhere else, stop using it and download it again from the channels above.

### Verification

Check the Windows x64 installer against [SHA256SUMS-0.1.4-alpha.txt](https://github.com/TheLostRiver/HelsincyModManager/releases/download/v0.1.4-alpha/SHA256SUMS-0.1.4-alpha.txt) attached below.
