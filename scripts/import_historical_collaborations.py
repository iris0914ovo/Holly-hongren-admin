"""Import confirmed historical sales without storing source rows in the code repository."""
import argparse
from pathlib import Path
from urllib.parse import urlparse

import openpyxl

from cloud_cli import check_payload, request


def read_rows(path):
    workbook = openpyxl.load_workbook(path, read_only=True, data_only=True)
    sheet = workbook['03_历史转化事实']
    headers = [cell.value for cell in next(sheet.iter_rows(max_row=1))]
    expected = ['排名', '红人名称', '社交链接', '国家', '粉丝量级', '历史转化金额']
    if headers[:6] != expected:
        raise ValueError('历史转化表的表头已变化，请先核对')
    rows = []
    seen = set()
    for values in sheet.iter_rows(min_row=2, values_only=True):
        if not values[1]:
            continue
        handle, homepage, amount = values[1], values[2], values[5]
        parsed = urlparse(str(homepage))
        if parsed.scheme != 'https' or parsed.hostname not in ('instagram.com', 'www.instagram.com', 'facebook.com', 'www.facebook.com'):
            raise ValueError('发现非法主页链接')
        normalized = parsed.hostname.lower().removeprefix('www.') + parsed.path.lower().strip('/')
        if not parsed.path.strip('/') or normalized in seen:
            raise ValueError('发现重复或非法主页链接')
        if not isinstance(amount, (int, float)) or amount <= 0:
            raise ValueError('销售额缺失或不为正数')
        seen.add(normalized)
        rows.append({'handle': str(handle).strip(), 'homepage': str(homepage), 'store': None, 'sales_amount': round(float(amount), 2)})
    return rows


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--url', required=True)
    parser.add_argument('--workbook', default=str(Path(__file__).resolve().parents[2] / '红人历史资料参考' / '适可_Creator_Screening_V1.xlsx'))
    args = parser.parse_args()
    try:
        rows = read_rows(Path(args.workbook))
        for start in range(0, len(rows), 25):
            payload = {'kind': 'historical_collaborations', 'rows': rows[start:start + 25]}
            check_payload(payload)
            result = request(args.url, '/api/import', payload)
            print(result['status'], result['rows'])
        print('历史合作记录总数：', len(rows))
    except Exception as error:
        raise SystemExit(f'导入失败：{str(error) if isinstance(error, ValueError) else type(error).__name__}') from None
