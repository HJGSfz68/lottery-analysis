# -*- coding: utf-8 -*-
"""
福彩3D每日自动拉取脚本
中国时间每日 24:00（次日 00:00）自动从中彩网官方接口拉取最新开奖数据，
增量合并到 data/all_history.json，并同步更新 data/3d_history.csv。
前端页面定时轮询 all_history.json，检测到新期号后自动重新推测下一期。

用法:
    python3 auto_fetch.py            # 常驻运行，每天自动拉取
    python3 auto_fetch.py --once     # 立即拉取一次后退出（测试用）
"""

import csv
import json
import os
import sys
import time
from datetime import datetime, timezone, timedelta

# 中国时区
CHINA_TZ = timezone(timedelta(hours=8))

PROJECT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ALL_HISTORY_PATH = os.path.join(PROJECT_DIR, 'data', 'all_history.json')
CSV_PATH = os.path.join(PROJECT_DIR, 'data', '3d_history.csv')
LOG_PATH = os.path.join(PROJECT_DIR, 'data', 'auto_fetch.log')
DEPLOY_DIR = os.path.join(PROJECT_DIR, 'public', 'data')
DEPLOY_JSON_PATH = os.path.join(DEPLOY_DIR, 'all_history.json')

# 每60秒检查一次时间
CHECK_INTERVAL = 60
# 触发窗口：中国时间 00:00 ~ 00:10（对应"24点"）
TRIGGER_START_MIN = 0
TRIGGER_END_MIN = 10


def log(msg):
    line = f"[{datetime.now(CHINA_TZ).strftime('%Y-%m-%d %H:%M:%S')}] {msg}"
    print(line)
    try:
        with open(LOG_PATH, 'a', encoding='utf-8') as f:
            f.write(line + '\n')
    except Exception:
        pass


def fetch_3d_latest(count=500):
    """从中彩网官方接口拉取福彩3D数据，返回 [{period, date, num1, num2, num3}]"""
    import requests
    api_url = "https://www.cwl.gov.cn/cwl_admin/front/cwlkj/search/kjxx/findDrawNotice"
    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'application/json',
    }
    results = []
    page_size = min(count, 100)
    page_no = 1
    try:
        while len(results) < count:
            params = {
                'name': '3d',
                'pageNo': page_no,
                'pageSize': page_size,
                'week': '',
                'systemType': 'PC',
            }
            resp = requests.get(api_url, params=params, headers=headers, timeout=15)
            if resp.status_code != 200:
                log(f"接口请求失败: HTTP {resp.status_code}")
                break
            data = resp.json()
            if data.get('state') != 0:
                log(f"接口返回异常: {data.get('message')}")
                break
            items = data.get('result', [])
            if not items:
                break
            for item in items:
                nums = item.get('red', '').replace(',', '')
                if len(nums) >= 3:
                    results.append({
                        'period': item.get('code', ''),
                        'date': item.get('date', '')[:10],
                        'num1': nums[0],
                        'num2': nums[1],
                        'num3': nums[2],
                    })
            if page_no >= data.get('pageNum', 0):
                break
            page_no += 1
            time.sleep(0.3)
    except Exception as e:
        log(f"拉取异常: {e}")
    return results


def load_all_history():
    try:
        with open(ALL_HISTORY_PATH, 'r', encoding='utf-8') as f:
            return json.load(f)
    except Exception:
        return []


def merge_and_save(fetched):
    """增量合并：保留已有历史，按期号去重，新增或更新最新数据"""
    if not fetched:
        log("本次拉取结果为空，跳过合并")
        return False

    existing = load_all_history()
    by_period = {}
    for r in existing:
        by_period[r.get('period')] = r

    new_count = 0
    for item in fetched:
        period = item['period']
        if period not in by_period:
            new_count += 1
        by_period[period] = {
            'period': period,
            'date': item['date'],
            'type': '3d',
            'number': item['num1'] + item['num2'] + item['num3'],
        }

    merged = sorted(by_period.values(), key=lambda r: r['period'], reverse=True)
    with open(ALL_HISTORY_PATH, 'w', encoding='utf-8') as f:
        json.dump(merged, f, ensure_ascii=False, indent=2)

    # 同步更新 3d_history.csv
    try:
        with open(CSV_PATH, 'w', encoding='utf-8', newline='') as f:
            writer = csv.writer(f)
            writer.writerow(['period', 'date', 'num1', 'num2', 'num3', 'type'])
            for r in merged:
                writer.writerow([
                    r['period'],
                    r['date'],
                    r['number'][0],
                    r['number'][1],
                    r['number'][2],
                    '3d',
                ])
    except Exception as e:
        log(f"更新CSV失败: {e}")

    # 同步到 Cloudflare Pages 部署目录
    try:
        os.makedirs(DEPLOY_DIR, exist_ok=True)
        with open(DEPLOY_JSON_PATH, 'w', encoding='utf-8') as f:
            json.dump(merged, f, ensure_ascii=False, indent=2)
    except Exception as e:
        log(f"同步部署目录失败: {e}")

    log(f"合并完成: 总 {len(merged)} 条, 新增 {new_count} 条, 最新期 {merged[0]['period']} = {merged[0]['number']}")
    return True


def run_once():
    """执行一次拉取（测试用）"""
    log("立即拉取...")
    fetched = fetch_3d_latest(500)
    merge_and_save(fetched)
    return fetched


def main():
    os.makedirs(os.path.join(PROJECT_DIR, 'data'), exist_ok=True)
    if '--once' in sys.argv:
        run_once()
        return

    log(f"自动拉取服务启动, 检查间隔 {CHECK_INTERVAL}s, 触发窗口 中国时间00:00-00:10")
    last_run_date = None

    while True:
        now = datetime.now(CHINA_TZ)
        today = now.date()
        minute_of_day = now.hour * 60 + now.minute

        # 触发条件：处于 00:00~00:10 窗口，且今天尚未执行
        if (TRIGGER_START_MIN <= minute_of_day <= TRIGGER_END_MIN) and last_run_date != today:
            log("触发每日自动拉取")
            fetched = fetch_3d_latest(500)
            merge_and_save(fetched)
            last_run_date = today

        time.sleep(CHECK_INTERVAL)


if __name__ == '__main__':
    main()
