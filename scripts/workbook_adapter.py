"""Read only the two approved result sheets; never include reference or excluded sheets."""
from pathlib import Path
import re
from openpyxl import load_workbook

SHEETS = {'符合要求': 'qualified', '待审核': 'pending_review'}
FIELDS = {'账号': 'handle', '主页链接': 'homepage', '粉丝数': 'followers', '原因代码': 'reason_code', '简短原因': 'reason', '证据链接': 'evidence_url', '核实时间': 'verified_at'}
NAME_PREFIX = {'rolecosplay': 'Rolecosplay', 'lemail_wig': 'L-email_Wig', 'feycici': 'feycici'}


def read_workbook(path: Path, store: str):
    if store not in NAME_PREFIX or not path.name.lower().startswith(NAME_PREFIX[store].lower()):
        raise ValueError('非最终工作簿或店铺不匹配')
    if '待运营' in path.name:
        raise ValueError('非最终工作簿')
    date = re.search(r'20\d{6}', path.name)
    if not date:
        raise ValueError('文件名缺少日期')
    run_id = path.stem[len(NAME_PREFIX[store]):].lstrip('-_')
    if not re.fullmatch(r'[\w-]{3,100}', run_id):
        raise ValueError('批次名不合法')
    wb = load_workbook(path, read_only=True, data_only=True)
    rows = []
    try:
        for sheet_name, result in SHEETS.items():
            if sheet_name not in wb:
                raise ValueError(f'缺少工作表 {sheet_name}')
            sheet = wb[sheet_name]
            header_at = None
            for number, cells in enumerate(sheet.iter_rows(min_row=1, max_row=8, values_only=True), 1):
                if '账号' in cells and '主页链接' in cells:
                    header_at = number
                    columns = {str(value): i for i, value in enumerate(cells) if value is not None}
                    break
            if not header_at:
                raise ValueError(f'{sheet_name} 缺少表头')
            required = ['账号', '主页链接', '证据链接', '核实时间']
            if result == 'pending_review':
                required += ['原因代码', '简短原因']
            if any(field not in columns for field in required):
                raise ValueError(f'{sheet_name} 缺少必需列')
            for cells in sheet.iter_rows(min_row=header_at + 1, values_only=True):
                value = lambda name: cells[columns[name]] if name in columns and columns[name] < len(cells) else None
                homepage = value('主页链接')
                if not isinstance(homepage, str) or not homepage.startswith('https://'):
                    continue
                row = {target: str(value(source)) for source, target in FIELDS.items() if value(source) is not None}
                row['result'] = result
                if not row.get('handle'):
                    raise ValueError('账号为空')
                rows.append(row)
    finally:
        wb.close()
    if len(rows) > 15:
        raise ValueError('单批超过 15 行，需分片协议')
    return {'store': store, 'date': f'{date.group()[:4]}-{date.group()[4:6]}-{date.group()[6:]}', 'run_id': run_id, 'rows': rows}
