"""Upload outreach copy from the user's workbook; never print its text."""
import sys
from openpyxl import load_workbook
from cloud_cli import request, check_payload

if __name__=='__main__':
    book=load_workbook(sys.argv[1],read_only=False,data_only=True)
    sheet=book['触达红人文字']
    rows=[]
    for cells in sheet:
        cell=cells[0]
        if cell.row==1 or not isinstance(cell.value,str) or not cell.value.strip():
            continue
        body=cell.value.strip()
        title=body.splitlines()[0].strip()[:150]
        rows.append({'key':cell.coordinate,'title':title,'body':body})
    book.close()
    payload={'kind':'templates','rows':rows}
    check_payload(payload)
    result=request(sys.argv[2].rstrip('/'),'/api/import',payload)
    print(result['status'],len(rows))
