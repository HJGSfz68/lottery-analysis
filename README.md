# 福彩3D 预测系统

福彩3D 预测系统，基于历史数据的统计分析与多模块评分。

## 功能

- **预测推荐**：综合多模块评分生成五码推荐、金银胆、四注号、和值预测
- **杀码**：`kill1` 决策树（和值尾×跨度档位30节点最冷码）+ 双杀合并
- **遗漏分析**：位置遗漏值网格
- **334断组 / 对码 / 和值尾 / 组合分解**：多维度可视化分析
- **历史数据**：查询历史开奖记录（4727期）
- **回测验证**：验证各模块预测命中率
- **自动更新**：每日中国时间 24 点自动拉取官方开奖数据

## 目录结构

```
├── public/                  # Cloudflare Pages 部署目录
│   ├── index.html           # 主页面（资源带 ?v= 版本参数）
│   ├── index.modular.html   # 模块化版主页
│   ├── functions/           # Pages Functions
│   │   ├── __scheduled.js   # Cron 定时拉取开奖数据（写入 KV）
│   │   └── api/data.js      # GET /api/data 返回完整数据（no-store）
│   ├── css/style.css        # 样式
│   ├── js/                  # 前端逻辑
│   │   ├── data.js          # 数据加载（fetch all_history.json）
│   │   ├── predict.js       # 预测算法
│   │   ├── fenjie.js        # 组合分解
│   │   ├── duan334.js       # 334断组
│   │   ├── kill.js          # 杀码决策树
│   │   ├── backtest.js      # 回测
│   │   ├── ui.js            # UI渲染
│   │   └── app.js           # 入口（含定时轮询自动刷新）
│   └── data/all_history.json # 历史开奖数据
├── data/                    # 数据源（脚本维护）
│   ├── all_history.json
│   ├── 3d_history.csv
│   └── auto_fetch.log
├── tools/                   # Python 工具（不部署）
│   └── auto_fetch.py        # 每日自动拉取脚本
├── deploy.sh                # 部署脚本
└── wrangler.toml            # Cloudflare Pages 配置
```

## 部署到 GitHub Pages（推荐）

GitHub Pages + GitHub Actions 全自动方案：定时拉取数据 → 提交回仓库 → 自动触发部署，无需任何本地操作。

### 数据自动更新（GitHub Actions）

- `.github/workflows/daily_update.yml`：每天 UTC 16:00（北京时间 24:00 / 次日 00:00）运行 `tools/auto_fetch.py --once`，从中彩网拉取最新开奖数据，增量合并（按期号去重、保留全部历史），提交 `data/` 与 `public/data/all_history.json` 变更回仓库；无新数据时自动跳过空提交。
- `.github/workflows/deploy-pages.yml`：main 分支推送后自动构建 `public/` 目录并部署到 GitHub Pages。
- 两个 workflow 联动：每日数据更新 push → 自动触发 Pages 重新部署，全链路闭环。
- 前端 `app.js` 每 10 分钟轮询数据文件，检测到新期号自动重新预测；`api/data` 在 GitHub Pages 上返回 404，前端自动回退到静态 `data/all_history.json`（即最新部署数据）。

### 首次部署步骤

1. 把仓库推送到 GitHub（分支 `main`）
2. 仓库 Settings → Pages → Source 选择 **GitHub Actions**
3. 手动运行一次 Daily Lottery Update workflow（Actions 页 → Run workflow），或等待每日定时触发
4. 数据更新后自动触发 Pages 部署，站点上线

## 部署到 Cloudflare Pages（可选）

如需同时部署到 Cloudflare，项目也支持 Cloudflare Pages Functions + KV 方案（数据拉取在 Cloudflare 端完成）。见 `public/functions/` 与 `wrangler.toml`。GitHub 方案部署后非必需。

### 方式一：wrangler CLI（推荐）

```bash
# 安装 wrangler
npm install -g wrangler

# 登录
wrangler login

# 创建 KV namespace（一次性）
wrangler kv namespace create FC3D_KV
# 把输出的 id 填入 wrangler.toml 的 [[kv_namespaces]]

# 部署（自动初始化 KV 数据）
./deploy.sh --wrangler
```

### 方式二：Git 集成（自动构建）

1. 推送仓库到 GitHub/GitLab
2. Cloudflare Pages 创建项目，连接仓库
3. 构建命令留空，输出目录填 `public`
4. 在 Dashboard 的 Pages 项目 → Settings → Functions 中配置 Cron 触发器 `0 16 * * *`，并绑定 KV namespace `FC3D_KV`
5. 推送即自动部署

### 本地 Python 脚本（可选）

`tools/auto_fetch.py` 仍可用作本地数据拉取（中国时区每日 00:00-00:10 触发），同步 `data/` 与 `public/data/`。部署到 Cloudflare 后非必需。

## 重要提示

彩票是完全随机事件，历史数据统计只能提供参考，不能真正预测未来。请理性购彩。
