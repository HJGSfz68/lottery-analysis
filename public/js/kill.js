// ==================== 每位置双杀码模块 ====================
// kill2：独立算术公式
// 百位 = (b - span + 9) % 10
// 十位 = (s - mid + 5) % 10
// 个位 = (g² + |b - g|) % 10
// 其中 b/s/g 为百/十/个位数字，span 为跨度(max-min)，mid 为中位数

// 计算 kill2 每位置杀码
function computeKill2(numStr) {
    if (!numStr || numStr.length < 3) return null;

    const b = parseInt(numStr[0]);
    const s = parseInt(numStr[1]);
    const g = parseInt(numStr[2]);

    const sorted = [b, s, g].sort((a, b) => a - b);
    const span = sorted[2] - sorted[0];
    const mid = sorted[1];

    return {
        bai: (b - span + 9) % 10,
        shi: (s - mid + 5) % 10,
        ge: (g * g + Math.abs(b - g)) % 10
    };
}

// ==================== kill1：V8 条件决策树 ====================
// 特征1：和值尾 st(0-9)     特征2：跨度档位 spanCat(0=0-2, 1=3-5, 2=6-9)
// 共 10*3=30 个叶子节点，每个叶子统计历史"下期各位数字出现频次"，
// 取频次最低的数字作为该位置杀码（最冷数字）。
function getKill1TreeKey(numStr) {
    if (!numStr || numStr.length < 3) return -1;
    const b = parseInt(numStr[0]);
    const s = parseInt(numStr[1]);
    const g = parseInt(numStr[2]);
    const sorted = [b, s, g].sort((a, b) => a - b);
    const span = sorted[2] - sorted[0];
    const st = (b + s + g) % 10;
    const spanCat = span >= 6 ? 2 : (span >= 3 ? 1 : 0);
    return st * 3 + spanCat;
}

// 从历史构建决策树：返回 { key -> [[10频次]x3位置] }
function buildKill1Tree(history) {
    const tree = {};
    for (let i = 0; i < history.length - 1; i++) {
        const prevNum = history[i].num1 + history[i].num2 + history[i].num3;
        const nextNum = history[i + 1].num1 + history[i + 1].num2 + history[i + 1].num3;
        const key = getKill1TreeKey(prevNum);
        if (key < 0) continue;
        if (!tree[key]) {
            tree[key] = [new Array(10).fill(0), new Array(10).fill(0), new Array(10).fill(0)];
        }
        for (let p = 0; p < 3; p++) {
            tree[key][p][parseInt(nextNum[p])]++;
        }
    }
    return tree;
}

// 用决策树计算 kill1（用最新一期号码）
function computeKill1(history) {
    if (!history || history.length < 30) return null;
    const lastNum = history[0].num1 + history[0].num2 + history[0].num3;
    const key = getKill1TreeKey(lastNum);
    const tree = buildKill1Tree(history);
    const counts = tree[key];
    if (!counts) return null;

    const names = ['bai', 'shi', 'ge'];
    const kills = {};
    for (let p = 0; p < 3; p++) {
        let minD = 0, minC = Infinity;
        for (let d = 0; d < 10; d++) {
            if (counts[p][d] < minC) { minC = counts[p][d]; minD = d; }
        }
        kills[names[p]] = minD;
    }
    return kills;
}

// 合并 kill1 + kill2 为每位置双杀码
function computeDualKills(history) {
    if (!history || history.length < 30) return null;
    const lastNum = history[0].num1 + history[0].num2 + history[0].num3;
    const k1 = computeKill1(history);
    const k2 = computeKill2(lastNum);
    if (!k1 || !k2) return null;
    return {
        k1: k1,
        k2: k2,
        bai: [k1.bai, k2.bai],
        shi: [k1.shi, k2.shi],
        ge: [k1.ge, k2.ge]
    };
}

// 计算下一期期号（2026222 -> 2026223）
function nextPeriod(history) {
    if (!history || history.length === 0) return '';
    const latest = history[0].period || '';
    if (!/^\d{7}$/.test(latest)) return '';
    const year = latest.slice(0, 4);
    const seq = parseInt(latest.slice(4), 10) + 1;
    return year + String(seq).padStart(3, '0');
}

// 回测 kill2：用第 i 期号码生成杀码，验证第 i+1 期对应位置未命中
function backtestKill2(history, periods = 30) {
    const total = Math.min(periods, history.length - 1);
    const correct = { bai: 0, shi: 0, ge: 0 };

    if (total <= 0) {
        return { total: 0, bai: 0, shi: 0, ge: 0, stable: false };
    }

    for (let i = 0; i < total; i++) {
        const lastNum = history[i].num1 + history[i].num2 + history[i].num3;
        const resultNum = history[i + 1].num1 + history[i + 1].num2 + history[i + 1].num3;
        const kills = computeKill2(lastNum);

        if (parseInt(resultNum[0]) !== kills.bai) correct.bai++;
        if (parseInt(resultNum[1]) !== kills.shi) correct.shi++;
        if (parseInt(resultNum[2]) !== kills.ge) correct.ge++;
    }

    const rate = (pos) => Math.round(correct[pos] / total * 100);
    const avg = (correct.bai + correct.shi + correct.ge) / 3 / total * 100;

    return {
        total: total,
        bai: rate('bai'),
        shi: rate('shi'),
        ge: rate('ge'),
        avg: Math.round(avg),
        stable: avg >= 85
    };
}

// 回测明细：返回近 periods 期每期的杀码与命中状态
// 表格第 i 行 = 开奖 history[i]，杀码由 history[i+1] 生成
function backtestKill2Detail(history, periods = 100) {
    const total = Math.min(periods, history.length - 1);
    const rows = [];
    const stats = { bai: 0, shi: 0, ge: 0, all: 0 };

    for (let i = 0; i < total; i++) {
        const result = history[i];
        const source = history[i + 1];
        const resultNum = result.num1 + result.num2 + result.num3;
        const sourceNum = source.num1 + source.num2 + source.num3;
        const kills = computeKill2(sourceNum);

        const okBai = parseInt(result.num1) !== kills.bai;
        const okShi = parseInt(result.num2) !== kills.shi;
        const okGe = parseInt(result.num3) !== kills.ge;
        const okAll = okBai && okShi && okGe;

        if (okBai) stats.bai++;
        if (okShi) stats.shi++;
        if (okGe) stats.ge++;
        if (okAll) stats.all++;

        rows.push({
            period: result.period,
            date: result.date,
            resultNum: resultNum,
            kills: kills,
            okBai: okBai,
            okShi: okShi,
            okGe: okGe,
            okAll: okAll
        });
    }

    return {
        rows: rows,
        total: total,
        baiRate: total ? Math.round(stats.bai / total * 100) : 0,
        shiRate: total ? Math.round(stats.shi / total * 100) : 0,
        geRate: total ? Math.round(stats.ge / total * 100) : 0,
        allRate: total ? Math.round(stats.all / total * 100) : 0,
        allCount: stats.all
    };
}

// 回测 kill1：近 periods 期每位置杀码命中情况
function backtestKill1(history, periods = 30) {
    const total = Math.min(periods, history.length - 1);
    const correct = { bai: 0, shi: 0, ge: 0 };
    if (total <= 0) {
        return { total: 0, bai: 0, shi: 0, ge: 0, avg: 0, stable: false };
    }
    // 用窗口内的历史构建树（只使用第 i+1 期及更早数据，避免未来函数）
    for (let i = 0; i < total; i++) {
        const result = history[i];
        const source = history[i + 1];
        const resultNum = result.num1 + result.num2 + result.num3;
        const k1 = computeKill1(history.slice(i + 1));
        if (!k1) continue;
        if (parseInt(resultNum[0]) !== k1.bai) correct.bai++;
        if (parseInt(resultNum[1]) !== k1.shi) correct.shi++;
        if (parseInt(resultNum[2]) !== k1.ge) correct.ge++;
    }
    const rate = (pos) => Math.round(correct[pos] / total * 100);
    const avg = (correct.bai + correct.shi + correct.ge) / 3 / total * 100;
    return {
        total, bai: rate('bai'), shi: rate('shi'), ge: rate('ge'),
        avg: Math.round(avg), stable: avg >= 85
    };
}

// 回测双杀码（kill1+kill2 合并）：近 periods 期 6 杀全中率
function backtestDualKills(history, periods = 100) {
    const total = Math.min(periods, history.length - 1);
    let allHit = 0;
    const perPos = { bai: 0, shi: 0, ge: 0 };
    if (total <= 0) return { total: 0, rate: 0, allCount: 0, bai: 0, shi: 0, ge: 0 };

    for (let i = 0; i < total; i++) {
        const result = history[i];
        const source = history[i + 1];
        const resultNum = result.num1 + result.num2 + result.num3;
        const k1 = computeKill1(history.slice(i + 1));
        const k2 = computeKill2(source.num1 + source.num2 + source.num3);
        if (!k1 || !k2) continue;

        const ok = (p) => {
            const digit = parseInt(resultNum[p]);
            return digit !== k1[['bai', 'shi', 'ge'][p]] && digit !== k2[['bai', 'shi', 'ge'][p]];
        };
        if (ok(0)) perPos.bai++;
        if (ok(1)) perPos.shi++;
        if (ok(2)) perPos.ge++;
        if (ok(0) && ok(1) && ok(2)) allHit++;
    }
    return {
        total,
        rate: Math.round(allHit / total * 100),
        allCount: allHit,
        bai: Math.round(perPos.bai / total * 100),
        shi: Math.round(perPos.shi / total * 100),
        ge: Math.round(perPos.ge / total * 100)
    };
}

// 导出模块
window.computeKill2 = computeKill2;
window.computeKill1 = computeKill1;
window.computeDualKills = computeDualKills;
window.backtestKill2 = backtestKill2;
window.backtestKill2Detail = backtestKill2Detail;
window.backtestKill1 = backtestKill1;
window.backtestDualKills = backtestDualKills;
window.nextPeriod = nextPeriod;
