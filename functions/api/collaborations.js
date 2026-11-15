import {requireRole} from '../../src/auth.js';

export async function onRequestGet(c) {
  try {
    requireRole(c);
    const historical=await c.env.DB.prepare('SELECT handle,original_url,store_slug,sales_amount FROM historical_collaborations ORDER BY handle LIMIT 200').all();
    const current=await c.env.DB.prepare("SELECT cr.handle,cr.original_url,sc.store_slug,NULL AS sales_amount FROM store_creators sc JOIN creators cr ON cr.id=sc.creator_id WHERE sc.status='accepted' AND NOT EXISTS (SELECT 1 FROM historical_collaborations hc WHERE hc.normalized_url=cr.normalized_url) ORDER BY sc.updated_at DESC LIMIT 100").all();
    return Response.json([...historical.results,...current.results].map(row=>({...row,store_name:row.store_slug||'待确认'})));
  } catch {return Response.json({error:'forbidden'},{status:403});}
}
