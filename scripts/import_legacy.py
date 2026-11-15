"""Read only 2026-11-10 final-workbook result tabs; never import exclusions or Wig reference."""
import sys
from pathlib import Path
from openpyxl import load_workbook
from cloud_cli import request, check_payload


def extract(path):
    book=load_workbook(path,read_only=False,data_only=True)
    rows=[]
    for tab,result in [('符合要求','qualified'),('待审核','pending_review')]:
        if tab not in book:continue
        sheet=book[tab]
        header=next((i for i in range(1,min(sheet.max_row,10)+1) if sheet.cell(i,1).value=='账号' and sheet.cell(i,2).value=='主页链接'),None)
        if not header:continue
        names={str(c.value):c.column for c in sheet[header] if c.value is not None}
        for i in range(header+1,sheet.max_row+1):
            handle,homepage=sheet.cell(i,1).value,sheet.cell(i,2).value
            if not handle or not homepage:continue
            row={'handle':str(handle).strip(),'homepage':str(homepage).strip(),'result':result}
            for source,target in [('粉丝数','followers'),('简短原因','reason'),('证据链接','evidence_url'),('核实时间','verified_at')]:
                if source in names and sheet.cell(i,names[source]).value is not None:
                    row[target]=str(sheet.cell(i,names[source]).value).strip()
            rows.append(row)
    book.close()
    return rows


if __name__=='__main__':
    root=Path(sys.argv[1]);base=sys.argv[2].rstrip('/')
    files={'rolecosplay':'Rolecosplay-20261110-20261110_role_live.xlsx','lemail_wig':'L-email_Wig-20261110_20261110_1355_wig_live.xlsx','feycici':'feycici_20261110_20261110_1343_fey01.xlsx'}
    for store,name in files.items():
        rows=extract(root/'outputs'/store/'20261110'/name)
        if not rows:continue
        payload={'store':store,'date':'2026-11-10','run_id':'LEGACY-20261110-'+store,'is_test':False,'rows':rows}
        check_payload(payload)
        response=request(base,'/api/import',payload)
        print(store,response['status'],len(rows))
