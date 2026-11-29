import {requireRole} from '../../src/auth.js';

export async function onRequestGet(c) {
  try {
    requireRole(c);
    const id=new URL(c.request.url).searchParams.get('id');
    if(!id) throw Error();
    const creator=await c.env.DB.prepare('SELECT sc.id,sc.store_slug,sc.creator_id,sc.status,sc.version,sc.updated_at,cr.handle,cr.original_url,cr.normalized_url FROM store_creators sc JOIN creators cr ON cr.id=sc.creator_id WHERE sc.id=?').bind(id).first();
    if(!creator) return Response.json({error:'not_found'},{status:404});
    const [screening,events,crossStore]=await Promise.all([
      c.env.DB.prepare('SELECT sr.result,sr.reason_code,sr.reason,sr.followers,sr.evidence_url,sr.verified_at,sr.safety_flag,i.report_date,i.run_id,i.created_at FROM screening_results sr JOIN imports i ON i.id=sr.import_id WHERE sr.store_creator_id=? ORDER BY i.report_date DESC,sr.rowid DESC LIMIT 20').bind(id).all(),
      c.env.DB.prepare('SELECT event_type,from_status,to_status,actor,occurred_at,details_json FROM workflow_events WHERE store_creator_id=? ORDER BY occurred_at DESC,rowid DESC LIMIT 40').bind(id).all(),
      c.env.DB.prepare('SELECT id,store_slug,status,updated_at FROM store_creators WHERE creator_id=? AND store_slug<>? ORDER BY updated_at DESC').bind(creator.creator_id,creator.store_slug).all()
    ]);
    return Response.json({
      creator:{id:creator.id,store_slug:creator.store_slug,status:creator.status,version:creator.version,updated_at:creator.updated_at,handle:creator.handle,original_url:creator.original_url,normalized_url:creator.normalized_url},
      screening:screening.results,
      events:events.results,
      cross_store:crossStore.results
    });
  } catch {return Response.json({error:'invalid_request'},{status:400});}
}
