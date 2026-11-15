import {requireRole} from '../../src/auth.js';
export async function onRequestGet(c) {
  try {
    requireRole(c);const u=new URL(c.request.url), store=u.searchParams.get('store'),date=u.searchParams.get('date');
    if(!store || !/^\d{4}-\d{2}-\d{2}$/.test(date||'')) throw Error();
    const batches=await c.env.DB.prepare('SELECT id,run_id,created_at FROM imports WHERE store_slug=? AND report_date=? ORDER BY created_at DESC LIMIT 30').bind(store,date).all();
    const requested=u.searchParams.get('batch');
    const batch=batches.results.find(item=>item.id===requested)?.id||batches.results[0]?.id;
    const rows=batch?await c.env.DB.prepare('SELECT sr.result,sr.reason_code,sr.reason,sr.followers,sr.evidence_url,sr.verified_at,sr.safety_flag,cr.handle,cr.original_url,sc.id,sc.status,sc.version FROM screening_results sr JOIN store_creators sc ON sc.id=sr.store_creator_id JOIN creators cr ON cr.id=sc.creator_id WHERE sr.import_id=? ORDER BY sr.id LIMIT 100').bind(batch).all():{results:[]};
    return Response.json({batches:batches.results,selected_batch:batch||null,rows:rows.results});
  } catch {return Response.json({error:'invalid_request'},{status:400});}
}
