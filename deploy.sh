#!/bin/bash
# 福彩3D预测站点 - Cloudflare Pages 部署脚本
# 用法:
#   ./deploy.sh          # 仅同步数据并构建public
#   ./deploy.sh --push   # 同步数据后推送git(触发Cloudflare Pages自动构建)
#   ./deploy.sh --wrangler # 同步数据后直接 wrangler pages deploy（含 KV 数据初始化）

set -e
cd "$(dirname "$0")"

echo "==> 1/3 同步数据到部署目录"
python3 tools/auto_fetch.py --once

echo "==> 2/3 校验数据"
LATEST_PERIOD=$(python3 - << 'EOF'
import json
r = json.load(open('data/all_history.json'))
p = json.load(open('public/data/all_history.json'))
assert r == p, "根目录与部署目录数据不一致"
print(f"{len(r)}|{r[0]['period']}={r[0]['number']}")
EOF
)
echo "   OK: ${LATEST_PERIOD} 条数据一致"

if [ "$1" == "--wrangler" ]; then
    echo "==> 3/4 初始化 KV 数据（若为空）"
    # 用 wrangler kv key get 检测是否存在，不存在则上传全量数据
    EXISTING=$(npx wrangler kv key get --binding FC3D_KV "fc3d_history" --preview 2>/dev/null || echo "")
    if [ -z "$EXISTING" ]; then
        echo "   KV 为空，上传初始数据..."
        npx wrangler kv key put --binding FC3D_KV "fc3d_history" --path public/data/all_history.json 2>/dev/null || \
        echo "   !!! KV 上传失败。请先在 Cloudflare Dashboard 创建 KV namespace，并将 ID 填入 wrangler.toml"
    else
        echo "   KV 已有数据，跳过初始化（定时任务会自动增量更新）"
    fi
    echo "==> 4/4 wrangler pages deploy"
    npx wrangler pages deploy public --project-name fc3d-predictor
elif [ "$1" == "--push" ]; then
    echo "==> 3/3 git push (触发 Cloudflare Pages 自动构建)"
    git add public/data/all_history.json data/all_history.json data/3d_history.csv
    git commit -m "chore: 同步彩票历史数据 ${LATEST_PERIOD}" || true
    git push
else
    echo "==> 3/3 完成。推送 git 或使用 --wrangler 部署。"
fi
