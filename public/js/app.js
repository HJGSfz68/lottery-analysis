// ==================== 主程序入口 ====================
// 负责初始化和协调各模块

// 重新加载并重算预测（仅当出现新期号时）
function refreshPrediction() {
    const current = LotteryData['3d'] || [];
    const prevPeriod = current.length > 0 ? current[0].period : '';

    loadServerData().then(hasNewData => {
        if (!hasNewData) return;
        const latest = LotteryData['3d'] || [];
        const latestPeriod = latest.length > 0 ? latest[0].period : '';
        // 没有新期号则不重算（避免10分钟一次无意义刷新）
        if (prevPeriod && latestPeriod === prevPeriod) return;

        const result = doPrediction(currentType);
        updatePredictionUI(result, currentType);
        if (typeof renderHistoryTable === 'function') {
            renderHistoryTable();
        }
    });
}

// 定时轮询：后端 auto_fetch.py 每天中国时间24点自动拉取官方数据，
// 前端每10分钟检查 all_history.json，检测到新期号后自动重新推测下一期
function startAutoRefresh() {
    setInterval(refreshPrediction, 10 * 60 * 1000);
}

// 初始化
function init() {
    // 加载本地数据
    loadHistory();

    // 加载收藏
    const savedFav = localStorage.getItem('lotteryFavorites');
    if (savedFav) {
        try {
            favorites = JSON.parse(savedFav);
        } catch (e) {
            favorites = [];
        }
    }

    // 初始化遗漏值网格
    const missGrid = document.getElementById('missGrid');
    missGrid.innerHTML = Array.from({length: 10}, (_, i) => `
        <div class="miss-item">
            <div class="num">${i}</div>
            <div class="miss">-</div>
        </div>
    `).join('');

    // 立即用本地数据初始化UI（和原始版本一致）
    const result = doPrediction(currentType);
    if (result) {
        updatePredictionUI(result, currentType);
    }

    // 异步从服务器加载最新数据
    refreshPrediction();

    // 启动定时轮询自动刷新
    startAutoRefresh();

    // 初始化标签页点击事件
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            switchTab(btn.dataset.tab);
        });
    });

    // 初始化搜索历史
    renderHistoryTable();

    // 更新时间显示
    const timestamp = new Date().toLocaleString('zh-CN');
    lastUpdateTime = timestamp;
    document.getElementById('updateTime').textContent = '🕐 更新时间: ' + timestamp;
}

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', init);