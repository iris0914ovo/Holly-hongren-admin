import tempfile
import unittest
from pathlib import Path
from openpyxl import Workbook
import sys
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from workbook_adapter import read_workbook


class AdapterTest(unittest.TestCase):
    def test_header_locations_and_reference_exclusion(self):
        for store, prefix, header_row in [('rolecosplay','Rolecosplay',4),('lemail_wig','L-email_Wig',2),('feycici','feycici',3)]:
            with self.subTest(store=store), tempfile.TemporaryDirectory() as folder:
                wb=Workbook();wb.remove(wb.active)
                for sheet in ('符合要求','待审核','参考组'):
                    ws=wb.create_sheet(sheet)
                    for _ in range(header_row-1): ws.append(['标题'])
                    ws.append(['账号','主页链接','粉丝数','原因代码','简短原因','证据链接','核实时间'])
                    ws.append(['imaginary.creator','https://www.instagram.com/imaginary.creator/','1234','点赞未加载','虚构说明','https://example.invalid/evidence','2026-11-15'])
                path=Path(folder)/(prefix+'-20261115-test.xlsx');wb.save(path)
                data=read_workbook(path,store)
                self.assertEqual(len(data['rows']),2)
                self.assertEqual([r['result'] for r in data['rows']],['qualified','pending_review'])


if __name__=='__main__': unittest.main()
