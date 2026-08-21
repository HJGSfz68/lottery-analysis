// ==================== 预测算法模块 ====================
// 包含：金银胆、五码、位置码、四注、和值、遗漏值

// 计算和值
function getSum(num1, num2, num3) {
    return parseInt(num1) + parseInt(num2) + parseInt(num3);
}

// 计算奇偶比
function getJiOu(nums) {
    let ji = 0;
    for (let n of nums) {
        if (parseInt(n) % 2 === 1) ji++;
    }
    return { ji, ou: 3 - ji };
}

// 计算大小比
function getDaXiao(nums) {
    let da = 0;
    for (let n of nums) {
        if (parseInt(n) >= 5) da++;
    }
    return { da, xiao: 3 - da };
}

// 分析遗漏值
function analyzeMiss(history) {
    const miss = {};
    for (let i = 0; i <= 9; i++) {
        miss[i] = 0;
    }

    for (let item of history) {
        const nums = [item.num1, item.num2, item.num3];
        for (let n of nums) {
            miss[parseInt(n)] = 0;
        }
        // 增加其他数字的遗漏值
        for (let i = 0; i <= 9; i++) {
            if (!nums.includes(String(i))) {
                miss[i]++;
            }
        }
    }
    return miss;
}

// 统计数字出现频率
function getNumFrequency(history, count = 30) {
    const freq = {0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0};
    for (let i = 0; i < Math.min(count, history.length); i++) {
        const item = history[i];
        freq[parseInt(item.num1)]++;
        freq[parseInt(item.num2)]++;
        freq[parseInt(item.num3)]++;
    }
    return freq;
}

// 获取频率最高的N个数字
function getTopN(freq, n = 5) {
    return Object.entries(freq)
        .sort((a, b) => b[1] - a[1])
        .slice(0, n)
        .map(([k]) => parseInt(k));
}

// 获取位置频率
function getPositionFrequency(history, count = 50) {
    const pos1 = {0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0};
    const pos2 = {0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0};
    const pos3 = {0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0};

    for (let i = 0; i < Math.min(count, history.length); i++) {
        const item = history[i];
        pos1[parseInt(item.num1)]++;
        pos2[parseInt(item.num2)]++;
        pos3[parseInt(item.num3)]++;
    }

    return { pos1, pos2, pos3 };
}

// 预测和值
function predictSum(history, count = 50) {
    const sumFreq = {};
    for (let i = 0; i < Math.min(count, history.length); i++) {
        const s = history[i].sum;
        sumFreq[s] = (sumFreq[s] || 0) + 1;
    }
    return Object.entries(sumFreq)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 2)
        .map(([k]) => parseInt(k));
}

// 生成四注推荐
function generateBets(wuxiao1, wuxiao2, wuxiao3, sums) {
    const bets = [];
    // 第一注：各取第一位
    bets.push([wuxiao1[0], wuxiao2[0], wuxiao3[0]].join(''));
    // 第二注：频率最高的组合
    bets.push([wuxiao1[0], wuxiao2[1], wuxiao3[1]].join(''));
    // 第三注：和值匹配
    for (let s of sums) {
        const target = s;
        for (let i = 0; i < wuxiao1.length; i++) {
            for (let j = 0; j < wuxiao2.length; j++) {
                for (let k = 0; k < wuxiao3.length; k++) {
                    if (wuxiao1[i] + wuxiao2[j] + wuxiao3[k] === target) {
                        bets.push([wuxiao1[i], wuxiao2[j], wuxiao3[k]].join(''));
                        return bets;
                    }
                }
            }
        }
    }
    // 默认第三注
    bets.push([wuxiao1[1], wuxiao2[0], wuxiao3[2]].join(''));
    return bets;
}

// 生成10组推荐号码
// 综合项目内已有分析结果：金银胆、位置码、和值预测、334断组、对码分解、和值尾分解、kill1+kill2双杀码
function generateTop10(history) {
    if (history.length < 10) return [];

    // ===== 1. 收集所有已有分析结果 =====
    const freq = getNumFrequency(history, 30);
    const posFreq = getPositionFrequency(history, 50);
    const sums = predictSum(history, 50);
    const pos1 = getTopN(posFreq.pos1, 5);
    const pos2 = getTopN(posFreq.pos2, 5);
    const pos3 = getTopN(posFreq.pos3, 5);
    const top5all = getTopN(freq, 5);

    // 金银胆
    const sortedFreq = Object.entries(freq).sort((a, b) => b[1] - a[1]);
    const gold = parseInt(sortedFreq[0][0]);
    const silver = parseInt(sortedFreq[1][0]);

    // 334断组（取回测正确率最高的一组）
    const duan = window.analyze334 ? analyze334(history) : null;

    // 对码分解（上一期号码 -> 对码组/剩余组）
    const duima = window.analyzeDuima ? analyzeDuima(history) : null;

    // 和值尾分解（上一期号码 -> 4码组/6码组）
    const sumtail = window.analyzeSumTail ? analyzeSumTail(history) : null;

    // kill1+kill2 双杀码（数字完全排除：任何位置都不含杀码数字）
    const lastNum = history[0].num1 + history[0].num2 + history[0].num3;
    const dual = window.computeDualKills ? window.computeDualKills(history) : null;
    const killNums = dual ? Array.from(new Set([...dual.bai, ...dual.shi, ...dual.ge])) : [];

    const candidates = [];
    const seen = new Set();

    // ===== 2. 从位置池组合候选，按代码规则评分 =====
    for (let a of pos1) {
        for (let b of pos2) {
            for (let c of pos3) {
                const numStr = `${a}${b}${c}`;
                if (seen.has(numStr)) continue;
                seen.add(numStr);

                // 硬性规则：任何位置命中杀码数字都排除
                if (killNums.includes(a) || killNums.includes(b) || killNums.includes(c)) continue;

                const sum = a + b + c;
                let score = 0;
                const reasons = [];

                // 金胆（近30期最热）加分
                if (a === gold || b === gold || c === gold) { score += 10; reasons.push('金胆'); }
                // 银胆加分
                if (a === silver || b === silver || c === silver) { score += 5; reasons.push('银胆'); }

                // 号码数字在总频率top5中
                if (top5all.includes(a)) score += 4;
                if (top5all.includes(b)) score += 4;
                if (top5all.includes(c)) score += 4;

                // 位置权重：pos1[0]最热
                score += (5 - pos1.indexOf(a)) + (5 - pos2.indexOf(b)) + (5 - pos3.indexOf(c));

                // 和值命中预测
                if (sums.includes(sum)) { score += 25; reasons.push('和值'); }

                // 334断组正确（非1-1-1分布）
                if (duan && duan.g4 !== '-' && window.check334Correct) {
                    if (check334Correct(numStr, duan.g4, duan.g3a, duan.g3b)) {
                        score += 15; reasons.push('断组');
                    }
                }

                // 对码分解正确（两边都有不同数字）
                if (duima && window.checkResult) {
                    if (checkResult(numStr, duima.duimaGroup, duima.remainingGroup)) {
                        score += 12; reasons.push('对码');
                    }
                }

                // 和值尾分解正确（两边都有不同数字）
                if (sumtail && window.checkResult) {
                    if (checkResult(numStr, sumtail.group4, sumtail.group6)) {
                        score += 12; reasons.push('和尾');
                    }
                }

                // 奇偶平衡加分（避免全奇全偶）
                const odds = [a, b, c].filter(n => n % 2 === 1).length;
                if (odds === 1 || odds === 2) { score += 6; reasons.push('奇偶'); }

                // 大小平衡加分
                const bigs = [a, b, c].filter(n => n >= 5).length;
                if (bigs === 1 || bigs === 2) { score += 5; reasons.push('大小'); }

                candidates.push({ num: numStr, sum, score, reasons });
            }
        }
    }

    // 排序去重（分数降序，且尽量保证号码差异）
    candidates.sort((x, y) => y.score - x.score);

    // 从高分中挑选10组，避免全部相似（限制每位数字变化）
    const picks = [];
    const usedDigits = { p1: [], p2: [], p3: [] };
    const select = (pool, maxDupStart) => {
        for (let c of pool) {
            if (picks.length >= 10) break;
            const d1 = c.num[0], d2 = c.num[1], d3 = c.num[2];

            const dup1 = usedDigits.p1.includes(d1);
            const dup2 = usedDigits.p2.includes(d2);
            const dup3 = usedDigits.p3.includes(d3);
            const dupCount = (dup1 ? 1 : 0) + (dup2 ? 1 : 0) + (dup3 ? 1 : 0);

            // 前5组宽松，后5组严格避免重复
            const maxDup = picks.length < maxDupStart ? 2 : 1;
            if (dupCount > maxDup) continue;

            usedDigits.p1.push(d1);
            usedDigits.p2.push(d2);
            usedDigits.p3.push(d3);
            picks.push(c);
        }
    };

    // 第一层：仅从高分池挑选，保证推荐质量
    const highPool = candidates.filter(c => c.score >= 60);
    select(highPool, 5);

    // 第二层：高分不足10组时，用全部候选按降序补足
    if (picks.length < 10) {
        for (let c of candidates) {
            if (picks.length >= 10) break;
            if (!picks.some(p => p.num === c.num)) {
                picks.push(c);
            }
        }
    }

    return picks.slice(0, 10);
}

// 执行预测
function doPrediction(type) {
    const history = LotteryData[type];
    if (history.length === 0) {
        return null;
    }

    // 1. 金银胆
    const freq = getNumFrequency(history, 30);
    const sortedFreq = Object.entries(freq).sort((a, b) => b[1] - a[1]);
    const gold = parseInt(sortedFreq[0][0]);
    const silver = parseInt(sortedFreq[1][0]);

    // 2. 五码推荐
    const top5 = getTopN(freq, 5);
    const posFreq = getPositionFrequency(history, 50);
    const wuxiao = {
        pos1: getTopN(posFreq.pos1, 5),
        pos2: getTopN(posFreq.pos2, 5),
        pos3: getTopN(posFreq.pos3, 5)
    };

    // 3. 和值预测
    const sums = predictSum(history, 50);

    // 4. 四注推荐
    const bets = generateBets(wuxiao.pos1, wuxiao.pos2, wuxiao.pos3, sums);

    // 5. 334断组
    const duan = analyze334(history);

    // 6. 遗漏值
    const miss = analyzeMiss(history);

    return {
        gold,
        silver,
        top5,
        wuxiao,
        sums,
        bets,
        duan,
        miss,
        historyCount: history.length
    };
}

// 导出模块
window.analyzeMiss = analyzeMiss;
window.getNumFrequency = getNumFrequency;
window.getTopN = getTopN;
window.getPositionFrequency = getPositionFrequency;
window.predictSum = predictSum;
window.generateBets = generateBets;
window.generateTop10 = generateTop10;
window.doPrediction = doPrediction;