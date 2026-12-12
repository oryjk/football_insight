# Football Insight 项目上下文（Single Source of Truth）

> 最后更新：2026-12-12（基线提交：`e96ab3a`）
> 本文件为新会话启动时的单一项目上下文入口；各子模块细则见对应目录 `AGENTS.md` 与根目录 `DEPLOYMENT.md`。

---

## 1. 仓库结构与子项目关系

本项目为**单个 Git Monorepo**（无嵌套子 `.git` 仓库）：
- 仓库路径：`/home/betalpha/projects/football_insight`
- 远端地址：`git@github.com:oryjk/football_insight.git`（默认主干直推 `main`）

| 子项目目录 | 技术栈 | 职责 | 联动关系 |
| --- | --- | --- | --- |
| `sina_csl_scraper/` | Python 3.13 + uv + Playwright | 抓取新浪中超数据、中超官网赛程对账、雷速角球补全、球队洞察预计算（`f_i_team_insights`）、每日电报采集与 Edge TTS 语音、德转身价同步、头像上传 MinIO | 运行于 `local233` crontab，直写 `peiqian` 生产 PostgreSQL `football_data` 与 MinIO |
| `football_insight_service_backend_rs/` | Rust + Axum + SQLx + PostgreSQL（六边形架构） | 对外只读足球数据/洞察 API、账号与会员支付、公众号 webhook、抢票/换座/排阵/总监等业务写入、小程序审核版本登记（`mini_review`）、对外只读 MCP 服务、Admin API | 读/写 `peiqian` 生产库 `football_data`；生产跑在 `peiqian:8092`（Docker），本地联调跑在 `local233:18092` |
| `football_insight_mini/` | uni-app + Vue 3 + TypeScript + Bun | 微信小程序（主端，AppID `wxc61da17a97f6eb1b`）+ H5 编译 | 仅消费 Rust 后端 API（生产经 `oryjk.cn:18443/football-api/v1` 及多入口容灾） |
| `football_insight_h5/` | Vite + Vue 3 + TypeScript + Bun | 面向小程序 `web-view` 嵌入的纯 H5 页（当前为换座位页） | 复用后端 API；通过 URL `?token=` 透传或测试登录鉴权 |
| `football_insight_admin_web/` | React 19 + Vite + TS + Bun + Tailwind v4 + shadcn/ui | 纯前端管理后台（会员商品、购买记录、审核豁免、管理员设置等） | 仅调用 `/api/v1/admin/**`；内网发布于 `http://172.16.60.233/football-admin/` |
| `football_insight_admin_android/` | Kotlin + Jetpack Compose + Material 3 | 原生 Android 管理端 | **已暂停迭代**；保留代码，无明确要求不修改/构建/发布 |

### 数据与线上流量链路

```text
新浪 / 中超官网 / 雷速 / 德转 / 新闻源
  -> sina_csl_scraper (local233 crontab)
  -> PostgreSQL football_data (peiqian, f_i_* 表) + MinIO
  -> football_insight_service_backend_rs (peiqian Docker :8092)
  -> 前端消费：
     - 小程序 API: https://oryjk.cn:18443/football-api/v1 -> jd (117.72.164.211, oryjk-https18443 -> nginx-server) -> WG -> peiqian (10.8.10.2:8092/api/)
     - H5 / web-view / 公众号 webhook / MCP: https://match.oryjk.cn -> local109 (119.4.52.204) -> jd nginx-server -> WG -> peiqian (10.8.10.2:8092)
       （/football/ 静态资源由 jd 本地直接提供；jd 备用后端容器不在流量路径上）
```

---

## 2. 已完成核心模块与当前上线状态

### 核心业务域（后端 `src/` + 小程序 `src/pages/`）
- **联赛与洞察**：实时脉冲 / 轮次复盘（现算轮次积分榜）、积分榜/球队榜/球员榜、最近赛果与进球条、球队贡献洞察（进球/助攻/失球预计算）、战术与转会视图、赛前展望（`match_outlook`）、对外公开只读 MCP（`POST https://match.oryjk.cn/api/v1/mcp`）。
- **每日电报（`daily_topics`）**：每天一期快讯（国内人事变动 / 国际五大联赛关注名单 / 中国留洋），每小时增量追加 + Edge TTS `zh-CN-YunyangNeural` 语音合成。
- **抢票与球场服务**：抢票盯盘（`ticket_watch`、最佳盯盘时段离线统计、回流订阅与海报分享）、换座位（`seat_swap`，含独立 H5）、排阵/阵容共享社区（`lineup`）、球队板（`team_board`）、赛季回顾（`season_recap`）、学生服务（`student`）、支持/助威（`support`）。
- **我来当总监（`director`）**：中超阵容评估、引援方案规划与分享码；已完成新浪年龄回填与德转中超实时身价/生日/合同抓取（活跃球员身价覆盖 `433 / 507`，85.4%）。
- **账号、公众号、支付与运营**：邀请码/手机/微信登录与 JWT、公众号 webhook（关注发码、AI 关键词自动回复、关键词 `8` 转发 strategy-shelf 邀请码签发）、虚拟支付/会员商品（`payment`）、获客来源归因、页面编排（`page_layout`）、审核版本登记与审核豁免（`mini_review`）。

### 当前各端运行 / 发版状态（2026-12-12 核验）
- **生产后端（`peiqian`）**：Docker 容器 `football-insight-service-backend-rs:e96ab3a` 运行中且 `healthy`（已与 `main` HEAD 对齐）。
- **本地开发后端（`local233`）**：`football-insight-local-backend.service` 运行中（`172.16.60.233:18092`，通过 SSH 隧道直连生产 `football_data`）。
- **微信小程序（`football_insight_mini`）**：当前登记版本 `1.1.10`（`versionCode: 10110`），含三生产源容灾路由；登记库状态为 `is_reviewing: true`（正在审核）。
- **Web 管理后台（`football_insight_admin_web`）**：已发布至 `http://172.16.60.233/football-admin/`（API 前缀 `/football-admin/api/v1/admin/` 代理至本地 `18092`）。
- **定时抓取任务（`local233` 用户 crontab）**：
  - `* * * * *`：`auto_sync_latest.sh`（新浪实时赛果/积分榜/洞察 + 雷速角球）
  - `30 3 * * *`：`sync_avatars_daily.sh`（头像同步）
  - `45 3 * * *`：`sync_squads_daily.sh`（新浪大名单同步）
  - `0 7-23 * * *`：`update_daily_topics.sh --scheduled`（每日电报采集与语音）
  - `15 4 * * 1`：`sync_transfermarkt_weekly.sh`（每周一中超德转身价实时同步）

---

## 3. 常用命令与关键踩坑点

### 本地启动、测试与发布
```bash
# 1. 本地后端 + Redis（固定 18092，连接生产库；改后端代码后必须重启再验证）
./deploy/local-test/up.sh       # 编译并重启 football-insight-local-backend.service + Redis
./deploy/local-test/down.sh     # 停止

# 2. 后端检查 / 测试 / 迁移（有 migrations/*.sql 改动时提交推送前先跑迁移）
cd football_insight_service_backend_rs
cargo check && cargo test
cargo run --bin run_migrations

# 3. 后端生产发布（peiqian）：务必在 local233 构建镜像后 docker save | gzip | ssh peiqian 载入
./deploy_peiqian_from_local233.sh   # 或按 DEPLOYMENT.md 手动构建导入；切勿在 peiqian 本机 docker build

# 4. 小程序校验、提交与体验版上传（默认在 local233 执行）
cd football_insight_mini
bun run type-check && bun run check:boundaries   # 涉及逻辑改动时补跑 bun test
# 提交推送 origin/main 后再上传（一律加 --robot 2 才进体验版）：
bun run mp:release -- --robot 2 --desc "本次变更说明"
# 涉及跨端通用组件或 H5 时，push 后验证：bun run build:h5

# 5. Web 管理后台开发与内网发布
cd football_insight_admin_web && bun test && bun run build
bash deploy/deploy-admin-web-local233.sh

# 6. 抓取器测试与手动执行
cd sina_csl_scraper
uv run pytest
uv run sina-csl-scraper scrape --season 2026 --write-db
uv run sina-csl-scraper sync-director-transfermarkt --live --leagues csl --write-db
```

### 关键踩坑点（必读）
1. **生产数据直连警告**：`local233:18092` 后端与 Web 管理后台直连生产 `football_data`，严禁拿生产商品或真实用户做创建/删除测试。
2. **禁止在 `peiqian` 本机 `docker build`**：`peiqian` 拉基础镜像极慢会卡死，必须在 `local233` 构建后通过 `docker save | gzip | ssh peiqian` 导入；部署脚本不会自动跑迁移，迁移需用新镜像内的 `/usr/local/bin/run_migrations` 显式执行。
3. **抢票/回流统一统计口径**：所有余票/回流统计一律以 `sale_start_at + 10 minutes` 起算；缺 `sale_start_at` 必须报错或跳过，禁止退化为全量统计。
4. **小程序审核版本号**：严禁手改 `src/manifest.json` 的 `versionName`，由 `f_i_mini_review_statuses` 登记库通过 `mp:release` 统一分配；微信过审后务必调 `PUT /api/v1/mini-review/review-status` 置 `is_reviewing=false`（否则一直复用旧版本号）。
5. **mp-weixin 编译与布局陷阱**：
   - 运行时 Vue 组件必须直接从 `.vue` 文件导入，禁止通过 barrel 二次导出（会导致 `usingComponents` 缺失）。
   - 不要用 `custom-class` / 宿主节点 `class` 覆盖自定义组件内部样式；弹框锁滚动统一在页面入口使用 `<page-meta :page-style>`。
   - Vite/esbuild 目标保持 `es2017` 且禁用 `miniprogram-ci` 的 `es7/enhance`，防止分包注入缺失的 `regeneratorValues` 导致真机报错。
6. **Git 与协作约定**：默认直推 `main`；所有 AI Agent 提交信息必须带身份标识（如 `[gemini]`、`[codex]`）；`sina_csl_scraper` 的 cron 直接跑工作目录代码，未提交改动会即时影响定时任务。

---

## 4. 待办事项与下一步计划

### 开放 GitHub Issues（`oryjk/football_insight`）
- **#1** `【我来当总监】二期：sina_csl_scraper 接入 K 联赛与外部引援候选池每日自动更新`
- **#2** `【我来当总监】球员身价、年龄与合同到期数据补齐及定期更新机制`（中超部分已完成实时抓取 + 每周一 04:15 自动同步；剩余 K1/J1/五大联赛候选池待跟进）
- **#3** `【发版待办】生产 peiqian 应用 20261119150000 迁移并部署「我来当总监」身价/年龄/合同后端`（后端已部署至 `e96ab3a`，需核实 `_sqlx_migrations` 中 `20261119150000` 已落库后关闭）

### 其他跟进项
- 小程序 `1.1.10` 微信审核通过后，通过后台/脚本更新 `mini_review` 状态为 `approved`（`is_reviewing=false`）。
- 若后续确认无外部旧服务依赖 `match.oryjk.cn:82`，可评估将 `match.oryjk.cn` A 记录从 `local109`（`119.4.52.204`）直切 `jd`（`117.72.164.211`），简化链路并取消双份证书同步。
- 本地仓库残留较多历史特性分支（`codex/*`、`feat/sheet-close-icon`），可在确认无用后按需清理。
