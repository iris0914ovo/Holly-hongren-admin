"""One-time import of local candidate pools and the user's contact workbook. No row data printed."""
import csv
import sys
from pathlib import Path
from datetime import datetime
from openpyxl import load_workbook
from cloud_cli import STORES, request, check_payload


def send(base, payload):
    check_payload(payload)
    response = request(base, '/api/import', payload)
    print(payload['kind'], payload['store'], response['status'], len(payload['rows']))


def main(root, workbook, base):
    for store in STORES:
        path = root / 'stores' / store / 'candidate_pool.csv'
        with path.open(encoding='utf-8-sig', newline='') as source:
            rows = list(csv.DictReader(source))
        clean = []
        for row in rows:
            if row.get('review_status') in ('排除', '预筛排除'):
                continue
            if not row.get('profile_url') or not row.get('account_name'):
                continue
            clean.append({'handle': row['account_name'].strip(), 'homepage': row['profile_url'].strip(),
                          'status': 'pending_review' if row.get('review_status') == '待审核' else 'pool'})
        for start in range(0, len(clean), 50):
            send(base, {'kind': 'pool', 'store': store, 'rows': clean[start:start + 50]})

    book = load_workbook(workbook, read_only=True, data_only=True)
    rows_by_store = {store: [] for store in STORES}
    names = {'Rolecosplay': 'rolecosplay', 'L-email Wig': 'lemail_wig', 'Feycici': 'feycici'}
    sheet = book['11月']
    sheet.reset_dimensions()
    for row in sheet.iter_rows(min_row=2, values_only=True):
        if not row[2] or not row[3]:
            continue
        store = names.get(row[1])
        if not store:
            raise ValueError('未知店铺，停止导入')
        date = row[0].date().isoformat() if isinstance(row[0], datetime) else str(row[0])[:10]
        rows_by_store[store].append({'handle': str(row[2]).strip(), 'homepage': str(row[3]).strip(),
                                     'contacted': row[4] == '是', 'date': date,
                                     'note': str(row[5]).strip() if row[5] else ''})
    book.close()
    for store, rows in rows_by_store.items():
        if rows:
            send(base, {'kind': 'contact_history', 'store': store, 'rows': rows})


if __name__ == '__main__':
    if len(sys.argv) != 4:
        raise SystemExit('用法：python scripts/import_existing.py <主项目目录> <联系表.xlsx> <正式网站地址>')
    main(Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3].rstrip('/'))
