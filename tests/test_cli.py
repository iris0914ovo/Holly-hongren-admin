import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch
from urllib.error import HTTPError
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import cloud_cli


class CliErrorTest(unittest.TestCase):
    def test_upload_fails_when_final_workbook_is_missing(self):
        with tempfile.TemporaryDirectory() as root:
            args=SimpleNamespace(root=root,store='lemail_wig',date='2026-11-16',url='https://holly-hongren-admin.pages.dev')
            with self.assertRaisesRegex(ValueError,'未找到指定店铺与日期的最终 Excel'):
                cloud_cli.upload(args)

    def test_http_error_reports_code_without_response_body(self):
        error=HTTPError('https://holly-hongren-admin.pages.dev/api/import',403,'secret-details',{},None)
        with patch.object(cloud_cli,'service_headers',return_value={'CF-Access-Client-Id':'fake','CF-Access-Client-Secret':'fake'}),patch.object(cloud_cli,'urlopen',side_effect=error):
            with self.assertRaisesRegex(ValueError,'HTTP 403') as found:
                cloud_cli.request('https://holly-hongren-admin.pages.dev','/api/import',{'is_test':True})
            self.assertNotIn('secret-details',str(found.exception))


if __name__=='__main__': unittest.main()
