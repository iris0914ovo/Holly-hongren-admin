import {requireRole} from '../../src/auth.js';
import {sha} from '../../src/core.js';

export async function onRequestGet(c) {
  try {
    requireRole(c); const u=new URL(c.request.url),store=u.searchParams.get('store'),status=u.searchParams.get('status');
    if(!store || !['pending_review','ready','pool','contacted','rejected','accepted'].includes(status)) throw Error();
    const rows=await c.env.DB.prepare(`SELECT sc.id,sc.status,sc.version,sc.updated_at,cr.handle,cr.original_url,cr.normalized_url,
      (SELECT sr.reason_code FROM screening_results sr WHERE sr.store_creator_id=sc.id ORDER BY sr.rowid DESC LIMIT 1) AS reason_code,
      (SELECT sr.followers FROM screening_results sr WHERE sr.store_creator_id=sc.id ORDER BY sr.rowid DESC LIMIT 1) AS followers,
      (SELECT sr.safety_flag FROM screening_results sr WHERE sr.store_creator_id=sc.id ORDER BY sr.rowid DESC LIMIT 1) AS safety_flag,
      (SELECT sr.evidence_url FROM screening_results sr WHERE sr.store_creator_id=sc.id ORDER BY sr.rowid DESC LIMIT 1) AS evidence_url,
      (SELECT sr.verified_at FROM screening_results sr WHERE sr.store_creator_id=sc.id ORDER BY sr.rowid DESC LIMIT 1) AS verified_at,
      (SELECT sr.result FROM screening_results sr WHERE sr.store_creator_id=sc.id ORDER BY sr.rowid DESC LIMIT 1) AS screening_result,
      (SELECT i.report_date FROM screening_results sr JOIN imports i ON i.id=sr.import_id WHERE sr.store_creator_id=sc.id ORDER BY sr.rowid DESC LIMIT 1) AS report_date,
      (SELECT e.to_status FROM workflow_events e WHERE e.store_creator_id=sc.id AND e.event_type='collaboration_progress' ORDER BY e.rowid DESC LIMIT 1) AS collaboration_progress,
      (SELECT e.to_status FROM workflow_events e WHERE e.store_creator_id=sc.id AND e.event_type='product_review' ORDER BY e.rowid DESC LIMIT 1) AS product_review,
      (SELECT json_extract(e.details_json,'$.product_hash') FROM workflow_events e WHERE e.store_creator_id=sc.id AND e.event_type='product_review' ORDER BY e.rowid DESC LIMIT 1) AS review_hash,
      (SELECT cc.product_url FROM current_collaborations cc WHERE cc.store_creator_id=sc.id) AS review_product,
      (SELECT cc.country FROM current_collaborations cc WHERE cc.store_creator_id=sc.id) AS country,
      (SELECT cc.shipping_completed_on FROM current_collaborations cc WHERE cc.store_creator_id=sc.id) AS shipping_completed_on,
      (SELECT json_extract(e.details_json,'$.clothing_cost') FROM workflow_events e WHERE e.store_creator_id=sc.id AND e.event_type='collaboration_details' AND json_type(e.details_json,'$.clothing_cost') IS NOT NULL ORDER BY e.rowid DESC LIMIT 1) AS clothing_cost,
      (SELECT count(*) FROM collaboration_products cp WHERE cp.store_creator_id=sc.id AND cp.product_url<>'') AS products_count,
      (SELECT count(*) FROM collaboration_products cp WHERE cp.store_creator_id=sc.id AND cp.decision='approved') AS products_approved,
      (SELECT json_extract(e.details_json,'$.channel') FROM workflow_events e WHERE e.store_creator_id=sc.id AND e.event_type='contact' ORDER BY e.rowid DESC LIMIT 1) AS contact_channel,
      (SELECT json_extract(e.details_json,'$.contact_date') FROM workflow_events e WHERE e.store_creator_id=sc.id AND e.event_type='contact' ORDER BY e.rowid DESC LIMIT 1) AS contact_date,
      (SELECT json_extract(e.details_json,'$.note') FROM workflow_events e WHERE e.store_creator_id=sc.id AND e.event_type='approve' ORDER BY e.rowid DESC LIMIT 1) AS approve_note,
      CASE WHEN sc.status='rejected' THEN (SELECT json_extract(e.details_json,'$.reason') FROM workflow_events e WHERE e.store_creator_id=sc.id AND e.event_type='decline' ORDER BY e.occurred_at DESC LIMIT 1)
      ELSE (SELECT sr.reason FROM screening_results sr WHERE sr.store_creator_id=sc.id ORDER BY sr.rowid DESC LIMIT 1) END AS reason
      FROM store_creators sc JOIN creators cr ON cr.id=sc.creator_id WHERE sc.store_slug=? AND sc.status=? ORDER BY sc.updated_at DESC`).bind(store,status).all();
    for(const row of rows.results){if(row.product_review && (!row.review_product || row.review_hash!==await sha(row.review_product))) row.product_review=null;delete row.review_hash;delete row.review_product}
    return Response.json(rows.results);
  } catch {return Response.json({error:'invalid_request'},{status:400});}
}
