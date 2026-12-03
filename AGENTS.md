# AGENTS.md — tinypng-gui

面向 AI 编码代理的架构约束与上下文索引。修改前先定位对应权威来源，保持跨平台（macOS / Windows）兼容与 `tinypng-cli` 行为一致。

## 上下文指针

- **需求、设计与任务清单**：查阅 `openspec/changes/`（当前为 `openspec/changes/init-tinypng-gui/`）及归档后的 `openspec/specs/`；变更后执行 `npm run spec:validate`。
- **CLI 行为对齐基准**：核对 TinyPNG 请求协议、glob、`.gitignore`、`parseSize` 或 `.tinypng-cache.json` 细节时，查阅同级仓库 `../tinypng-cli/src/index.js` 与 `../tinypng-cli/AGENTS.md`。
- **分组提交规则**：查阅 `.commit-grouped.json`。

## 架构与边界

本仓库为独立 Git 仓库（Tauri v2 Rust 后端 + React/TypeScript/Tailwind v4/shadcn 前端），**不依赖外部 Node 运行时或 `../tinypng-cli` 相对路径**。

- `src-tauri/src/core/` — 纯 Rust 领域核心（`size`、`glob`、`gitignore`、`cache`、`scanner`、`compressor`）。不依赖 `tauri::AppHandle` 或窗口对象，确保 `cargo test` 可离线独立运行，并通过可注入的压缩函数支持离线单元测试。
- `src-tauri/src/commands.rs` 与 `src-tauri/src/models.rs` — Tauri IPC 命令边界与 `serde(rename_all = "camelCase")` 契约；外部入参在此校验。
- `src-tauri/src/lib.rs` — 注册插件（`dialog`、`opener`）、托管运行态与白名单化自定义协议 `tinypng-preview`（配合前端 `convertFileSrc(path, "tinypng-preview")` 兼容 macOS 与 Windows，仅放行当前会话已登记的输入/输出路径，越权返回 HTTP 403）。
- `src-tauri/capabilities/default.json` — 遵循最小权限原则，仅开启实际使用的 Tauri 权限。
- `src/` — React + Tailwind CSS v4 + Radix/shadcn 经典工作台界面。所有原生文件操作、扫描、压缩与持久化通过 `src/lib/tauri.ts` 调用后端命令；修改 IPC 字段时同步更新 `src-tauri/src/models.rs` 与 `src/types/tinypng.ts`。

## 跨平台与 `tinypng-cli` 对齐约束

### 与 `tinypng-cli` 必须一致
- **支持格式**：`.avif`、`.webp`、`.png`、`.jpg`、`.jpeg`（大小写不敏感）。
- **TinyPNG 协议**：POST 原始图片字节流至 `https://tinypng.com/backend/opt/shrink`，携带随机 `X-Forwarded-For` 与 Chrome `User-Agent`；仅当 `(1 - output.ratio) * 100 > minCompressRate` 时下载并落盘；下载先写入 `<target>.tinypng-<pid>-<timestamp>.tmp`，关闭文件句柄后原子 `rename`，出错或取消立即删除临时文件。
- **重试与并发**：默认 `concurrents: 6`、`retries: 3`、`timeout: 30000`，重试退避 `500 * (attempt + 1)` ms；单张失败不中断整批任务。
- **缓存与忽略**：`.tinypng-cache.json` 写出 v1 格式 `{ version: 1, md5: string[], updatedAt }` 且兼容读取旧版顶层数组格式；默认启用 `.gitignore`，且 `.git/` 始终忽略。

### GUI 与跨平台专属约束
- **路径归一化**：所有 glob、`.gitignore`、`relativePath` 计算统一将 Windows `\` 转为 `/`；关闭临时文件句柄后再 `rename`，避免 Windows 文件锁冲突。
- **显式 `baseDir`**：扫描、相对 glob、`.gitignore`、`.tinypng-cache.json` 与 `outputDir` 目录结构保持均以各拖入来源的 `baseDir` 为基准，不依赖进程当前工作目录。
- **安全默认输出**：默认 `outputMode: "output-dir"`，仅在用户显式切至 `overwrite` 时覆盖原图并在 UI 显示明显警示。
- **两阶段与可取消**：先扫描预览（返回 `ready`/`skipped` 与具体 `skipReason`），再并发压缩；支持 `CancellationToken` 实时中止与仅重试失败项。

## 验证命令

- 前端类型检查与构建：`npm run typecheck`、`npm run build`
- Rust 检查与单元测试：`npm run test:rust`（或 `cargo check --manifest-path src-tauri/Cargo.toml`）
- 规范校验：`npm run spec:validate`
- 桌面联调与打包：`npm run tauri:dev`、`npm run tauri:build`
- 禁止修改 `../tinypng-cli/tests/fixtures/` 中的共享测试图片。
