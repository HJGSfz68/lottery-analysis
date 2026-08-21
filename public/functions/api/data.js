// GET /api/data
// 返回完整福彩3D历史数据。优先读 KV（定时任务写入），KV 为空时返回空数组，
// 前端会回退到静态文件 data/all_history.json。
const KV_KEY = 'fc3d_history';

export async function onRequestGet(context) {
    const { env } = context;
    let data = null;
    try {
        data = await env.FC3D_KV.get(KV_KEY, 'json');
    } catch (e) {
        console.log(`KV读取失败: ${e.message}`);
    }
    const body = data && Array.isArray(data) && data.length ? data : [];
    return new Response(JSON.stringify(body), {
        headers: {
            'Content-Type': 'application/json',
            'Cache-Control': 'no-store',
            'Access-Control-Allow-Origin': '*',
        },
    });
}
