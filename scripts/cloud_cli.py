"""Explicit local upload and status download. Never print credentials or payloads."""
import argparse
import csv
import json
import os
from pathlib import Path
import re
import subprocess
from urllib.request import Request, urlopen
from urllib.error import HTTPError
from urllib.parse import quote
from workbook_adapter import read_workbook

STORES = ('rolecosplay', 'lemail_wig', 'feycici')
STATUS = {'contacted': '已触达，等待回复', 'accepted': '合作中', 'rejected': '已拒绝', 'pool': '被退回候选池'}


def service_headers():
    cid, secret = os.getenv('CF_ACCESS_CLIENT_ID'), os.getenv('CF_ACCESS_CLIENT_SECRET')
    if not cid or not secret:
        raise ValueError('缺少 Access Service Token 环境变量')
    return {'CF-Access-Client-Id': cid, 'CF-Access-Client-Secret': secret, 'User-Agent': 'holly-admin-cli/1.0'}


def user_headers(base):
    token = subprocess.run(['cloudflared','access','token','-app=' + base], capture_output=True, text=True, check=True).stdout.strip()
    if not token:
        raise ValueError('Access 用户令牌不可用')
    return {'cf-access-token': token, 'User-Agent': 'holly-admin-cli/1.0', 'Origin': base}


def request(base, path, data=None, identity='service'):
    if not re.fullmatch(r'https://[a-z0-9-]+\.pages\.dev', base):
        raise ValueError('地址必须是正式 pages.dev 域名')
    h = service_headers() if identity == 'service' else user_headers(base)
    if data is not None:
        h['Content-Type'] = 'application/json'
    req = Request(base + path, data=json.dumps(data, ensure_ascii=False).encode() if data is not None else None, headers=h)
    try:
        with urlopen(req, timeout=30) as response:
            if 'json' not in response.headers.get('Content-Type', '').lower():
                raise ValueError(f'HTTP {response.status}：预期 JSON，收到其他响应类型')
            return json.load(response)
    except HTTPError as error:
        raise ValueError(f'HTTP {error.code}：服务拒绝请求') from None


def check_payload(payload):
    text = json.dumps(payload, ensure_ascii=False)
    if re.search(r'[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}|(?:secret|token|api[_-]?key|password|authorization|bearer)\s*[:=]', text, re.I):
        raise ValueError('上传内容疑似含敏感信息')


def upload(args):
    root = Path(args.root)
    found = 0
    for store in (STORES if args.store == 'all' else (args.store,)):
        folder = root / 'outputs' / store / args.date.replace('-', '')
        for path in sorted(folder.glob('*.xlsx')):
            if not path.name.lower().startswith({'rolecosplay':'rolecosplay','lemail_wig':'l-email_wig','feycici':'feycici'}[store]):
                continue
            found += 1
            payload = read_workbook(path, store)
            payload['is_test'] = False
            check_payload(payload)
            result = request(args.url, '/api/import', payload)
            print(store, payload['run_id'], result['status'], len(payload['rows']))
    if not found:
        raise ValueError('未找到指定店铺与日期的最终 Excel；未上传任何数据')


def download(args):
    root = Path(args.root)
    pending = []
    for store in STORES:
        rows = request(args.url, '/api/cloud-status?store=' + quote(store), identity='user')
        path = root / 'stores' / store / 'cloud_status.csv'
        if not path.parent.is_dir():
            raise ValueError(f'店铺目录不存在: {store}')
        pending.append((path, rows, store))
    for path, rows, store in pending:
        temp = path.with_suffix('.csv.tmp')
        with temp.open('w', encoding='utf-8-sig', newline='') as out:
            writer = csv.writer(out)
            writer.writerow(['店铺','标准化主页链接','状态','更新日期'])
            for row in rows:
                if row['status'] not in STATUS or row['store'] != store:
                    raise ValueError('下载内容不合法')
                writer.writerow([store,row['normalized_url'],STATUS[row['status']],row['updated_at'][:10]])
        temp.replace(path)
        print(store, len(rows), str(path))


def upload_test(args):
    for store in STORES:
        rows = [
            {'handle': f'fictional_{store}_alpha', 'homepage': f'https://www.instagram.com/fictional_{store}_alpha/', 'result': 'qualified'},
            {'handle': f'fictional_{store}_beta', 'homepage': f'https://www.instagram.com/fictional_{store}_beta/', 'result': 'pending_review', 'reason_code':'点赞未加载', 'reason':'完全虚构的测试记录'}
        ]
        payload = {'store':store,'date':args.date,'run_id':'TEST-' + args.date.replace('-','') + '-cloud-v1','is_test':True,'rows':rows}
        check_payload(payload)
        result = request(args.url, '/api/import', payload)
        print(store, result['status'], len(rows))


def purge_test(args):
    counts = request(args.url, '/api/purge-test', identity='user')
    print('将删除带测试标记的行：', json.dumps(counts, ensure_ascii=False))
    if not any(counts.values()):
        print('没有测试行')
        return
    if input('输入 PURGE_TEST 确认删除：').strip() != 'PURGE_TEST':
        print('已取消')
        return
    result = request(args.url, '/api/purge-test', {'confirm':'PURGE_TEST','expected':counts}, identity='user')
    print('清理后剩余测试行：', json.dumps(result['remaining'], ensure_ascii=False))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('action', choices=('upload','upload-test','download','purge-test'))
    parser.add_argument('--url', required=True)
    parser.add_argument('--root', default=str(Path(__file__).resolve().parents[2]))
    parser.add_argument('--date')
    parser.add_argument('--store', choices=(*STORES, 'all'), default='all', help='只上传指定店铺，默认扫描全部店铺')
    args = parser.parse_args()
    if args.action in ('upload','upload-test') and not args.date:
        parser.error('上传需要 --date YYYY-MM-DD')
    try:
        {'upload':upload,'upload-test':upload_test,'download':download,'purge-test':purge_test}[args.action](args)
    except Exception as error:
        message = str(error) if isinstance(error, ValueError) else type(error).__name__
        raise SystemExit(f'操作失败：{message}') from None
