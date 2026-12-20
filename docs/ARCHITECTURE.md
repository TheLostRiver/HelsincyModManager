# 架构设计

## Mod 安装与存档配置档

Mod 安装、选择与恢复状态按游戏安装目录管理；存档配置档只管理 Steam 账号、存档目录和备份设置。
`ModInstallationScopeService` 负责后端目录身份，`ModInstallationProvider` 为 Mod 界面提供独立作用域。
旧安装格式中的 `profile_id` 保留为安装命名空间，不查询存档配置档表；删除库条目直接枚举安装与
恢复记录。进程内、跨进程游戏写锁均不因存档账号不同而分叉。兼容登记和拒绝边界见
[Mod 安装作用域](MOD_INSTALLATION_SCOPE.md)。下文历史设计中的 Mod/profile 组合均按此边界解释。

## Mod 库查询与排序

Mod 库排序以 revision 统计和 SQLite 投影为展示事实：首次导入时间取 origin，大小取 display revision。
桌面后台补齐缺失大小，查询与卡片不启动扫描；大小补齐只写 catalog 元数据，不改包或玩家文件。查询先
全库排序再分页，前端保存偏好并消费当前页。数据兼容与索引见 [Mod 库排序](MOD_LIBRARY_SORTING_DESIGN.md)。

## 项目定位

Helsincy Mod Manager 不是一个简单的压缩包解压工具，而是一个本地游戏 Mod 管理平台。

第一阶段会以《怪物猎人：世界 冰原》为首个支持目标，但整体架构必须允许后续扩展到《怪物猎人：崛起》《怪物猎人：荒野》以及其他具有类似资源替换机制的游戏。

第一版以 Windows 可用为重点，同时通过平台抽象保留 Linux / Steam Deck 支持空间。

## 核心原则

- UI 和核心业务逻辑分离。
- 应用用例依赖 trait / interface，而不是依赖具体实现。
- 游戏差异全部收敛到游戏适配器。
- 安装必须基于安装计划和安装清单，不能随手复制文件。
- 面向玩家的规则尽量数据驱动。
- 重任务必须后台执行，并通过事件向前端汇报进度。
- 同一个游戏实例的写入操作必须串行。
- 所有破坏性操作都必须可回滚或可恢复。

## 总体分层

```text
前端 UI
  React + TypeScript
  负责展示、交互、筛选、弹窗、进度展示

Tauri Commands
  前端与 Rust 后端之间的薄边界
  负责参数校验和 DTO 转换

CLI Transport
  独立的 hmm 命令行入口
  负责参数解析、机器输出契约和退出码，不依赖 Tauri

Runtime Boundary
  Tauri-free 的运行环境策略与共享 composition 边界
  CLI-0A 落地环境策略；CLI-0B 迁移共享装配；CLI-1A/1B 增加独立只读 automation facade

Application 应用层
  导入 Mod、安装 Mod、禁用 Mod、备份存档、启动游戏等用例

Domain 领域层
  Mod、Game、Profile、InstallPlan、Conflict、Manifest、Dependency、ReplacementTarget

Ports / Traits 接口层
  文件系统、压缩包、数据库仓储、游戏适配器、启动器、任务系统

Infrastructure 基础设施层
  SQLite、真实文件系统、压缩工具、hash、Steam 库扫描、平台 API

Game Adapters 游戏适配器
  首先支持 Monster Hunter: World - Iceborne
  后续扩展 Monster Hunter Rise / Wilds
```

## Rust Workspace 规划

MHW 默认装备重定向的文件盘点、路径映射和 MRL3 纹理字段改写位于 `hmm-games-mhw/equipment_retarget`。
adapter 先生成整组文件落点，再同步跨来源引用，未知内部名称不阻止所属装备根迁移。app 只提交完整
请求集合，runtime 共用转换器 registry；只读批量预览在内存中转换，真实产出经 staging 和安装事务。
资源身份保持、整组选择和 staging 编排分别留在 core、app 与 runtime。Tauri 只接收稳定源／目标 ID；多源 UI 不参与
路径推导。旧单源请求与新的整组请求使用独立校验，提交、回滚和恢复共用既有安装基础设施。
普通安装的来源记录由 app 从最终 InstallPlan 的实际文件生成，普通重装和批量入口复用同一规则；
不为生成记录调用重定向改名或排除流程。源绑定可以共用目标，文件冲突使用 core 的 Windows 比较键。
旧原位安装的恢复证据由 core 建模，app 通过 ports 核对原包、清单和游戏文件；证据参与预览 token、
提交复核和重装恢复事务。预览不写旧清单，来源记录和文件变更在同一事务提交，回滚保留原无绑定状态。
同版本目标切换的附件连续性由 adapter 的完整政策盘点、app 的安装事实核对和既有 `Retained` 目标
共同实现；runtime 按文件身份显式读取暂存或原包，前端消费计数、处置原因及经过验证的相对展示路径，
不承担文件处置规则。当前目标重新应用由独立 ReinstallIntent 贯通 app、Runtime、批量摘要及持久恢复；
后端从当前安装事实重建完整候选并保留层级，无文件差异时不进入写入事务。暂存输入摘要与产出摘要
分别记录和复核，防止原包变化被暂存缓存掩盖。
详见[装备资源保留策略](MHW_RETARGET_RESOURCE_STRATEGY.md)。

独立猎虫身份和目录位于 `hmm-games-mhw/kinsect_retarget`，与武器共用 adapter 内的编号路径映射，
不改变 14 武器族或把游戏语法放入 core。已有装备绑定的旧安装以 `AdditionalSourcesEvidence` 核验
新增原位来源；原绑定集合、源文件归属和摘要进入预览／批量／恢复事实，新绑定与文件在同一事务提交。
原始无绑定安装的证据边界不变，旧恢复事务仍可读取；无实际变化不写清单。

```text
src-tauri/              # Tauri 应用 crate，包名 hmm-tauri
  src/                  # Tauri commands、state、events、应用启动
  crates/
    hmm-core/          # 纯领域模型和规则，不接触真实系统 API
    hmm-ports/         # 应用层依赖的 traits/interfaces
    hmm-app/           # 应用用例和流程编排
    hmm-infra/         # SQLite、文件系统、压缩包、hash、Steam 扫描
    hmm-games-mhw/     # MHW:I 适配器和游戏规则
    hmm-runtime/       # Tauri-free runtime policy、共享 composition 与 task observer contract
    hmm-cli/           # hmm binary、CLI parser 与 JSON/JSONL contract
    hmm-games-rise/    # 后续 Rise 适配器和游戏规则
    hmm-games-wilds/   # 后续 Wilds 适配器和游戏规则
    hmm-games-common/  # 可选，怪物猎人系列共享适配工具
```

`src-tauri/` 本身作为 Tauri 应用 crate，包名为 `hmm-tauri`。这样可以保留 Tauri CLI 默认约定，避免额外配置成本；可复用业务 crate 放在 `src-tauri/crates/` 下。

`hmm-runtime` 与 `hmm-cli` 已在 CLI-0A 加入 workspace。CLI-0B 已把真实 adapter composition、
configured executors、共享 repositories、`TaskManager` 与 game/profile 写锁迁入 `hmm-runtime`。
Tauri `AppState` 现在只是解析 app data、启动 GUI-only 缩略图维护并解引用到 `HmmRuntime` 的薄包装；
固定 `--once` worker 直接构造 `HmmRuntime`，不再通过 Tauri state 获取后台备份服务。

`TaskProgressObserver` 以 `hmm-app::TaskProgressEvent` 为输入。install、uninstall、reinstall 和
recovery runner 会在阶段实际推进时调用 observer，同时继续返回 `Vec<TaskProgressEvent>` 兼容既有
调用方。Tauri adapter 按原顺序转换安全 DTO、写 Task Log、记录 queued task 注册并发送
`hmm://task-progress`；CLI adapter 从 0 分配单调 `sequence`，先写共享 Task Log，再 flush 脱敏
JSONL。observer 失败不改变 task 状态、commit、rollback 或玩家文件事实。取消 terminal 由发起取消的
transport 发送，runner 只停止后续安全阶段，避免重复 terminal。

LOG-01 在同一 `HmmRuntime::from_builder` composition 中装配 Task/Audit retention。Tauri、Sandbox
lifecycle CLI 和固定 `--once` worker 启动完整 runtime 时，共同执行 Task 30 天、Audit 90 天的
best-effort 清理；只读 automation 不触发副作用。目录、writer、reader 和删除都通过 `hmm-infra`
内部的 capability-relative no-follow 日志基元，未知或无法证明归属的 entry 保留。清理失败只提升
evidence health 的稳定状态与计数，不阻断 runtime，也不进入安装、存档、rollback 或 recovery 事实链。

LOG-02 在同一 composition 中增加 `hmm-infra::LogStorageBudgetService`。预算来自现有 schema v1
`AppSettings` 的可选 `logStorageMaxBytes`，缺失时使用 128 MiB，合法下限为 1 MiB；Tauri 通过两个窄
settings command 读写该值，不暴露文件系统 primitive。服务只枚举固定 App/Task/Audit/Debug owned
文件，Debug/Task 最先按年龄清理，再处理 App，最后只处理 30 天硬下限之外的 Audit；当前日 App/Debug、
未知/non-regular/link/reparse entry 和受保护 Audit 保留。删除通过 capability-relative no-follow 句柄
并在打开前、打开后、删除前复验文件身份；类别失败彼此隔离，无法收敛投影稳定 health/count，而不扩大
删除 authority。维护 Audit 在预算动作结束后至多写一条且不递归回调维护。

LOG-03 在同一 composition 中装配 `hmm-infra::DebugLogController`。它从 `AppSettings.debugLogEnabled`
读取初始开关，并通过 `AppSettingsService` 在持久化成功后即时更新共享原子状态；旧 settings 缺少该字段或
settings 损坏时默认关闭。Debug writer/reader 仅允许白名单事件和受控 ID，默认关闭时不创建
`logs/debug`；runtime 初始化事件只在开启后写入。Debug reader、7 日 UTC retention、诊断页面和 support
export 均复用既有 ports/infra 边界，Tauri command 只暴露 `{ enabled }`，前端不接触日志路径或文件系统。

CLI-1A 在 `hmm-runtime` 中增加 `ReadOnlyGameAutomation`。它不构造会打开/迁移 SQLite 或执行恢复
装配的完整 `HmmRuntime`，只装配 game config reader、MHW:I adapter、只读 prerequisite rules、
directory probe 和 Steam discovery。facade 返回的安全 snapshot 类型不包含游戏/candidate/rule
路径、自由文本 message、Steam ID 或用户名。

CLI-1B 的只读安装子切片增加 `ReadOnlyInstallAutomation`。它独立装配 install planning、
manifest status、recovery scan/preview 所需的 app services 和只读 infra readers，不打开 SQLite、
不使 projection dirty，也不装配 install/uninstall/recovery executor 或 task service。Mod revision
catalog 使用显式 read-only 模式：查询不创建 lock，不把 v1 内存迁移写回 v2，所有 mutator fail
closed。Sandbox 在读取前校验固定 config/catalog/sandbox/manifest/recovery/backup 根仍位于显式
data root，recovery 使用的 game root 仍必须位于 `<data-dir>/fixtures` canonical 边界。

CLI-1B 的备份/诊断子切片增加 `ReadOnlyBackupAutomation` 与
`ReadOnlyDiagnosticsAutomation`。备份 facade 只读取已 checkpoint 且没有
`hmm.db-wal`/`hmm.db-shm` sidecar 的既有 SQLite：infra 通过 percent-encoded immutable URI、
read-only flags 和 connection-local query-only mode 打开数据库。任一 sidecar 存在都 fail
closed，不尝试读取 live WAL，也不 checkpoint、修复、创建或修改 DB/WAL/SHM，不执行
migration/default seed。该可用性取舍避免普通 SQLite read-only 查询创建 sidecar 或修改 SHM
bytes，但不提供跨进程只读快照锁；需要一致结果的自动化应在桌面端关闭、数据库静止后运行。
Sandbox 的平台注册状态和时钟来自固定 `fixtures/background/status.json`，不会触碰真实 Scheduled
Task。诊断 facade 复用独立的 `DiagnosticsPageSnapshotService`、
`FileSystemTextLogReader` 与只读 `FileSystemAuditLogReader`，只投影受控平台摘要、分类状态和
聚合计数，不返回日志正文、来源文件名、Audit fields 或导出路径。

`hmm-cli` 当前开放 `hmm runtime status` 与
`hmm game status|scan|validate|prerequisites --game mhw`，以及
`hmm install plan|status|recovery scan|recovery preview`、
`hmm backup list|background status` 和 `hmm diagnostics snapshot`，继续使用 `hmm.cli/v1`、单对象
JSON/JSONL、stdout/stderr 和稳定退出码契约。Production 只读取系统 HMM app data 和平台 Steam
discovery，并允许后台状态执行只读平台注册 inspect；Sandbox 只读取显式数据根下的受控
config/state/logs 与 `<data-dir>/fixtures`，其中 Steam root 固定为 `fixtures/steam`。保存的 game
root、VDF library、discovery candidate、install/backup state roots 和日志目录在读取前执行词法与
canonical containment。Production 与 Sandbox 的所有只读命令都不创建 marker，也不签发写
capability。

CLI-2C 落地、CLI-3B（2026-08-24）扩展到 Production 的 `hmm install apply|uninstall|reinstall`
与 `hmm install recovery apply` 使用同一确认协议：未携带完整 `--commit --yes` 时命令仍为
preview；提交时必须消费 5 分钟 opaque lifecycle token，token 的环境标签参与 digest，
production 与 sandbox token 互不通用。`CliLifecycleAutomation` 在构造写侧 runtime 前验证
token（前置纯语法预检，过期/非法 token 不触达任何数据根），runner 取得共享 game/profile
写锁后，再由 configured committer/admission 重建计划或 manifest/recovery facts、重验 token 与
根事实：Sandbox 重验 marker/containment capability；Production 锁内重载已保存配置的游戏根并
要求与锁外记录一致且仍存在，配置漂移 fail closed。Production 数据根仅由操作系统解析，
`--data-dir` 禁令不变。

CLI-4 Slice B/C 在 Sandbox 增加 `hmm install batch plan|apply|result|retry`，并通过批次级 operation
统一支持 install、uninstall 和 reinstall。批量 plan 使用
`BatchPlanService` 生成脱敏 projection 和短期 opaque `previewToken`；apply 先通过不初始化
`HmmRuntime` 的只读 facts service 验证 preview，验证通过后才创建 SQLite batch journal，并在
`seal` 阶段再次读取 facts、验证 token 后持久化 sealed batch。批量 runner 复用
`InstallPlan`、backup、manifest、rollback/recovery、Task/Audit Log 和 game/profile 写锁；
start/retry 的最终 admission 在 SQLite `BEGIN IMMEDIATE` 短事务内验证 batch/attempt/token，检查同一
game/profile 的 `queued/running/stopping` attempt，并原子完成 sealed -> queued。两个独立进程因此
最多一个能取得同 scope 的 batch admission；retry 在竞争失败时只回收仍 sealed、没有 item result
且 verifier 匹配的未执行新 attempt。`result` 不执行 scope reconciliation，只读取调用方明确指定的
batch/attempt，使遗留 active attempt 的诊断结果保持可读。Production 批量已使用独立随机签名凭据
与游戏根复核；桌面确认 automation 和 GUI 数据根一致后，复用 GUI 数据库查询 journal。
同数据库的临时 runtime 与 GUI 共用投影重建协调，清单更新使状态筛选失效；批量 admission
与单项游戏写锁、安装作用域、备份和恢复门禁共同生效。

Slice C 的 runtime 按 sealed operation 路由 facts provider、item executor、runner 和 retry，不让 CLI
循环单项 command。跨 revision reinstall 与 uninstall 复用 T13-03/T13-04 的 app executor；
same-revision Armor target switch 的 preview 使用纯只读 facts，不 materialize staging，也不创建
SQLite、journal、Audit 或 projection。`result` 成功读取 terminal partial 时返回 exit `5`，其他 terminal
状态复用 apply/retry 的稳定退出码；遗留 active attempt 仍可只读查询并返回 exit `0`，但继续阻断同
scope 新写入。

T13-03 已在 `hmm-app` 完成批量卸载 facts provider 与 item executor，并由 T13-05 接入 Sandbox
runtime/CLI、由 T13-06/T13-07 接入窄 Tauri command 与批量前端工作流。provider 只消费 manifest、installed summary、backup 与
install/reinstall recovery，不读取
package/source；共享 target、backup ownership 和 profile 级 recovery 形成不可被 continue 越过的
global blocker。执行仍逐项进入既有 `UninstallTaskRunner` 和同 game/profile 写锁；锁外重验 item facts，
锁内再比较 exact revision 与不落明文的 Mod 级 manifest snapshot digest，后者覆盖 entry set、backup、
installed summary 和 replacement binding，防止同 revision target switch 穿过 TOCTOU 窗口。
`install.uninstall.processing` 只在取得写锁并通过 write admission 后发出，batch 父/子 task 此时原子进入
取消屏障。

T13-04 已在 `hmm-app` 完成批量真正重装 facts provider 与 item executor，并由 T13-05 接入 Sandbox
runtime/CLI、由 T13-06/T13-07 接入窄 Tauri command 与批量前端工作流。跨 revision item 从既有真正重装 preparation 投影
retained/replaced/added/stale、target、
backup、binding 和 prerequisite 事实；封存的是当前 Mod 的稳定摘要，执行前重新 prepare 并比较摘要，
实际 commit 仍消费当次完整 token 并走原有 durable transaction。非重叠前项改变 profile manifest 不会
误判后项 stale；same-revision binding 只分派到既有 retarget runner。rollback succeeded、recovery
required、post-commit/cleanup 和 Audit degradation 依据结构化单项结果分类，不解析展示文本。
runtime 纯只读 retarget facts 装配和批量 uninstall/reinstall CLI contract 已由 T13-05 完成；T13-06
与 T13-07 已完成 Sandbox-only Tauri/typed API 和前端工作流，T13-08 Gate C 已认证。Production 写入
仍保持不可达。

CORE-PREF-01 将 `GamePrerequisiteDecisionProvider` 固定为单项安装/重装的 app-level 单一事实源。
`ImportedModInstallPreflightService`、`ReinstallPreviewService`、桌面 task runner 和
`ReadOnlyInstallAutomation` 复用 runtime 中同一个 provider。preview 和提交前最终重验都在写锁外
读取规则、hash 和配置，返回 `ready | warning | blocked`、stable codes 与 rules version；runner
在获取 game/profile 写锁前立即比较最终 decision 与 preview/token facts。取得写锁后只校验已封存的
plan/token、identity、containment 和当前 manifest/目标状态，不再执行 prerequisite 规则读取或 hash。
blocked 或任何 decision 漂移都在 commit、staging 和游戏目录写入前 fail closed。Tauri、CLI 和
React 只投影该 decision，不重算 MHW:I 规则，也不返回 issue path、自由文本 message 或配置正文。

CLI-2B 在 `hmm-runtime` 增加了 `SandboxWriteCapability`。只有显式 Sandbox 环境可以通过
`RuntimeEnvironment::acquire_sandbox_write_capability` 申请；Production 没有 capability 构造路径。
空 Sandbox 根会在申请时通过 no-follow 目录句柄创建固定 `.hmm-sandbox.json` v1 marker，非空根
必须已经包含完全匹配的 marker。marker 不是授权秘密，不能替代 capability；真正的授权对象字段和
构造器私有、不可序列化，并在存活期间保留打开的根目录句柄、canonical root 和目录身份。
`SandboxWriteRoots` 对本次操作提交的 game、save、backup 根以及（批量 / CLI 沙箱链）app-data 根执行
词法、canonical、symlink/junction/reparse-point containment，返回的 `SandboxWriteAdmission` 绑定原
capability 生命周期。#273 起 GUI 组合用 `game_root_only` 只提交游戏根——GUI 的 app-data 由 Tauri
解析到系统位置、不随沙箱环境迁移，要求它被包含会让 GUI 写入结构性不可通过；批量 / CLI 沙箱链的
数据根就是沙箱根本身，语义不变。写侧可在安全阶段前重新调用 `revalidate`；Windows 通过打开句柄
阻止祖先替换，其他平台在允许替换时通过目录身份变化 fail closed。该能力只由明确接线的 Sandbox
lifecycle composition 消费，不自动开放备份、诊断或 Production 写入。

#275 把「Mod 存储根」（承载 `mod-import/sandboxes/<packageId>/` 的目录）从 app-data 的字面子目录
变成一次性解析的运行时事实：`hmm-runtime::resolve_mod_storage_root` 在 `HmmRuntime::from_builder`
最前读一次 `settings.json`（同一份读取也供日志设置使用），默认 `<app-data>/mod-import`，用户配置
时为该目录本身；`ZipModImportPackagePreparer::new_in_storage_root` / `TaskScopedModImportSandboxLocator::new_in_storage_root`
与 CLI 只读链的 `ContainedReadOnlyModImportSandboxLocator` 都以它为锚点，`results.json`、SQLite、
缩略图、`install/*`、`external-import/*` 仍在 app-data。目录规则（marker、link 链、与游戏根互不包含、
试写探针）由 `hmm-ports::ModStorageDirectoryInspector` 表达、`hmm-infra::FileSystemModStorageDirectoryInspector`
实现，`hmm-app::ModStorageSettingsService` 只组合判定；设置改动重启后生效。库非空时的换根由
`hmm-app::ModStorageMigrationTaskService`（`TaskKind::ModStorageMigration`）编排：`hmm-ports::ModStorageMigrator`
/ `ModStorageMigrationJournalRepository` 表达逐包复制 / 校验 / 删除与 journal 读写，`hmm-infra` 的
`FileSystemModStorageMigrator` / `JsonModStorageMigrationJournalRepository` 实现；`hmm-app::ModStorageWriteGate`
是导入 / 外部导入 / 删除三类沙箱写入者与迁移共用的门闩（任务登记与冻结判定在同一把锁内完成）。
`from_builder` 在解析出存储根之后、任何沙箱读写者出现之前调用 `settle_pending_mod_storage_migration`
收尾或回滚上次进程留下的 journal（切片②）。

CLI lifecycle adapter 复用 `TaskManager` 处理 Ctrl+C。首个 signal 可以在 runtime/task 建立前锁存，
task 出现后请求协作式取消；确认取消时 observer 只发一个 `install.cancelled` terminal。第二个 signal
允许以 130 强制退出，但明确提示调用 recovery/status 重新确认状态；不可抢占 commit 开始后，signal
不能把成功或受控失败伪装成 cancelled。

目标依赖方向：

```text
hmm-tauri -----\
hmm-cli --------+--> hmm-runtime
backup worker --/       |--> hmm-app -------> hmm-ports
                       |       \-----------> hmm-core
                       |--> hmm-infra -----> hmm-ports / hmm-core
                       \--> hmm-games-* ---> hmm-ports / hmm-core
```

`hmm-cli` 不依赖 `hmm-tauri`；`hmm-runtime` 不依赖 Tauri、WebView 或 CLI 参数类型。CLI-3A 在
`hmm-ports` 定义 `CrossProcessWriteAdmission`，由 `hmm-infra` 提供 Windows named mutex 与 Unix
capability-relative advisory file lock 实现。`HmmRuntime::from_builder` 创建唯一 coordinator，并把它
注入桌面 GUI、Sandbox lifecycle CLI、固定 `--once` worker 以及 install/save/background 写服务。

跨进程 scope 固定按 `background-registration-write < save-profile-write < game-profile-write` 获取；
restore 保持 `save -> game -> 进程内 game/profile mutex`，其他 lifecycle 写入在跨进程 game scope 后
再取得既有进程内 mutex。获得 guard 只表示取得执行时隙，不代表授权：InstallPlan、manifest、recovery、
backup、retention、restore transaction、target containment 与 owned Scheduled Task read-back 都必须在
guard 内继续重验。平台对象名只包含稳定 digest，不包含路径、用户名、SID、Steam ID 或 profile 明文。

CLI-3A 不改变 parser command tree。CLI-3B 按 command 复核 capability、token、Audit 与锁内重验
后开放了四条单项 lifecycle 命令的 Production 写入（disposable Windows 真机 gate 另行记录）；
单项 lifecycle 命令在两种环境都复用完整 application service、InstallPlan、backup、manifest、
rollback/recovery、Audit Log 和写锁。`install batch` 的 Production 开放前置 per-installation
secret；backup、diagnostics export、background registration 等其他写命令仍需按各自安全边界
逐项开放。

`hmm-games-rise/`、`hmm-games-wilds/` 和 `hmm-games-common/` 是规划边界，不要求在 MVP 阶段立即创建。只有当对应游戏适配或共享工具真实落地时，才新增 crate，避免空目录和空抽象。

前端按功能拆分：

```text
src/
  app/
  features/
    dashboard/
    mods/
    categories/
    profiles/
    conflicts/
    backups/
    games/
    settings/
  shared/
    api/
    components/
    state/
    types/
```

## 会话缓存与拖拽导入

启动页偏好与最后访问的路由 ID 由 `app/routing` 保存为本地 UI 偏好，设置页通过路由 context 修改，
不与会话预览选项混用。路由初始化只接受已注册且可用的页面，缺失、损坏或不可用的记录回退工作台；
修改偏好不立即跳走当前页，导航提交后记忆最后页面。普通与悬浮侧栏共用唯一导航定义，未接入入口隐藏。

Mod 库的会话缓存由路由之上的 `ModLibrarySessionCacheProvider` 持有。分页、搜索及 profile 槽位
只缓存已完成的目录查询；安装元数据与文件完整性结果分别保存。安装／卸载／重装 API 在 invoke 前登记
应用级写占用，绑定 taskId，终态与迟到启动回复合并；批量 start/retry 持有整个执行 Promise 的占用。
generation 在一组写入开始和全部结束时推进，旧响应不得提交；活跃写期间暂停库查询，结束后自动
与显式同步共用同一个在途请求。同作用域卡片与滚动保留，刷新／写入／查询失败时所有依赖安装事实的
入口关闭，查询错误不自动循环。切换安装作用域不沿用旧状态。

普通安装状态同步只读取「当前页 IDs ∪ 已缓存页 IDs ∪ 写任务目标 IDs」的持久化元数据，目录页不因
安装／卸载失效；导入、删除和元数据编辑仍使目录失效。状态筛选重新查询成员、总数和夹紧页码。
`hmm-app::ModInstallationStateQueryService` 仅依赖 manifest、普通 recovery 和 reinstall transaction
仓储，不读取游戏文件或备份内容。`ModInstallationStateSession` 每次重新读仓储，以每个 scope 的
epoch/revision 给观察排序，并比较前后摘要，包含共享归属变更影响的其他 Mod。它不替代写入准入。
单项终态前、批量每项 executor 返回且尝试记账后发布 `hmm://mod-installation-state`，携带 taskId；
记账或发布失败不伪造玩家文件回滚。前端按 Mod 合并版本，展示版本独立于查询 generation，因此批量
进行中即可更新已完成项。终态轻量补读覆盖全部保留卡片及任务目标，修复漏事件，页面没有目标不能
当作已卸载。空集合不调用 recovery scanner。

显式刷新和恢复中心保留完整性扫描。已知 unknown／repair 等扫描结果不会被普通 manifest 观察清除；
只有较新的扫描可以更新完整性结论，跨写入的扫描结果不得回填。保留不带 gameId 的 manifest-only
查询供批量取得精确 installedRevisionId。库相关查询和批量结果查询在 Tauri blocking worker 中读取
作用域并执行阻塞 I/O；恢复扫描的跨进程准入、锁顺序、哈希和备份读取不变。
Windows 进程检测使用 Tool Help 原生快照，每次写入前重新查询，快照／枚举失败有界重试三次后返回
Unknown；仅枚举成功耗尽才返回 NotRunning。映像名相同但线程数为 0 的条目不算运行（实测残留的进程快照
克隆即此形态，可在游戏退出后滞留数天）；遇到它要继续枚举，同名的活进程仍判运行。
任务进度在 emit 前保存窄的进程内快照，Provider 仅对活跃任务查询该快照补收遗失事件，
未知／失败读取不推断完成。分类响应写回仍匹配发起时的 generation。

拖拽导入由路由之上的 `ModImportDropProvider` 持有会话草稿、已确认批次和串行执行队列。待导入、
进行中与导入记录分别展示；每次确认只消费当前草稿，未选项记为跳过，新增文件确认后按批次排队。
预检请求绑定草稿及条目身份，关闭或移除后迟到的结果不能恢复旧行；后端任务仍按 `taskId` 识别终态。
关闭未提交清单会丢弃草稿；收起进行中视图和隐藏进度通知不取消任务，Mod 管理的固定入口可重开。
取消尚未开始项只移除排队工作，记录为取消，不退回待选清单。结束后发布短通知，成功、失败、取消
与跳过分别计数，失败原因和源包保留降级码仍可查。历史仅保留本次运行最近 50 个结束批次，不淘汰
活跃批次；清除历史不删除 Mod 或归档，不提供跨重启队列恢复。归档预检只在 blocking worker 内执行
I/O 和 RAR 锁等待，调用边界先验证全部路径及最多 100 项的请求上限，不解包、不改变归档安全门禁。

## 多游戏扩展边界

Helsincy Mod Manager 的扩展方式是“一个 app + 多个游戏适配器”，不是“一个游戏复制一套 app”。世界冰原、崛起、荒野的规则代码不能混放在同一个适配器文件或通用核心模块里。

通用流程放在核心和应用层：

- Mod 导入、压缩包安全校验和沙盒解压。
- 预览图提取和基础元数据分析。
- 分类、标签、Profile、任务队列和日志审计。
- `InstallPlan`、`InstallManifest`、冲突检测框架、备份和回滚流程。
- Tauri command、前端 API 封装和通用页面状态。

游戏差异放在独立 adapter：

- 游戏目录识别和启动方式差异。
- `nativePC`、根目录 DLL、loader、前置依赖规则。
- 官方外观、武器、语音替换目标 catalog。
- 存档路径规则、资源编号解析、retarget / 重定向规则。
- 游戏专属 Mod 结构识别和包分析扩展。

应用层只依赖 `GameAdapter` trait 和数据 catalog，不直接依赖 `hmm-games-mhw`、`hmm-games-rise` 或 `hmm-games-wilds` 的具体实现。具体 adapter 只在组合根或注册表中被装配。这样新增 Rise 或 Wilds 时，应新增 adapter crate 并注册能力，而不是修改 MHW:I adapter 来兼容其他游戏。

前端默认使用游戏无关 feature 页面，例如 `features/mods/`、`features/backups/`、`features/replacements/`、`features/settings/`。这些页面通过当前游戏的 capability、dependency rules、replacement catalog 和任务状态来改变展示内容。只有当某个游戏确实需要无法由通用页面表达的专属交互时，才新增 `features/games/<game-id>/` 下的专属 UI。

禁止的耦合方式：

- 在 `hmm-core`、`hmm-app` 或通用前端 feature 中写死 MHW:I 路径、资源编号或前置文件名。
- 在 MHW:I adapter 中加入 Rise / Wilds 的判断分支。
- 前端根据游戏名拼接安装路径或替换目标路径。
- 为每个游戏复制一整套 Mod 管理、备份、任务和设置页面。

## 主要模块

### 游戏发现

游戏目录识别需要支持多种策略：

- 扫描 Steam library
- 扫描正在运行的进程
- 玩家手动选择目录

发现模块返回 `GameInstance`，不能假设游戏只有一个固定路径。

### 游戏启动

启动逻辑由平台和游戏适配器决定：

- 优先通过 Steam 协议启动
- 必要时直接启动游戏 exe
- 后续 Linux / Steam Deck 通过独立平台实现处理

启动前可以检查：

- 是否缺少必要前置
- 当前 profile 是否存在冲突
- 是否有未完成的安装任务
- 游戏目录是否仍然有效

### Mod 导入流水线

导入压缩包不能直接安装，必须先经过安全流水线：

```text
选择压缩包
检查压缩包信息
拒绝危险路径
解压到沙盒缓存目录
分析文件结构
提取并校验预览图
推断 Mod 类型
生成元数据
生成候选安装计划
```

导入器必须防御：

- `../` 路径穿越
- 绝对路径
- 压缩包炸弹
- 不支持或可疑的文件类型
- 伪装图片扩展名
- 大小写不敏感平台上的路径冲突

### 包分析器

包分析器识别 Mod 内容，例如：

- `nativePC` 文件
- 游戏根目录 DLL
- exe 或辅助工具
- INI / JSON / config 文件
- readme 文件
- 预览图片
- 外观、武器、语音替换相关的资源编号

包分析器输出结构化信息，不能把安装规则塞进前端。

### 分类和标签

分类和标签必须支持多对多关系。

默认分类可以包括：

- 外观
- 主角外观
- NPC 外观
- 随从外观
- 武器替换
- 语音替换
- 功能性 Mod
- 武器特效
- 前置
- 工具

玩家必须可以创建自定义分类，并把一个 Mod 放到多个分类或标签下。

### 前置依赖检查

很多怪猎 Mod 需要前置文件或 loader。依赖检查必须数据驱动。

依赖规则的大致形态：

```text
DependencyRule
  id
  display_name
  severity
  detection_rules
```

检测方式可以包括：

- 游戏根目录存在某文件
- `nativePC` 下存在某文件
- 文件 hash 匹配已知值
- 安装清单中存在某个前置 Mod

app 层把 adapter report 归一化为版本化 `GamePrerequisiteDecision`：

- 规则不可用或损坏、目录无效或不可写、存储不可用、检查结果无效为 `blocked`，不得签发计划 token。
- 前置文件缺失、前置配置异常、签名未验证为 `warning`，允许安装和重装。诊断页保留缺失和配置错误的
  原始状态，UI/CLI 不得将警告显示为“预检通过”。
- 只有规则验证完成且没有 issue 才是 `ready`。
- install、true reinstall、retarget staging、Tauri 和 CLI 必须消费同一个 decision；runner 在获取
  写锁前完成最终 provider 重验并比较 status、stable codes 与 rules version，任何漂移都要求重新
  preview。规则读取、配置解析和文件 hash 不得在 game/profile 写锁内执行。

详细诊断 report 可以返回受控相对 issue path；生命周期 decision 只返回聚合 status、stable codes
和 rules version，不传播完整路径、display message 或配置正文。

### 替换目标映射

外观、武器、语音 Mod 经常不是单纯“安装文件”，而是把自定义资源覆盖到官方资源槽位上。管理器必须把这种关系建模为一等概念。

核心模型：

```text
ReplacementTarget
  官方游戏资源槽位
  例如：某套外观、某个部位、某把武器、某个语音槽位

ReplacementBinding
  玩家选择的“Mod 资源 -> 官方目标”的绑定关系

ReplacementBindingSnapshot
  安装计划与 manifest 持久化的稳定绑定事实；包含 Mod/profile/revision 归属和 source/target
  identity/path-family；可选保存版本化 adapter/transformer 聚合事实，不包含 invocation 参数、
  staging/cache/sandbox 路径

ReplacementCatalog
  带稳定版本的游戏目标集合；查询和搜索规则由游戏 adapter 提供

ReplacementAnalysis
  从包内相对路径得到的 source 集合、命中计数和稳定 warning；不访问真实文件系统

RetargetPlan
  为了把 Mod 重定向到目标槽位，需要在 staging 目录执行的纯相对路径改写计划

RetargetAction
  关联 package file identity、source/final relative path、不透明 source/target facts，以及可选的
  有界版本化 content-transform invocation
```

外观替换需要支持：

- 可拆分外观：头、胸、手、腰、脚
- 固定整套外观：联动整套、不可拆分整套
- 未来高级拆分或转换流程，通过插件式 transformer 扩展

重要规则：

- 原始导入的 Mod 包永远只读。
- 包分析和 `RetargetPlan` 生成是纯操作，不携带 cache/sandbox 绝对路径。
- 重定向只发生在 staging 目录。
- `InstallPlan` 与安装清单记录玩家选择的替换绑定快照，并把 adapter/transformer snapshot 纳入
  install plan hash、reinstall token、batch digest 和 recovery identity。
- 冲突检测基于最终目标路径，而不是原始压缩包路径。
- 玩家切换目标时，本质上是卸载旧绑定，再安装新绑定。

插件选择由 `hmm-app::PluginSelectionService` 统一编排，MHW adapter 的 `GamePluginPolicy` 只解析
位置与 PE/DLL 结构；通用 core 不识别 MHW 路径。`hmm-ports::PluginSelectionRepository` 对应 infra 的
受控原子 JSON pending 记录。`PluginSelectionSnapshot` 绑定 profile／Mod／revision 和完整文件摘要，
随 InstallPlan、manifest、重装 token／批量摘要及 recovery 保存 applied 事实。保存选择不修改游戏；
失败回滚恢复旧应用快照。Tauri 只传稳定身份和勾选，UI 在显式打开安装／配置／重定向预览后查询。
详情见 [MHW 资源策略](MHW_RETARGET_RESOURCE_STRATEGY.md#插件选择与安装事务)。

### 安装计划

安装前必须先生成 `InstallPlan`。

当前 `InstallPlan` 模块的已落地能力、未完成边界和后续切片见 [InstallPlan 模块现状](INSTALL_PLAN_STATUS.md)。

计划动作示例：

```text
CopyFile
CreateDirectory
BackupExistingFile
RemoveFile
WriteManifest
```

安装计划负责：

- 将包内容转换成游戏目标路径
- 应用替换目标绑定
- 检测冲突
- 检查前置依赖
- 估算任务量，用于进度展示

### 安装执行器

安装执行器负责真正修改游戏目录。

要求：

- 覆盖文件前必须备份。
- 安装完成后必须写安装清单。
- 失败时尽可能回滚。
- 同一个游戏实例的写入必须串行。
- 记录足够状态，用于崩溃或强制关闭后的恢复扫描。

### 存档备份服务

存档备份模块独立于 Mod 安装模块。

必备能力：

- 手动备份
- 自动备份
- 玩家自选备份目录
- 未选择时使用默认备份目录
- 自动备份时间间隔可配置
- 按数量、时间或空间占用设置保留策略
- 备份清单和 hash 校验

默认备份目录应位于应用数据目录下，而不是游戏目录里。

自动备份的每日/每周计划按系统本地日历解释，UTC instant 继续用于历史、审计和租约。
`hmm-ports::LocalCalendar` 隔离本地日期与钟点解析；`hmm-infra::SystemLocalCalendar` 读取目标日期
的系统时区规则，`hmm-app` 负责星期、窗口和夏令时缺失/重复钟点策略。`hmm-runtime` 向客户端及
headless worker 装配同一实现，前端不预转换 UTC 或承担 due 判断。详见
[自动备份后台保障设计](SAVE_BACKUP_BACKGROUND_AUTOMATION_DESIGN.md#本地日历与时区)。

SAVE-04 在同一备份边界上增加独立的玩家存档恢复事务：来源只能是已持久化的 backup summary +
manifest，前端只提交 game/profile/backup identity、短时 preview token 和确认位。完整 archive、manifest、
hash、相对路径、大小和 containment 校验，以及目标同父目录 staging，都在共享写锁外完成；默认开启的
`PreRestore` 安全备份也在等待锁前落盘。锁内只重读 Profile/backup/game/transaction 短事实、复核 token
和目标/staging 摘要，并通过目录交换执行短提交。失败时优先恢复 rollback sibling，再使用已完成的
pre-restore backup；无法证明原状态时持久化 `RecoveryRequired` 并保留证据。

`pre_restore_backup_enabled` 是 Profile 级持久设置，migration 012 对既有 Profile 默认开启。
`PreRestore` 备份写入独立 `pre-restore/` 子目录，不参与普通数量 retention。恢复事务由独立
`SaveRestoreTransaction` 和 `TaskKind::SaveRestore` 表达，不复用 Mod `InstallPlan` 或安装恢复中心。
目录交换成功后事务先进入非终态 `Committed`，仅在 rollback/failure evidence 收尾成功后才进入终态
`Completed`；收尾失败持久化为 `RecoveryRequired` 并保留可重试 stage，不能把已提交的玩家文件重新标记为
普通失败或回滚。路径预算、组件深度、目录节点和 ZIP/manifest/target digest 校验共用同一安全边界。
恢复任务登记同时持有应用退出 admission scope：主窗口完全退出先原子确认 scope 为空并关闭后续 restore 登记；
queued/running restore 或 scope 状态不可读时，窗口生命周期只允许返回应用或收起至托盘，不能以后台保护
override 绕过。这样 event loop 退出不会在目录交换、rollback 或 evidence 收尾中终止 restore runner。

SAVE-05 在该边界上增加独立 retention 服务和 `features/backups/` 备份中心。Profile retention 同时支持
数量、年龄和可选空间预算；普通 retention 永久排除 `PreRestore`，但空间摘要会计入其占用并在无法安全
收敛时返回 blocked。物理删除前必须先把 intent compare-and-set 为 `RetentionPending`，archive/manifest
通过 capability-relative no-follow 复验后分别删除，最终收敛为 `DeletedByRetention` 或可重试的
`RetentionPartial`。跨 Profile 查询、聚合、备注和账号展示摘要由后端权威服务提供；React 不做 N+1 文件
事实拼装，恢复入口继续复用 SAVE-04 preview/token/task。备份任务、备份末尾 retention、显式整理和恢复任务
在 runtime composition 中共享按 game/profile 的 `SaveProfileMaintenanceScopeRegistry`；恢复从 queued 登记到
terminal 持有该 scope，避免来源通过校验后被 retention 并发删除。该维护 scope 不替代游戏写锁，退出闸门
仍只读取独立的 restore task registry。

### 任务管理器

长耗时操作必须作为后台任务执行：

- 压缩包解压
- 包扫描
- hash 计算
- 冲突分析
- 安装计划生成
- 安装执行
- 存档备份压缩
- 玩家存档恢复准备、提交与回滚收尾

前端通过 Tauri command 启动任务，通过事件接收进度。

## 日志与审计

日志系统是任务管理、错误诊断和高风险文件操作审计的基础设施，详细规则见 [日志与审计设计](LOGGING.md)。

核心要求：

- 后端使用结构化日志，优先记录 `task_id`、`game_id`、`profile_id`、`mod_id`、操作类型、结果和错误分类。
- 前端负责展示任务进度、用户可读错误和诊断导出入口，不直接写核心日志文件。
- 游戏目录写入、覆盖、删除、备份、恢复、manifest 和回滚必须写 Audit Log。
- 日志写入前必须统一脱敏，禁止记录完整本地路径、Steam ID、token、cookie、真实存档内容或第三方 Mod 内容。
- 诊断包只能包含已脱敏日志和配置摘要，不能包含真实存档或真实 Mod 包。
- App/Task/Audit/Debug 共用可配置的 owned-log 总空间预算；预算清理不能删除未知项、诊断包、备份、
  manifest、recovery 或玩家文件，也不能突破 Audit 最低保留窗口。
- 日志预算 settings、维护失败和无法收敛通过稳定 DTO/health code 投影；前端不得自行重建清理顺序或
  获得路径级删除能力。
- Debug Log 默认关闭；用户主动开启后才写入，按 UTC 日文件轮转并保留 7 日。非法事件、原始路径/错误、
  manifest/hash、存档和 Mod 内容必须 fail closed；Debug 类别的读取、保留或预算失败只降低 Debug health，
  不改变安装事实，也不阻断 App/Task/Audit 其他类别。

## 并发模型

并发原则：

```text
读取和准备工作可以并行。
同一个游戏实例的写入必须串行。
```

建议的任务分组：

- CPU pool：hash 和冲突分析
- IO pool：扫描、解压、复制前准备
- Game write queue：每个游戏实例一个串行写入队列
- Database transaction：短事务、明确写入边界
- Event bus：进度和日志事件

采用两阶段执行：

```text
Prepare 阶段
  解压、hash、分析、依赖检查、生成计划
  可并行、可取消、不碰游戏目录

Commit 阶段
  获取游戏写锁
  重新校验当前状态
  备份、复制、删除、写清单
  短时间串行、可恢复
```

不要在持有游戏写锁时做长时间解压或 hash。

## 数据存储

SQLite 存储用户数据和运行状态：

- 游戏实例
- Mod 元数据 overlay、分类和标签
- Profile
- 替换绑定
- 安装清单
- 备份历史
- 存档恢复事务
- 用户设置
- 可删除、可重建的 Mod 库 query projection（不是安装事实）

JSON revision catalog 继续作为已导入 Mod 的权威来源，保存 logical Mod、revision lineage、import provenance 和展示 revision；SQLite projection 只保存查询展示所需的派生列、规范化 key、分类关系和稀疏 profile status。

JSON 或 TOML 还可存储偏规则的数据：

- 默认分类
- 官方替换目标 catalog
- 前置依赖规则
- 存档路径规则
- Mod 类型识别规则
- 备份策略默认值
- 预览图大小、压缩包大小等限制

## 关键领域模型

```text
GameDefinition
  id
  display_name
  adapter_id
  supported_platforms

GameInstance
  id
  game_id
  install_path
  platform
  launcher

ModEntry
  id
  name
  version
  package_ref
  categories
  tags
  dependencies

ModPackage
  id
  archive_path
  extracted_cache_path
  detected_type
  files
  preview_image
  metadata

ReplacementTarget
  id
  game_id
  target_type
  display_name
  aliases
  internal_id
  metadata              # 游戏专属结构化值，core 只透传

ReplacementBinding
  id
  mod_id
  profile_id
  source_id             # 游戏无关、稳定且对 core 不透明
  target_id
  created_at_unix_millis

ReplacementCatalog
  version
  game_id
  targets

InstallPlan
  id
  actions
  conflicts
  dependency_result
  replacement_bindings

InstallManifest
  id
  mod_id
  profile_id
  installed_files
  backups
  hashes
  replacement_bindings
```

## 关键 Traits

```rust
pub trait GameAdapter {
    fn game_id(&self) -> GameId;
    fn detect_instances(&self) -> Result<Vec<GameInstance>>;
    fn analyze_package(&self, package: &ModPackage) -> Result<GamePackageInfo>;
    fn build_install_plan(&self, request: InstallRequest) -> Result<InstallPlan>;
    fn dependency_rules(&self) -> Result<Vec<DependencyRule>>;
}

pub trait ReplacementCatalogProvider {
    fn game_id(&self) -> GameId;
    fn replacement_catalog(&self) -> Result<ReplacementCatalog>;
    fn find_replacement_target(&self, target_id: &ReplacementTargetId) -> Result<ReplacementTarget>;
    fn search_replacement_targets(&self, query: &str) -> Result<Vec<ReplacementTarget>>;
}

pub trait FileSystem {
    fn exists(&self, path: &Path) -> bool;
    fn copy_file(&self, from: &Path, to: &Path) -> Result<()>;
    fn remove_file(&self, path: &Path) -> Result<()>;
    fn create_dir_all(&self, path: &Path) -> Result<()>;
}

pub trait ArchiveExtractor {
    fn inspect(&self, archive: &Path) -> Result<ArchiveInfo>;
    fn extract_to(&self, archive: &Path, target: &Path) -> Result<()>;
}

pub trait ModRepository {
    fn save(&self, mod_entry: &ModEntry) -> Result<()>;
    fn get(&self, id: ModId) -> Result<Option<ModEntry>>;
}
```

当前已落地的首次启动 / 游戏目录配置端口位于 `hmm-ports::game_setup`，由 `hmm-app` 依赖并由 `hmm-infra`、`hmm-games-mhw` 提供实现：

- `GameAdapter`：声明游戏 id、显示名和目录校验规则；MHW:I 的 `MonsterHunterWorld.exe`、`nativePC` 等识别规则属于游戏 adapter。
- `GameDirectoryProbe` / `GameDirectoryProbeFactory`：隔离真实文件系统读取，让应用层只消费探测接口，测试可使用 fake probe。
- `GameConfigRepository`：保存和读取已配置的游戏实例；实现层负责 JSON schema、原子写入和存储错误映射。
- `GameDiscoveryService`：承载 Steam library / 运行进程扫描等发现能力；MVP 阶段允许返回明确的未实现错误。

ARMOR_RETARGET AR1 已在 `hmm-ports::replacement` 落地独立只读 `ReplacementCatalogProvider`；AR2 在
同一模块增加只携带 package file identity/相对路径的窄 `ReplacementAdapter`，没有扩张目录
`GameAdapter`。MHW:I adapter 负责 versioned catalog、Unicode/search normalization、严格
`plNNN_VVVV`/`f_equip` 路径分析和结构化 slot 替换；通用 core 只保存不透明 source/target facts 与
纯 `RetargetPlan`。AR3 已在独立 staging port/infra adapter 中实现受控 batch materialize：先写 sibling
`.partial`，完整成功后原子发布，失败清理；最终 target 进入 `InstallPlan`，原 `PackageFileId`
provenance 保留，binding snapshot 随 plan/manifest/reinstall recovery 原子保存。Tauri/frontend wiring
已由 AR4 通过四个窄 command 和 feature-local typed API 接入；Mod 管理的“MOD 文件重定向”
打开独立悬浮窗口，单源／多源共用目标选择、文件预览与固定操作栏，不展示 Mod 预览图。
前端只提交 game/Mod/profile/target/layer identity，首次
retarget install 继续走 task id、game/profile 写锁、Audit Log、backup、manifest 和 rollback/recovery
链路，并对 installed/unsafe/unknown 状态 fail closed。AR5 在同一入口增加两个窄 command：后端从
manifest 解析 installed revision，同 revision 且 target 确实变化时复用真正重装事务原子替换旧
entry/binding，重启后恢复新 target，最终卸载仍由 manifest 驱动恢复首次 Armor 安装前 baseline。
分析响应可按 profile 从可信 manifest 附带唯一稳定 `installedTargetId`，供前端标记当前 target 并禁用
同目标切换；不暴露 binding、revision、路径或 manifest 内容。该链路的自动化与受控 UI 已实现；
修复当前 target 呈现缺陷后的最终 artifact 已在全新 disposable Windows Sandbox 完成首次 retarget
安装、真正重装 target switch、两次重启恢复和 manifest 卸载 exact baseline 纵向复验，Gate B 已
标记为 `certified`。

CAT-01 在 `hmm-games-mhw` 增加独立的 equipment candidate schema/validator 治理层。候选数据先经过
严格 serde shape、`InstallTargetPath` 相对路径安全校验、MHW path-family/资源身份、SHA-256 stable ID、
localization/alias 去重与 provenance/licensing 门禁；只有显式 `bundled_eligible` 的输入才允许在后续
独立提交生成 runtime artifact。该层是只读开发工具，不改变现有 bundled armor seed、replacement
port、InstallPlan 或真实文件事务。完整规则见[装备 Catalog 候选数据治理](EQUIPMENT_CATALOG_GOVERNANCE.md)。

WR-01 已冻结独立 Weapon 边界；WR-02A 已在 `hmm-games-mhw` 落地 14 类 family/part registry、
`nativePC/wp/<family>/<main-id>` resource/model path parser、source closure，以及只解析调用方内存 JSON 的
versioned catalog-source validator。它复用 CAT-01 stable ID，并对未知 family/part、不完整 MOD3/MRL3 pair、
多 source、混合 payload 和大小写碰撞 fail closed；没有 production catalog provider、bundled weapon 数据、
文件系统 I/O 或可执行 `RetargetPlan`。WR-03A 已在同一 game adapter 内加入有界 MOD3/MRL3 preflight、
JAMCRC material pair compatibility、安全 game-resource reference parser 和
`mhw.weapon.mrl3-texture-path.v1` 纯字节 transformer；公开投影只含版本、聚合计数、role 与确定性 digest，
不返回路径、offset、material name 或 binary 内容。WR-03B 已在通用 core 增加有界、版本化 transformer
invocation/adapter facts，在 ports 增加精确 id/version registry，并由 infra 在 sibling `.partial` 中完成
source/dependency/output/mapping digest 重验、contained 写入和原子发布。final target 继续进入既有
InstallPlan/conflict/backup/manifest/rollback/recovery 链；facts 同时进入 plan/token/batch identity，
manifest/recovery 重启后保留，Audit 只记录稳定 identity/version 与聚合计数。runtime 只注册 transformer，
没有增加第二个 MHW adapter、production weapon catalog、Tauri/UI 或 Production 写入。WR-04 在此基础上
注册单一 MHW 聚合 replacement adapter/catalog：Production 分支保持 Armor-only；只有显式 GUI Sandbox
environment 同时启用两个完全人工 weapon target 与全生命周期 root admission。app 层通过受限 package
content reader 构造 content-aware plan，infra 继续负责 package-file containment，game adapter 负责
256 MiB 单文件上限和 MOD3/MRL3 语义。Tauri target 查询要求 `modId` 并在后端按 source type/path-family
过滤；前端只显示稳定类型、internal id、动作数、冲突和 prerequisite，不解析或展示 `nativePC/wp`。
最终 artifact 已在 disposable Windows Sandbox 完成 `one001` 安装、重启、`one002` true reinstall
target switch、再次重启、manifest 卸载与 10 文件/316 bytes exact baseline；manifest/recovery/staging
归零，light/dark/system 响应式 smoke 通过，WR-04 Gate D 于 2026-08-06 标记为 `certified`。该认证不
改变 Production Armor-only composition，也不解除 WR-02B 的 catalog provenance/licensing 门禁。
正式契约见 [MHW:I 武器重定向设计](WEAPON_RETARGET_DESIGN.md)。

Tauri command 只负责参数解析、DTO 转换和调用应用用例，不直接判断某个游戏目录是否有效，也不直接承担配置文件读写细节。

## MVP 范围

第一版应包含：

- MHW:I 游戏目录识别和手动选择
- Mod 压缩包导入和安全校验
- 预览图提取和校验
- 分类和标签管理
- 基础前置依赖检查
- 安装 / 卸载 / 安装清单
- 基于最终路径的冲突检测
- 手动存档备份
- 一键启动游戏

## 后续范围

MVP 之后再加入：

- 外观、武器、语音替换目标选择
- Profile
- 自动存档备份
- 高级回滚和恢复 UI
- 任务队列 UI
- Linux / Steam Deck 实验性打包和社区测试
