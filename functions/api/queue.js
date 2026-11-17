import {requireRole} from '../../src/auth.js';
export async function onRequestGet(c) {
  try {
    requireRole(c); const u=new URL(c.request.url),store=u.searchParams.get('store'),status=u.searchParams.get('status');
    if(!store || !['pending_review','ready','pool','contacted','rejected','accepted'].includes(status)) throw Error();
    const rows=await c.env.DB.prepare(`SELECT sc.id,sc.status,sc.version,sc.updated_at,cr.handle,cr.original_url,cr.normalized_url,
      (SELECT sr.reason_code FROM screening_results sr WHERE sr.store_creator_id=sc.id ORDER BY sr.rowid DESC LIMIT 1) AS reason_code,
      CASE WHEN sc.status='rejected' THEN (SELECT json_extract(e.details_json,'$.reason') FROM workflow_events e WHERE e.store_creator_id=sc.id AND e.event_type='decline' ORDER BY e.occurred_at DESC LIMIT 1)
      ELSE (SELECT sr.reason FROM screening_results sr WHERE sr.store_creator_id=sc.id ORDER BY sr.rowid DESC LIMIT 1) END AS reason
      FROM store_creators sc JOIN creators cr ON cr.id=sc.creator_id WHERE sc.store_slug=? AND sc.status=? ORDER BY sc.updated_at DESC LIMIT 100`).bind(store,status).all();
    return Response.json(rows.results);
  } catch {return Response.json({error:'invalid_request'},{status:400});}
}
