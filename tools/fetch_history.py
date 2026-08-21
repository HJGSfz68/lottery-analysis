# -*- coding: utf-8 -*-
"""
历史数据获取脚本
从网络获取福彩3D的历史开奖数据
"""

import requests
import json
import time


# 中彩网（福彩官方）开奖查询接口
CWL_API_URL = "https://www.cwl.gov.cn/cwl_admin/front/cwlkj/search/kjxx/findDrawNotice"


def fetch_3d_history_cwl(count=500):
    """
    从中彩网（福彩官方）接口获取福彩3D历史数据

    参数:
        count: 获取期数，默认500期

    返回:
        list: [{'period': '2026082', 'num1': '9', 'num2': '4', 'num3': '2', 'date': '2026-08-20'}, ...]
    """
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
            response = requests.get(CWL_API_URL, params=params, headers=headers, timeout=15)
            if response.status_code != 200:
                print(f"中彩网接口请求失败: HTTP {response.status_code}")
                break

            data = response.json()
            if data.get('state') != 0:
                print(f"中彩网接口返回异常: {data.get('message')}")
                break

            items = data.get('result', [])
            if not items:
                break

            for item in items:
                nums = item.get('red', '').replace(',', '')
                if len(nums) >= 3:
                    results.append({
                        'period': item.get('code', ''),
                        'num1': nums[0],
                        'num2': nums[1],
                        'num3': nums[2],
                        'date': item.get('date', '')[:10]
                    })

            # 中彩网接口按期号降序返回，翻到最后一页说明没有更多数据
            if page_no >= data.get('pageNum', 0):
                break
            page_no += 1
            time.sleep(0.3)
    except Exception as e:
        print(f"中彩网API获取失败: {e}")

    return results[:count]


def fetch_3d_history(count=500):
    """
    获取福彩3D历史数据（优先使用中彩网官方接口）

    参数:
        count: 获取期数，默认500期

    返回:
        list: [{'period': '2026082', 'num1': '9', 'num2': '4', 'num3': '2', 'date': '2026-08-20'}, ...]
    """
    results = fetch_3d_history_cwl(count)
    if results:
        return results

    # 备用：尝试从体彩中心API获取
    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'application/json',
    }

    try:
        api_url = "https://webapi.sporttery.cn/api/lotto/lotteryHistoryList"
        params = {
            'gameNo': 'L00102',  # 3D
            'pageSize': count,
            'pageNo': 1
        }

        response = requests.get(api_url, params=params, headers=headers, timeout=10)
        if response.status_code == 200:
            data = response.json()
            if data.get('success') == 1:
                for item in data.get('value', {}).get('list', []):
                    nums = item.get('lotteryDrawNum', '')
                    if len(nums) >= 3:
                        results.append({
                            'period': item.get('lotteryDrawSeq', ''),
                            'num1': nums[0],
                            'num2': nums[1],
                            'num3': nums[2],
                            'date': item.get('lotteryDrawTime', '')
                        })
    except Exception as e:
        print(f"备用API获取失败: {e}")

    return results


def save_to_file(data, filepath):
    """保存数据到JSON文件"""
    with open(filepath, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2)


def load_from_file(filepath):
    """从JSON文件加载数据"""
    try:
        with open(filepath, 'r', encoding='utf-8') as f:
            return json.load(f)
    except:
        return []


def merge_into_all_history(d3_data, output_path='data/all_history.json'):
    """
    将最新3D数据合并到 all_history.json（前端使用的数据文件）

    all_history.json 记录格式: {'period', 'date', 'type', 'number'}
    """
    try:
        with open(output_path, 'r', encoding='utf-8') as f:
            all_records = json.load(f)
    except Exception:
        all_records = []

    # 移除旧3D记录，用最新数据替换
    all_records = [r for r in all_records if r.get('type') != '3d']

    # 添加最新3D记录
    for item in d3_data:
        all_records.append({
            'period': item['period'],
            'date': item['date'],
            'type': '3d',
            'number': item['num1'] + item['num2'] + item['num3']
        })

    # 按期号降序排序（同期的3D在前，与原有顺序一致）
    all_records.sort(key=lambda r: r['period'], reverse=True)

    with open(output_path, 'w', encoding='utf-8') as f:
        json.dump(all_records, f, ensure_ascii=False, indent=2)

    return all_records


def fetch_and_save_all(count=500):
    """获取并保存所有数据"""
    print("正在获取福彩3D数据...")
    d3_data = fetch_3d_history(count)
    save_to_file(d3_data, 'data/3d_history.json')
    print(f"已保存 {len(d3_data)} 条3D数据")

    if d3_data:
        print("正在合并到 all_history.json...")
        merge_into_all_history(d3_data)
        print("all_history.json 更新完成")

    return d3_data


if __name__ == '__main__':
    import os
    os.makedirs('data', exist_ok=True)
    fetch_and_save_all(500)
