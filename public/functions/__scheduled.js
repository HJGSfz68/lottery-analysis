// ==================== 福彩3D 数据定时拉取（Cloudflare Pages Functions） ====================
// __scheduled.js：每天定时触发，从中彩网拉取最新开奖数据，增量合并后写入 KV。
// 前端通过 GET /api/data 读取（优先 KV，若 KV 为空则回退到静态文件 data/all_history.json）。

const API_URL = 'https://www.cwl.gov.cn/cwl_admin/front/cwlkj/search/kjxx/findDrawNotice';
const KV_KEY = 'fc3d_history';
const HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    'Accept': 'application/json',
};

// 从中彩网拉取福彩3D数据，返回 [{period, date, num1, num2, num3}]
export async function fetchLatest(count = 500) {
    const results = [];
    const pageSize = Math.min(count, 100);
    let pageNo = 1;
    let attempts = 0;
    while (results.length < count && attempts < 10) {
        attempts++;
        try {
            const params = new URLSearchParams({
                name: '3d',
                pageNo: pageNo,
                pageSize: pageSize,
                week: '',
                systemType: 'PC',
            });
            const resp = await fetch(`${API_URL}?${params.toString()}`, { headers: HEADERS });
            if (!resp.ok) {
                console.log(`接口请求失败: HTTP ${resp.status}`);
                break;
            }
            const data = await resp.json();
            if (data.state !== 0) {
                console.log(`接口返回异常: ${data.message || 'unknown'}`);
                break;
            }
            const items = data.result || [];
            if (!items.length) break;
            for (const item of items) {
                const nums = (item.red || '').replace(/,/g, '');
                if (nums.length >= 3) {
                    results.push({
                        period: item.code || '',
                        date: (item.date || '').slice(0, 10),
                        num1: nums[0],
                        num2: nums[1],
                        num3: nums[2],
                    });
                }
            }
            if (pageNo >= (data.pageNum || 0)) break;
            pageNo++;
        } catch (e) {
            console.log(`拉取异常: ${e.message}`);
            break;
        }
    }
    return results;
}

// 增量合并：保留已有历史，按期号去重
export function mergeHistory(existing, fetched) {
    const byPeriod = {};
    for (const r of existing) {
        byPeriod[r.period] = r;
    }
    let newCount = 0;
    for (const item of fetched) {
        const period = item.period;
        if (!(period in byPeriod)) newCount++;
        byPeriod[period] = {
            period: period,
            date: item.date,
            type: '3d',
            number: item.num1 + item.num2 + item.num3,
        };
    }
    const merged = Object.values(byPeriod).sort((a, b) => b.period.localeCompare(a.period));
    return { merged, newCount };
}

export async function scheduled(event, env, ctx) {
    ctx.waitUntil((async () => {
        try {
            const fetched = await fetchLatest(500);
            if (!fetched.length) {
                console.log('本次拉取结果为空，跳过合并');
                return;
            }
            const existing = (await env.FC3D_KV.get(KV_KEY, 'json')) || [];
            const { merged, newCount } = mergeHistory(existing, fetched);
            await env.FC3D_KV.put(KV_KEY, JSON.stringify(merged));
            console.log(`合并完成: 总 ${merged.length} 条, 新增 ${newCount} 条, 最新期 ${merged[0].period} = ${merged[0].number}`);
        } catch (e) {
            console.log(`定时任务异常: ${e.message}`);
        }
    })());
}
