# Football Insight Workspace Guide

本目录下是一个已上线运行的足球数据产品（线上入口 `match.oryjk.cn`，部署拓扑见下方「当前部署约定」），前端架构参考了报名系统项目。当前是 monorepo，包含 6 个子项目：

- `football_insight_service_backend_rs`
  - Rust + Axum + SQLx + PostgreSQL
  - 负责读库、对外提供 API
- `football_insight_mini`
  - uni-app + Vue 3 + TypeScript + Bun
  - 负责微信小程序，并支持编译为 H5
- `football_insight_h5`
  - Vite + Vue 3 + TypeScript + Bun（纯 H5，不依赖 uni-app）
  - 面向小程序 web-view 嵌入场景的独立 H5 页面，当前有换座位页
  - 鉴权：URL `?token=` 透传（web-view 场景）或后端 H5 测试登录白名单
  - 纯函数与类型移植自 `football_insight_mini`（`src/pages/seat-swap/helpers.ts`、`src/utils/stadiumRegions.ts`），后端 API 不变
- `football_insight_admin_android`
  - Kotlin + Jetpack Compose + Material 3
  - 原生 Android 管理端，只调用后端 `src/admin` 模块的 `/api/v1/admin/**` Admin API
- `football_insight_admin_web`
  - React 19 + Vite + TypeScript + Bun + Tailwind v4 + shadcn/ui
  - 独立纯前端后台，复用现有 Admin JWT；首个菜单为会员商品管理
  - 设计与技术规范沿用 `betalpha-admin/admin-frontend`，仅通过 `/api/v1/admin/**` 读写数据
  - local233 内网入口：`http://172.16.60.233/football-admin/`；专属 API 前缀 `/football-admin/api/v1/admin/` 由主机网关转到本地 Cargo 后端 18092
  - 此后端连接生产 `football_data`，商品写操作即时生效；不要使用生产商品做创建/删除测试
- `sina_csl_scraper`
  - Python + uv
  - 负责抓取新浪体育移动端数据、上传头像、写入 PostgreSQL

## 当前产品方向

产品定位是“足球数据洞察”，不是报名系统后台。

当前已经落地的核心链路：

- 新浪接口
  -> Python scraper
  -> PostgreSQL `football_data`
  -> Rust API
  -> 小程序 / H5 前端

关于“洞察 / 归因 / 贡献”这条链路，当前必须记住：

- 进球贡献、助攻贡献、失球贡献的计算放在 `sina_csl_scraper`
- 不是前端请求时现算，也不是 Rust 后端现算
- scraper 每次同步后会按“球队维度”预计算
- 结果会写入 `f_i_team_insights`
- Rust 后端当前只负责读取 `f_i_team_insights` 并通过 `/api/v1/live/team-insights` 返回给前端

## 当前数据库

- PostgreSQL
- database: `football_data`
- 表前缀统一为 `f_i_`，代表 `football_insight`

## 统计口径

- 所有抢票、余票、回流相关统计，统一只统计“抢票开始后 10 分钟之后”的数据
- 前端、后端、抓取器如需按比赛统计库存/回流，都必须使用 `sale_start_at + 10 minutes` 作为起算时间
- 如果某场比赛缺少 `sale_start_at`，必须报错或跳过该统计入口；不要默默改成全量统计

## 当前部署约定

- 线上域名与流量路径：
  - 小程序 API：`https://oryjk.cn:18443/football-api/v1`。`oryjk.cn` 的 A 记录直指 `jd`（`117.72.164.211`），由 `jd` 的 `oryjk-https18443` 容器（18443 TCP stream 透传至同机 `nginx-server:443`）匹配 `location /football-api/`，经 WireGuard 直接反代到 `peiqian`（`10.8.10.2:8092/api/`），**不经过 `local109`**。
  - H5 / web-view / 公众号 webhook：`match.oryjk.cn` 的 A 记录指向 `local109`，经 `local109` 转发到 `jd` 的 `nginx-server`；`jd` 将 `/api/v1/`、`/football/wechat/webhook` 经 WireGuard 反代到 `peiqian`（`10.8.10.2:8092`），`/football/` 静态资源由 `jd` 本地直接服务。旧小程序、web-view 和公众号 HTTPS webhook 仍依赖公网 443。
- 真正承接线上 API / 公众号 webhook 流量的后端是 `peiqian` 上的 Docker 容器；发版 `peiqian` 即对线上生效。jd 上也保留一个后端容器但不在流量路径上（备用，无需每次同步发版）
- 「最佳盯盘时段」离线统计在 `peiqian` 以独立镜像、独立容器和 systemd timer 运行，不改动 monitor 抢票容器；部署、验证和回滚见 `DEPLOYMENT.md`「最佳盯盘时段（离线统计）部署」
- 生产数据库 `football-data-postgres` 运行在 `peiqian`；后端迁移在 `peiqian` 上用本次新镜像里的 `/usr/local/bin/run_migrations` 应用（`docker run --rm --network host --env-file <生产 env> --entrypoint /usr/local/bin/run_migrations <新镜像>`，迁移在编译时嵌入，不依赖 peiqian 源码；`_sqlx_migrations` 表记账；命令见 `DEPLOYMENT.md`「3. 数据库迁移」），部署脚本不会自动跑迁移
- 今日话题自动采集与正文/语音更新在 local233 用户 crontab 运行：每天北京时间 07:00–22:30 每半小时检查，23:00 截止自动执行；入口 `sina_csl_scraper/update_daily_topics.sh --scheduled`。无新文章或失败保留已发布内容。
- 德转（Transfermarkt）中超球员身价自动同步在 local233 用户 crontab 运行：每周一北京时间 04:15 执行；入口 `sina_csl_scraper/sync_transfermarkt_weekly.sh`（`--live --leagues csl --write-db`），日志位于 `sina_csl_scraper/transfermarkt_sync.log`。
- 生产 monorepo 目录：`/root/projects/football_insight`
- 后端项目目录：`/root/projects/football_insight/football_insight_service_backend_rs`
- 前端静态目录：`/root/docker_data/nginx/html/football/`
- 后端生产优先使用 Docker 容器部署：`football-insight-service-backend-rs`
- systemd unit `football-insight.service` 保留为备用部署方式，不是当前首选
- Nginx 在 Docker 中运行
- `match.oryjk.cn` 的 TLS 证书更换：在本地 Mac 执行 `bash deploy/renew-jd-nginx-ssl.sh [证书目录]`；证书已下载到 `~/Downloads` 时可省略参数，脚本会自动选最新的 `*_match.oryjk.cn_nginx` 目录。脚本会校验证书私钥配对/有效期，备份旧证书到 `ssl.bak.<时间戳>`，`nginx -t` 通过后 reload 并回读线上证书验证

修改 `jd` 上 Nginx 时必须注意：

- 只改 football 相关路径
- 不要动其他服务配置
- 如果发现路由冲突，先告诉用户，不要直接改

## 微信相关现状

- 公众号消息推送 webhook 已接通
- `subscribe` 事件会生成邀请码并被动回复
- 当前个人主体公众号不适合作为 H5 OAuth 登录入口
- 如要稳定支持微信网页授权登录，需要“已认证服务号”

所以当前稳定登录方式应优先使用：

- 邀请码注册
- 手机号密码登录

## 开发约定

- 日常开发不需要新建或切换特性分支，默认直接在 `main` 分支上进行开发；若改动包含数据库迁移（`migrations/*.sql`），提交推送前必须先执行 `cd football_insight_service_backend_rs && cargo run --bin run_migrations` 完成迁移并验证；每次修改完成并通过相应验证后，默认直接在 `main` 提交并推送（`git push`），不要只停留在本地提交（用户明确要求切分支或暂不推送时除外）。每次修改小程序（`football_insight_mini`）提交推送后，默认执行 `bun run mp:release -- --robot 2 --desc "本次变更说明"` 上传体验版小程序（用户明确要求暂不上传时除外）；后端生产部署仍按用户指令执行。
- **Git 提交必须携带 Agent 身份标识**：以后所有 AI Agent 执行 `git commit` 时，提交信息必须明确标注提交方 Agent（如 `[gemini]`、`[codex]` 或 `[kimi]`，例如 `feat(mini): ... [gemini]`），严禁不带 Agent 标识直接提交，以便追溯变更来源与责任归属。
- 小程序（`football_insight_mini`）遵循「**轻量必要校验 → 立即 `commit + push` → 再上传体验版（及按需 `build:h5`）**」的节奏，避免重复构建卡住开发者工具通过 `dev:mp-weixin:sync` 拉取代码：
  - `git push` 前仅执行 `bun run type-check` 与 `bun run check:boundaries`（纯 UI/文案/样式微调不补测试；涉及逻辑、状态、路由或接口改动时补跑相关 `bun test`），**不在 `push` 前预先运行 `MINI_REVIEW_SKIP=1 bun run build:mp-weixin` 和 `bun run build:h5`**（仅当新增分包页面/自定义组件引用需要确认编译注册时例外先跑 `build:mp-weixin`）。
  - 通过后立即 `commit + push` 到 `origin/main`，然后再运行 `bun run mp:release -- --robot 2 --desc "本次变更说明"`（内部会自动执行边界检查、生产构建与组件注册检查并上传）；涉及跨端通用组件或 H5 时在 `push` 后验证 `bun run build:h5`。
- local233 后端统一用 `cargo run --bin football_insight_service_backend_rs`，固定端口 `18092`。常驻开发服务 `football-insight-local-backend.service` 由用户级 systemd 托管该命令；仓库根目录 `./deploy/local-test/up.sh` 先编译再重启，`down.sh` 停止后端与 Redis。前台调试先停止该用户服务；开发启动不自动执行数据库迁移。小程序、H5 和 Web 后台统一连接 `172.16.60.233:18092`，不再另建 18095 验证实例。生产 peiqian 仍按现有 Docker 约定部署。
- **待办与二期事项统一使用 GitHub Issues 维护**：开发过程中产生的后续待办、二期扩展项、未自动化的数据脚本或遗留跟进项，不再只停留在聊天或零散文档中，统一在 `oryjk/football_insight` 仓库创建 GitHub Issue 跟踪（写清背景、触发条件与落地方案）。
- 安卓管理端 `football_insight_admin_android` 暂停迭代更新。后端、Web 后台、小程序和 H5 的开发不默认同步修改、构建或发布安卓项目；保留现有安卓代码。仅在用户明确要求安卓相关改动或恢复安卓迭代时再开展对应工作。
- 前端必须使用 `bun`
- 后端用 `cargo`
- scraper 用 `uv`
- 任何 `.env`、密钥、证书都不要提交到 git
- 只要修改了后端代码，本地验证前必须重启本地后端进程；不要在旧进程上直接验证新代码行为
- 回报状态时要明确区分：
  - 本地后端已重启
  - 生产后端未部署/未重启
  - 生产后端已部署并重启

## 常用命令

### 后端

```bash
cd football_insight_service_backend_rs
cargo test
cargo run
```

**生产部署脚本**：
- `./deploy_jd_docker.sh` — Docker 方式（out109 build → Harbor → jd 拉镜像）
- `./deploy_peiqian_docker.sh` — Docker 方式（peiqian 本机 build + 本地镜像直接运行，不推 Harbor；自动清理只保留最近 10 个镜像；git 走 peiqian clash 代理）
  - **镜像一律在 local233 构建，不要在 peiqian 上 `docker build`**：peiqian 拉基础镜像极慢（实测约 200KB/秒，会卡死）。做法：local233 `docker build` 后 `docker save <tag> | gzip | ssh peiqian 'gunzip | docker load'`，再在 peiqian 用该脚本里的 `docker run` 参数重启容器（`--network host`、`--env-file /root/projects/football_insight/football-insight-service-backend-rs.env`、`-e PORT=8092`、日志卷），保留上一个镜像 tag 便于回滚。不要直接运行此脚本
- `bash deploy/deploy-backend-docker.sh` — 旧 Docker 脚本，默认部署到 jd
- `bash deploy/deploy-backend-binary.sh` — systemd 方式（jd 上 cargo build --release → systemctl restart）
- 生产默认用 Docker 方式，systemd 为备用

### 前端

```bash
cd football_insight_mini
bun install
bun run dev:h5
bun run build:h5
bun run dev:mp-weixin
bun run build:mp-weixin
```

**小程序发版与审核版本号**：默认在 local233（Ubuntu，`/home/betalpha/projects/football_insight/football_insight_mini`）直接执行 `bun run mp:release -- --robot 2 --desc "本次变更说明"`（构建 + 向生产后端 mini-review 登记库申请版本号 + `miniprogram-ci` 上传），无需连接 Mac 或 peiqian。local233 已配置上传私钥 `private.<appid>.key` 与 `.env.ci.local`，均为 0600 权限且被 Git 忽略；登记地址使用 `https://oryjk.cn:18443/football-api/v1`，不可照搬 peiqian 的回环地址。发版前先把全部业务改动提交推送，从干净 main 构建。上传一律加 `--robot 2`：robot 2 上传后才是微信后台的「体验版」，用于测试和最终提审；不加参数默认 robot 1，只会出现在开发版，用户看不到。peiqian 保留为备用上传环境。审核版本号由后端 `f_i_mini_review_statuses` 登记库统一分配，不要手动改 `manifest.json` 的 `versionName`；指定版本用 `MINI_PROGRAM_VERSION=x.y.z`，离线构建用 `MINI_REVIEW_SKIP=1`。完整步骤见 `football_insight_mini/README.md` 的「微信小程序发布」一节。

### 抓取器

```bash
cd sina_csl_scraper
uv run pytest
uv run sina-csl-scraper scrape --season 2026 --write-db
```

## 优先检查项

如果新开窗口接手这个项目，先看：

1. 本文件
2. `README.md`
3. `DEPLOYMENT.md`
4. 各子项目 README
