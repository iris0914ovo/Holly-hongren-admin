"""Import historical dedup records as read-only archive, never as contact-ready candidates."""
import csv
import sys
from pathlib import Path
from cloud_cli import request, check_payload

if __name__=='__main__':
    root=Path(sys.argv[1]);base=sys.argv[2].rstrip('/')
    for store in ('rolecosplay','lemail_wig','feycici'):
        path=root/'stores'/store/'history.csv'
        with path.open(encoding='utf-8-sig',newline='') as source:
            records=list(csv.DictReader(source))
        rows=[{'homepage':r['profile_url'],'first_seen_at':r.get('first_seen_at') or '',
               'last_reported_at':r.get('last_reported_at') or '',
               'contact_status':r.get('contact_status') or 'unknown',
               'source':r.get('source') or ''} for r in records if r.get('profile_url')]
        for start in range(0,len(rows),50):
            payload={'kind':'legacy_history','store':store,'rows':rows[start:start+50]}
            check_payload(payload)
            result=request(base,'/api/import',payload)
            print(store,result['status'],len(payload['rows']))
