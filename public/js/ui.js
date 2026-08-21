// ==================== UI更新模块 ====================
// 包含：所有UI更新函数

// ==================== 标签页切换 ====================
function switchTab(tabName) {
    document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach(el => el.classList.remove('active'));
    document.getElementById(tabName).classList.add('active');
    document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');

    if (tabName === 'history') {
        renderHistoryTable();
    }
}

// ==================== 彩票类型切换 ====================
function switchType(type) {
    currentType = type;
    document.querySelectorAll('.lottery-btn').forEach(el => el.classList.remove('active'));
    document.querySelector(`[data-type="${type}"]`).classList.add('active');

    const result = doPrediction(type);
    updatePredictionUI(result, type);
}

// ==================== 预测结果UI更新 ====================
function updatePredictionUI(result, type) {
    if (!result) {
        document.getElementById('predictionResult').innerHTML = `
            <div class="empty-state">
                <div class="icon">📊</div>
                <p>暂无3D历史数据</p>
                <p style="font-size:0.9rem;margin-top:8px;">请先导入历史数据</p>
            </div>
        `;
        return;
    }

    const container = document.getElementById('predictionResult');
    container.innerHTML = `
        <div class="result-row">
            <div class="result-label">金胆</div>
            <div class="result-value">
                <div class="num-ball gold">${result.gold}</div>
            </div>
        </div>
        <div class="result-row">
            <div class="result-label">银胆</div>
            <div class="result-value">
                <div class="num-ball silver">${result.silver}</div>
            </div>
        </div>
        <div class="result-row">
            <div class="result-label">五码</div>
            <div class="result-value">
                ${result.top5.map(n => `<div class="num-ball">${n}</div>`).join('')}
            </div>
        </div>
        <div class="result-row">
            <div class="result-label">位置码</div>
            <div class="result-value" style="flex-direction:column;gap:8px;">
                <div style="display:flex;align-items:center;gap:8px;">
                    <span style="width:40px;color:var(--text-muted);">位1</span>
                    ${result.wuxiao.pos1.map(n => `<div class="num-ball">${n}</div>`).join('')}
                </div>
                <div style="display:flex;align-items:center;gap:8px;">
                    <span style="width:40px;color:var(--text-muted);">位2</span>
                    ${result.wuxiao.pos2.map(n => `<div class="num-ball">${n}</div>`).join('')}
                </div>
                <div style="display:flex;align-items:center;gap:8px;">
                    <span style="width:40px;color:var(--text-muted);">位3</span>
                    ${result.wuxiao.pos3.map(n => `<div class="num-ball">${n}</div>`).join('')}
                </div>
            </div>
        </div>
        <div class="result-row">
            <div class="result-label">四注</div>
            <div class="result-value" style="flex-direction:column;gap:8px;">
                ${result.bets.map((b, i) => `
                    <div class="bet-number">
                        <span style="color:var(--text-muted);margin-right:8px;">注${i+1}</span>
                        ${b.split('').join(' ')}
                    </div>
                `).join('')}
            </div>
        </div>
        <div class="result-row">
            <div class="result-label">和值</div>
            <div class="result-value">
                ${result.sums.map(s => `<div class="sum-box">${s}</div>`).join('')}
            </div>
        </div>
        <p style="text-align:center;color:var(--text-muted);font-size:0.85rem;margin-top:16px;">
            基于最近 ${result.historyCount} 期数据分析
        </p>
    `;

    // 更新遗漏值
    updateMissGrid(result.miss);

    // 更新334断组
    updateDuanVisual(result.duan);

    // 更新对码法
    const duimaHistory = LotteryData[type];
    const duima = analyzeDuima(duimaHistory);
    const duimaStability = checkStability(duimaHistory, 'duima');
    updateDuimaVisual(duima, duimaStability);

    // 更新和值尾分解
    const sumtail = analyzeSumTail(duimaHistory);
    const sumtailStability = checkStability(duimaHistory, 'sumtail');
    updateSumTailVisual(sumtail, sumtailStability);

    // 更新组合分解
    updateCombinedVisual(duimaHistory);

    // 更新每位置双杀码
    updateKill2Visual(duimaHistory);

    // 更新10组推荐号码
    updateTop10UI(duimaHistory);
}

// ==================== 10组推荐号码UI更新 ====================
function updateTop10UI(history) {
    const grid = document.getElementById('top10Grid');
    const issueEl = document.getElementById('top10-issue');
    const descEl = document.getElementById('top10-desc');

    if (!history || history.length < 10) {
        grid.innerHTML = '<p style="color:var(--text-muted);text-align:center;padding:20px;">暂无足够历史数据</p>';
        issueEl.textContent = '';
        descEl.textContent = '-';
        return;
    }

    const picks = generateTop10(history);
    issueEl.textContent = '预测期：' + (nextPeriod(history) || '-');

    grid.innerHTML = picks.map((p, i) => `
        <div class="top10-item">
            <div class="top10-no">${i + 1}</div>
            <div class="top10-num">${p.num.split('').join(' ')}</div>
            <div class="top10-sum">和值 ${p.sum} · ${p.reasons ? p.reasons.join('/') : ''}</div>
        </div>
    `).join('');

    descEl.textContent = `按金银胆、位置频率、和值、334断组、对码分解、和值尾分解等规则综合评分排序，并排除杀码数字`;
}

// ==================== 每位置双杀码UI更新 ====================
function updateKill2Visual(history) {
    if (history.length < 30) {
        document.getElementById('kill2-bai').textContent = '-';
        document.getElementById('kill2-shi').textContent = '-';
        document.getElementById('kill2-ge').textContent = '-';
        document.getElementById('kill2-bai-2').textContent = '';
        document.getElementById('kill2-shi-2').textContent = '';
        document.getElementById('kill2-ge-2').textContent = '';
        document.getElementById('kill2-bai-rate').textContent = '';
        document.getElementById('kill2-shi-rate').textContent = '';
        document.getElementById('kill2-ge-rate').textContent = '';
        document.getElementById('kill2-method').textContent = '-';
        document.getElementById('kill2-stability').textContent = '';
        return;
    }

    const dual = computeDualKills(history);
    const backtest = backtestKill2(history, 30);
    const backtest1 = backtestKill1(history, 30);
    const detail = backtestKill2Detail(history, 100);
    const dualBt = backtestDualKills(history, 100);

    document.getElementById('kill2-issue').textContent = '预测期：' + (nextPeriod(history) || '-');

    if (dual) {
        document.getElementById('kill2-bai').textContent = dual.k1.bai;
        document.getElementById('kill2-shi').textContent = dual.k1.shi;
        document.getElementById('kill2-ge').textContent = dual.k1.ge;
        document.getElementById('kill2-bai-2').textContent = 'kill2 ' + dual.k2.bai;
        document.getElementById('kill2-shi-2').textContent = 'kill2 ' + dual.k2.shi;
        document.getElementById('kill2-ge-2').textContent = 'kill2 ' + dual.k2.ge;
    } else {
        const kills = computeKill2(history[0].num1 + history[0].num2 + history[0].num3);
        if (kills) {
            document.getElementById('kill2-bai').textContent = kills.bai;
            document.getElementById('kill2-shi').textContent = kills.shi;
            document.getElementById('kill2-ge').textContent = kills.ge;
        }
        document.getElementById('kill2-bai-2').textContent = '';
        document.getElementById('kill2-shi-2').textContent = '';
        document.getElementById('kill2-ge-2').textContent = '';
    }

    if (backtest.total > 0) {
        document.getElementById('kill2-bai-rate').textContent =
            'K1 ' + backtest1.bai + '% · K2 ' + backtest.bai + '%';
        document.getElementById('kill2-shi-rate').textContent =
            'K1 ' + backtest1.shi + '% · K2 ' + backtest.shi + '%';
        document.getElementById('kill2-ge-rate').textContent =
            'K1 ' + backtest1.ge + '% · K2 ' + backtest.ge + '%';
    }

    // 近100期统计
    document.getElementById('kill2-bai-100').textContent = dualBt.total ? dualBt.bai + '%' : '-';
    document.getElementById('kill2-shi-100').textContent = dualBt.total ? dualBt.shi + '%' : '-';
    document.getElementById('kill2-ge-100').textContent = dualBt.total ? dualBt.ge + '%' : '-';
    document.getElementById('kill2-all-100').textContent = dualBt.total ? dualBt.rate + '%' : '-';

    const stabilityEl = document.getElementById('kill2-stability');
    if (backtest.total > 0) {
        const dualAvg = dualBt.total ? (dualBt.bai + dualBt.shi + dualBt.ge) / 3 : 0;
        if (dualAvg >= 80) {
            stabilityEl.innerHTML = `<span style="color:var(--success);">[OK] 100期组合位率 ${Math.round(dualAvg)}%</span>`;
        } else {
            stabilityEl.innerHTML = `<span style="color:var(--warning);">[WARN] 100期组合位率 ${Math.round(dualAvg)}%</span>`;
        }
    } else {
        stabilityEl.textContent = '';
    }

    document.getElementById('kill2-method').textContent =
        `K1=V8决策树(和值尾×跨度30节点最冷码) · K2公式: 百=(b-跨度+9)%10 · 十=(s-中位数+5)%10 · 个=(g²+|b-g|)%10`;

    // 渲染回测明细表
    renderKill2DetailTable(detail);
}

// 渲染 kill2 回测明细表（含 kill1 决策树双杀码）
function renderKill2DetailTable(detail) {
    const tbody = document.getElementById('kill2-detail-body');
    if (!detail || detail.rows.length === 0) {
        tbody.innerHTML = '<tr><td colspan="10">暂无数据</td></tr>';
        return;
    }

    const history = window.LotteryData && LotteryData['3d'] ? LotteryData['3d'] : [];

    tbody.innerHTML = detail.rows.map((r, idx) => {
        // rows 顺序与 history 索引一致（idx 对应 history[idx]），用 idx+1 起构建 kill1
        const k1h = history.slice(idx + 1);
        const k1 = k1h.length >= 30 ? computeKill1(k1h) : null;
        const ck2 = r.kills;
        const okBai = k1 && parseInt(r.resultNum[0]) !== k1.bai && parseInt(r.resultNum[0]) !== ck2.bai;
        const okShi = k1 && parseInt(r.resultNum[1]) !== k1.shi && parseInt(r.resultNum[1]) !== ck2.shi;
        const okGe = k1 && parseInt(r.resultNum[2]) !== k1.ge && parseInt(r.resultNum[2]) !== ck2.ge;
        const okAll = okBai && okShi && okGe;

        return `
        <tr>
            <td>${r.period}</td>
            <td>${r.date}</td>
            <td style="color:var(--accent-1);font-weight:bold;">${r.resultNum}</td>
            <td class="kill-nums ${okBai ? 'ok' : 'bad'}">${k1 ? k1.bai : '-'}</td>
            <td class="kill-nums ${okBai ? 'ok' : 'bad'}">${ck2.bai}</td>
            <td class="kill-nums ${okShi ? 'ok' : 'bad'}">${k1 ? k1.shi : '-'}</td>
            <td class="kill-nums ${okShi ? 'ok' : 'bad'}">${ck2.shi}</td>
            <td class="kill-nums ${okGe ? 'ok' : 'bad'}">${k1 ? k1.ge : '-'}</td>
            <td class="kill-nums ${okGe ? 'ok' : 'bad'}">${ck2.ge}</td>
            <td class="${okAll ? 'all-ok' : 'all-bad'}">${okAll ? '✅' : '❌'}</td>
        </tr>
        `;
    }).join('');
}

// 切换回测明细显隐
function toggleKill2Detail() {
    const detail = document.getElementById('kill2-detail');
    const toggle = document.querySelector('.detail-toggle');
    const isHidden = detail.style.display === 'none';
    detail.style.display = isHidden ? 'block' : 'none';
    if (isHidden) {
        toggle.classList.add('open');
        document.getElementById('kill2-toggle-arrow').textContent = '▴';
    } else {
        toggle.classList.remove('open');
        document.getElementById('kill2-toggle-arrow').textContent = '▾';
    }
}

// ==================== 334断组UI更新 ====================
function updateDuanVisual(duan) {
    document.getElementById('duan-group4').textContent = duan ? duan.g4 : '-';
    document.getElementById('duan-group3a').textContent = duan ? duan.g3a : '-';
    document.getElementById('duan-group3b').textContent = duan ? duan.g3b : '-';
    document.getElementById('duan-method').textContent = duan ? duan.method : '-';

    const stabilityEl = document.getElementById('duan-stability');
    if (duan && duan.rate > 0) {
        if (duan.stable) {
            stabilityEl.innerHTML = `<span style="color:var(--success);">[OK] 30期 ${duan.rate}%</span>`;
        } else {
            stabilityEl.innerHTML = `<span style="color:var(--warning);">[WARN] 30期 ${duan.rate}%</span>`;
        }
    } else {
        stabilityEl.textContent = '';
    }
}

// ==================== 分解式UI更新 ====================
function updateDuimaVisual(duima, stability) {
    document.getElementById('duima-group-a').textContent = duima ? duima.duimaGroup : '-';
    document.getElementById('duima-group-b').textContent = duima ? duima.remainingGroup : '-';

    const stabilityEl = document.getElementById('duima-stability');
    if (stability && stability.total > 0) {
        if (stability.stable) {
            stabilityEl.innerHTML = `<span style="color:var(--success);">[OK] 30期 ${stability.rate}%</span>`;
        } else {
            stabilityEl.innerHTML = `<span style="color:var(--warning);">[WARN] 30期 ${stability.rate}%</span>`;
        }
    } else {
        stabilityEl.textContent = '';
    }
}

function updateSumTailVisual(sumtail, stability) {
    document.getElementById('sumtail-group-a').textContent = sumtail ? sumtail.group4 : '-';
    document.getElementById('sumtail-group-b').textContent = sumtail ? sumtail.group6 : '-';
    document.getElementById('sumtail-sum').textContent = sumtail ? `和尾: ${sumtail.sumTail}` : '和尾: -';

    const stabilityEl = document.getElementById('sumtail-stability');
    if (stability && stability.total > 0) {
        if (stability.stable) {
            stabilityEl.innerHTML = `<span style="color:var(--success);">[OK] 30期 ${stability.rate}%</span>`;
        } else {
            stabilityEl.innerHTML = `<span style="color:var(--warning);">[WARN] 30期 ${stability.rate}%</span>`;
        }
    } else {
        stabilityEl.textContent = '';
    }
}

function updateCombinedVisual(history) {
    if (history.length < 2) {
        document.getElementById('combined-intersection').textContent = '-';
        document.getElementById('combined-remaining').textContent = '-';
        return;
    }

    const lastNum = history[0].num1 + history[0].num2 + history[0].num3;
    const { duimaGroup } = getDuimaGroup(lastNum);
    const { group4, group6 } = getSumTailGroup(lastNum);

    // 交集
    const intersection = Array.from(new Set(duimaGroup.split('').filter(d => group4.includes(d)))).sort().join('');
    document.getElementById('combined-intersection').textContent = intersection || '无';

    // 稳定度检查
    const duimaStability = checkStability(history, 'duima');
    const sumtailStability = checkStability(history, 'sumtail');
    const combinedStability = checkStability(history, 'combined');

    // 确定推荐方法
    let recommendedMethod = 'combined';
    let recommendedGroup = intersection;
    let recommendDesc = '';

    if (!duimaStability.stable && !sumtailStability.stable) {
        if (duimaStability.rate > sumtailStability.rate) {
            recommendedMethod = 'duima';
            recommendedGroup = duimaGroup;
            recommendDesc = `[WARN] 两种方法都不稳定，对码法正确率更高(${duimaStability.rate}%)，仅供参考`;
        } else {
            recommendedMethod = 'sumtail';
            recommendedGroup = group4;
            recommendDesc = `[WARN] 两种方法都不稳定，和值尾分解正确率更高(${sumtailStability.rate}%)，仅供参考`;
        }
    } else if (!duimaStability.stable) {
        recommendedMethod = 'sumtail';
        recommendedGroup = group4;
        recommendDesc = `[WARN] 对码法不稳定(${duimaStability.rate}%)，使用和值尾分解(${sumtailStability.rate}%)`;
    } else if (!sumtailStability.stable) {
        recommendedMethod = 'duima';
        recommendedGroup = duimaGroup;
        recommendDesc = `[WARN] 和值尾分解不稳定(${sumtailStability.rate}%)，使用对码法(${duimaStability.rate}%)`;
    } else {
        recommendDesc = `两种方法都稳定，使用交集进行推荐`;
    }

    // 剩余
    const remaining = Array.from(new Set('0123456789'.split('').filter(d => !recommendedGroup.includes(d)))).sort().join('');
    document.getElementById('combined-remaining').textContent = remaining;
    document.getElementById('combined-desc').textContent = recommendDesc;

    // 稳定度显示
    const stabilityEl = document.getElementById('combined-stability');
    const displayRate = recommendedMethod === 'combined' ? combinedStability.rate :
                        recommendedMethod === 'duima' ? duimaStability.rate : sumtailStability.rate;
    const isStable = recommendedMethod === 'combined' ? combinedStability.stable :
                    recommendedMethod === 'duima' ? duimaStability.stable : sumtailStability.stable;

    if (combinedStability.total > 0) {
        if (isStable) {
            stabilityEl.innerHTML = `<span style="color:var(--success);">[OK] 30期 ${displayRate}%</span>`;
        } else {
            stabilityEl.innerHTML = `<span style="color:var(--warning);">[WARN] 30期 ${displayRate}%</span>`;
        }
    } else {
        stabilityEl.textContent = '';
    }
}

// ==================== 遗漏值UI更新 ====================
function updateMissGrid(miss) {
    const container = document.getElementById('missGrid');
    const avgMiss = Object.values(miss).reduce((a, b) => a + b, 0) / 10;

    container.innerHTML = Object.entries(miss).map(([num, m]) => {
        let className = 'miss-item';
        if (m === 0) className += ' hot';
        else if (m > avgMiss * 1.5) className += ' warning';
        else if (m < avgMiss * 0.5) className += ' cold';

        return `
            <div class="${className}">
                <div class="num">${num}</div>
                <div class="miss">遗漏 ${m}</div>
            </div>
        `;
    }).join('');
}

// ==================== 历史表格 ====================
function renderHistoryTable(filter = '', typeFilter = 'all') {
    const tbody = document.getElementById('historyTableBody');
    let history = [...LotteryData['3d']];

    if (typeFilter !== 'all') {
        history = history.filter(h => h.type === typeFilter);
    }

    if (filter) {
        history = history.filter(h => h.period.includes(filter));
    }

    history.sort((a, b) => b.period.localeCompare(a.period));
    history = history.slice(0, 100);

    tbody.innerHTML = history.map(item => `
        <tr>
            <td>${item.period}</td>
            <td>3D</td>
            <td style="color:var(--accent-1);font-weight:bold;">${item.num1} ${item.num2} ${item.num3}</td>
            <td>${item.sum}</td>
            <td>${item.date}</td>
            <td><button class="btn-outline" onclick="addToFavorite('${item.period}')">⭐</button></td>
        </tr>
    `).join('');
}

function searchHistory() {
    const filter = document.getElementById('searchInput').value;
    renderHistoryTable(filter, 'all');
}

function addToFavorite(period) {
    if (!favorites.includes(period)) {
        favorites.push(period);
        localStorage.setItem('lotteryFavorites', JSON.stringify(favorites));
        alert('已添加到收藏');
    }
}

// 导出UI模块
window.switchTab = switchTab;
window.switchType = switchType;
window.updatePredictionUI = updatePredictionUI;
window.updateDuanVisual = updateDuanVisual;
window.updateDuimaVisual = updateDuimaVisual;
window.updateSumTailVisual = updateSumTailVisual;
window.updateCombinedVisual = updateCombinedVisual;
window.updateKill2Visual = updateKill2Visual;
window.renderKill2DetailTable = renderKill2DetailTable;
window.toggleKill2Detail = toggleKill2Detail;
window.updateMissGrid = updateMissGrid;
window.renderHistoryTable = renderHistoryTable;
window.searchHistory = searchHistory;
window.updateTop10UI = updateTop10UI;
window.addToFavorite = addToFavorite;